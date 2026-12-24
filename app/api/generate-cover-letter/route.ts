// TÄRKEÄÄ: tämä importti PITÄÄ olla ennen "pdf-parse":n tuontia.
import "pdf-parse/worker";

import { GoogleGenAI } from "@google/genai";
import { NextResponse } from "next/server";
import { anonymizeText } from "@/lib/anonymize";
import { createClient } from "@supabase/supabase-js";
import { Ratelimit } from "@upstash/ratelimit";
import { Redis } from "@upstash/redis";

// 1. RATE LIMITER -ALUSTUS (Edellyttää UPSTASH_REDIS_REST_URL ja UPSTASH_REDIS_REST_TOKEN .env-tiedostossa)
const hasRedisEnv =
  Boolean(process.env.UPSTASH_REDIS_REST_URL) &&
  Boolean(process.env.UPSTASH_REDIS_REST_TOKEN);

const ratelimit = hasRedisEnv
  ? new Ratelimit({
      redis: Redis.fromEnv(),
      limiter: Ratelimit.slidingWindow(5, "1 m"), // Max 5 pyyntöä per minuutti
      analytics: true,
    })
  : null;

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl || !supabaseServiceKey) {
  console.error(
    "[CONFIG ERROR] NEXT_PUBLIC_SUPABASE_URL tai SUPABASE_SERVICE_ROLE_KEY puuttuu.",
  );
}

const supabaseAdmin =
  supabaseUrl && supabaseServiceKey
    ? createClient(supabaseUrl, supabaseServiceKey)
    : null;

const MAX_FILE_BYTES = 500 * 1024;
const MAX_JOB_DESC_LENGTH = 15000;
const MAX_BASE_LETTER_LENGTH = 15000;
const GEMINI_TIMEOUT_MS = 120000;

const DEBUG_ENABLED =
  process.env.NODE_ENV === "development" &&
  process.env.DEBUG_COVER_LETTER !== "0";

function debugLog(
  reqId: string,
  step: string,
  data?: Record<string, unknown>,
) {
  if (!DEBUG_ENABLED) return;
  if (data) {
    console.log(`[DBG:${reqId}] ${step}`, JSON.stringify(data));
  } else {
    console.log(`[DBG:${reqId}] ${step}`);
  }
}

function sanitizeFilename(filename?: string | null): string {
  if (!filename || typeof filename !== "string") return "";
  const base = filename.split("/").pop()?.split("\\").pop() ?? "";
  const cleaned = base.replace(/[\0-\x1F\x7F]/g, "").trim();
  if (!cleaned || cleaned === "." || cleaned === "..") return "";
  if (!/^[a-zA-Z0-9._-]+$/.test(cleaned)) return "";
  return cleaned;
}

function normalizeStorageFilename(filename?: string | null): string {
  const safe = sanitizeFilename(filename);
  if (!safe) return "";
  return safe.replace(/^(?:cv|letter)_+/i, "");
}

function getClientIp(req: Request): string {
  const forwarded = req.headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  return req.headers.get("x-real-ip")?.trim() || "unknown";
}

async function fetchAndParseFile(
  client: NonNullable<typeof supabaseAdmin>,
  userId: string,
  prefix: "cv" | "letter",
  rawFilename?: string | null,
  reqId = "no-req",
) {
  const baseName = normalizeStorageFilename(rawFilename);
  if (!userId || !baseName) return "";

  const storagePath = `${userId}/${prefix}_${baseName}`;

  try {
    const { data: fileData, error: downloadError } = await client.storage
      .from("documents")
      .download(storagePath);

    if (downloadError || !fileData) {
      console.error(`[STORAGE] Tiedostoa ei löytynyt polusta: ${storagePath}`);
      debugLog(reqId, "storage_download_failed", { prefix, storagePath });
      return "";
    }

    if (fileData.size > MAX_FILE_BYTES) {
      console.error(
        `[STORAGE] Tiedosto ${storagePath} ylittää kokorajan (${Math.round(fileData.size / 1024)} KB).`,
      );
      debugLog(reqId, "storage_too_large", {
        prefix,
        storagePath,
        bytes: fileData.size,
      });
      return "";
    }

    const buffer = Buffer.from(await fileData.arrayBuffer());

    if (baseName.toLowerCase().endsWith(".pdf")) {
      const { PDFParse } = await import("pdf-parse");
      const parser = new PDFParse({ data: buffer });

      try {
        const parsedPdf = await parser.getText();
        return parsedPdf.text;
      } finally {
        await parser.destroy();
      }
    }

    return buffer.toString("utf-8");
  } catch (fileErr) {
    console.error(
      `[STORAGE] Virhe tiedoston ${storagePath} käsittelyssä:`,
      fileErr,
    );
    debugLog(reqId, "storage_parse_error", { prefix, storagePath });
    return "";
  }
}

export async function POST(req: Request) {
  const reqId = crypto.randomUUID().slice(0, 8);
  const tStart = performance.now();
  const timings: Record<string, number> = {};

  let creditConsumed = false;
  let authenticatedUserId: string | null = null;
  let jobTitleForNotice = "";
  let companyForNotice = "";
  let aiTimedOut = false;

  try {
    if (!supabaseAdmin) {
      return NextResponse.json(
        { error: "Palvelimen tietokantakonfiguraatio puuttuu." },
        { status: 500 },
      );
    }

    // 1. KÄYTTÄJÄN AUTH-TARKISTUS (vain todennettu Bearer-token)
    const tAuth = performance.now();
    const authHeader = req.headers.get("Authorization");
    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return NextResponse.json(
        { error: "Kirjaudu sisään uudelleen." },
        { status: 401 },
      );
    }

    const token = authHeader.slice("Bearer ".length).trim();
    const {
      data: { user },
      error: authError,
    } = await supabaseAdmin.auth.getUser(token);

    if (authError || !user) {
      return NextResponse.json(
        { error: "Istunto on vanhentunut. Kirjaudu sisään uudelleen." },
        { status: 401 },
      );
    }

    authenticatedUserId = user.id;
    timings.authMs = Math.round(performance.now() - tAuth);
    debugLog(reqId, "auth_ok", {
      userId: authenticatedUserId,
      ms: timings.authMs,
    });

    // 2. RATE LIMITING -TARKISTUS (IP + todennettu userId)
    if (ratelimit) {
      const ip = getClientIp(req);
      const { success } = await ratelimit.limit(
        `generate_cover_letter_${authenticatedUserId}_${ip}`,
      );
      if (!success) {
        return NextResponse.json(
          {
            error:
              "Olet tehnyt liian monta pyyntöä lyhyen ajan sisällä. Odota hetki ja yritä uudelleen.",
          },
          { status: 429 },
        );
      }
    }

    // 3. SYÖTTEIDEN JA API-AVAIMEN VALIDOINTI ENNEN KREDIITIN VELOITUSTA
    const body = await req.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return NextResponse.json(
        { error: "Virheellinen pyynnön runko." },
        { status: 400 },
      );
    }

    const jobTitle =
      typeof body.jobTitle === "string"
        ? body.jobTitle.trim().slice(0, 200)
        : "";
    const company =
      typeof body.company === "string" ? body.company.trim().slice(0, 200) : "";
    const location =
      typeof body.location === "string" && body.location.trim()
        ? body.location.trim().slice(0, 120)
        : "Paikkakunta";
    const rawJobDescription = String(
      body.jobDescription || body.job_description || "",
    ).slice(0, MAX_JOB_DESC_LENGTH);
    const userBaseCoverLetter =
      typeof body.userBaseCoverLetter === "string"
        ? body.userBaseCoverLetter.slice(0, MAX_BASE_LETTER_LENGTH)
        : "";
    const userName =
      typeof body.userName === "string" ? body.userName.slice(0, 120) : "";

    jobTitleForNotice = jobTitle;
    companyForNotice = company;

    if (!jobTitle || !company) {
      return NextResponse.json(
        { error: "Tehtävänimike ja yritys ovat pakollisia." },
        { status: 400 },
      );
    }

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return NextResponse.json(
        { error: "API-avain puuttuu konfiguraatiosta." },
        { status: 500 },
      );
    }

    // 4. KREDIITTIEIDEN TARKISTUS JA VÄHENNYS (RPC)
    const tCredit = performance.now();
    const { data: creditSuccess, error: creditError } = await supabaseAdmin.rpc(
      "use_ai_credit",
      { target_user_id: authenticatedUserId },
    );
    timings.creditUseMs = Math.round(performance.now() - tCredit);

    if (creditError) {
      console.error("Virhe krediittien tarkistuksessa:", creditError);
      return NextResponse.json(
        { error: "Krediittien tarkistus epäonnistui tietokannassa." },
        { status: 500 },
      );
    }

    if (!creditSuccess) {
      return NextResponse.json(
        {
          error:
            "AI-krediittisi ovat loppuneet! Lataa lisää krediittejä jatkaaksesi.",
        },
        { status: 403 },
      );
    }

    creditConsumed = true;
    debugLog(reqId, "credit_used", {
      creditSuccess,
      ms: timings.creditUseMs,
    });

    // 5. HAETAAN TIEDOSTOJEN NIMET PROFILES-TAULUSTA (palvelinpuolen lähde)
    const tProfile = performance.now();
    const { data: profile } = await supabaseAdmin
      .from("profiles")
      .select("cv_filename, letter_filename")
      .eq("id", authenticatedUserId)
      .maybeSingle();

    const cvFilename = normalizeStorageFilename(profile?.cv_filename);
    const letterFilename = normalizeStorageFilename(profile?.letter_filename);
    timings.profileMs = Math.round(performance.now() - tProfile);

    debugLog(reqId, "storage_paths_resolved", {
      rawCv: profile?.cv_filename ?? null,
      rawLetter: profile?.letter_filename ?? null,
      cvPath: cvFilename ? `${authenticatedUserId}/cv_${cvFilename}` : null,
      letterPath: letterFilename
        ? `${authenticatedUserId}/letter_${letterFilename}`
        : null,
      ms: timings.profileMs,
    });

    // 6. HAETAAN JA PARSITAAN SEKÄ CV ETTÄ HAKUKIRJE RINNAKKAIN
    const tFiles = performance.now();
    const [extractedCvText, extractedLetterText] = await Promise.all([
      fetchAndParseFile(
        supabaseAdmin,
        authenticatedUserId,
        "cv",
        cvFilename,
        reqId,
      ),
      fetchAndParseFile(
        supabaseAdmin,
        authenticatedUserId,
        "letter",
        letterFilename,
        reqId,
      ),
    ]);
    timings.filesMs = Math.round(performance.now() - tFiles);

    debugLog(reqId, "files_parsed", {
      cvChars: extractedCvText.length,
      letterChars: extractedLetterText.length,
      ms: timings.filesMs,
    });

    const combinedBaseText = [
      extractedCvText ? `--- CV TEKSTI ---\n${extractedCvText}` : "",
      extractedLetterText
        ? `--- Aiempi SAATEKIRJE ---\n${extractedLetterText}`
        : "",
      userBaseCoverLetter
        ? `--- MUUT TAUSTATIEDOT ---\n${userBaseCoverLetter}`
        : "",
    ]
      .filter(Boolean)
      .join("\n\n");

    // 7. ANONYMISOINTI
    const safeBaseCoverLetter = anonymizeText(combinedBaseText, userName);
    const safeJobDescription = anonymizeText(rawJobDescription);

    const prompt = `
Olet huipputason uravalmentaja ja rekrytointiasiantuntija. Tehtäväsi on kirjoittaa erittäin laadukas, uskottava ja tarkasti kyseiseen työtehtävään kohdennettu yksilöllinen työhakemus.

LÄHTÖTIEDOT:
TYÖPAIKKAILMOITUS:
- Tehtävänimike: ${jobTitle}
- Yritys: ${company}
- Kuvaus: ${safeJobDescription || "Ei erillistä kuvausta"}

HAKIJAN POHJASAATEKIRJE / CV / TAUSTATIEDOT:
${safeBaseCoverLetter || "Hakijalla on vahva perusosaaminen ja motivaatio kehittyä alalla."}

---

ANALYYSI JA TAUSTAOHJEET (Noudata näitä sisäisesti):
1. Tunnista työpaikkailmoituksesta tärkeimmät vastuut sekä mitä osaamista työnantaja todellisuudessa etsii.
2. Yhdistä hakijan tausta (CV ja aiempi kokemus) suoraan näihin tarpeisiin ja korosta konkreettista hyötyä työnantajalle.
3. REHELLISYYS: Älä KOSKAAN keksi hakijalle työkokemusta, taitoja, sertifikaatteja tai koulutusta, joita ei ole mainittu taustatiedoissa. Käsittele puuttuva kokemus oppimiskyvyn ja vahvan perustan kautta.
4. TYYLI: Kirjoita ammattimaisesti, luonnollisesti ja itsevarman realistisesti. Vältä tyhjiä adjektiiveja (esim. passionate, motivated, hardworking, excellent), ellei niitä perustella konkreettisin näytöin. Tekstin tulee kuulostaa ajattelevan ihmisen – ei tekoälyn – kirjoittamalta. Tämä vaatii täydellistä ja idiomaattista suomen kielen hallintaa ilman englannista kopioituja lauserakenteita (anglismeja).
5. KIELIASU, KIELIOPPI JA OCR-KORJAUS: Korjaa automaattisesti kaikki syötemateriaalissa (CV/saatekirje) olevat ilmeiset kirjoitus-, lyönti- ja tekstinparsintavirheet (esim. muuta "konomi" muotoon "merkonomi"). Varmista, että suomen kielen taivutusmuodot, yhdyssanat ja kurssien nimet ovat täysin virheettömiä. KIINNITÄ ERITYISTÄ HUOMIOTA REKTIOIHIN JA VERBIEN KÄYTTÖÖN: Varmista verbien transitiivisuus (esim. älä koskaan kirjoita "olen kertynyt kokemusta", vaan oikeaoppisesti "minulle on kertynyt kokemusta" tai "olen kerryttänyt/kerännyt kokemusta"). Tekstin on oltava kieliopillisesti virheetöntä ammattisuomea.

---

HAKEMUKSEN RAKENNE JA SISÄLTÖ (Kirjoita osiot TÄSMÄLLEEN tässä järjestyksessä):

1. ALOITUS RIVI RIVILTÄ:
   - Kirjoita aloitustiedot täsmälleen näin:

   **${jobTitle}**

   ${company}, ${location}

2. JOHDANTO (Mene suoraan asiaan ilman selittelyä tai metapuhetta):
   - Ensimmäinen virke ilmoittaa suoraan ja konstailematta haettavan tehtävän.
   - Aloita suoraan sillä, miksi olet erinomainen työntekijä tähän työtehtävään.
   - Sitä seuraavat 2-3 lausetta kytkevät hakijan taustan suoraan tehtävän keskeisimpään vaatimukseen. Älä selitä "miksi kiinnostuit", vaan kerro mitä tuot mukanasi.
   - ÄLÄ VALEHTELE OSAAMISTA, jos jotain osaamista ei ole, niin korosta motivaatiota ja kiinnostusta!

3. KOULUTUS:
   - Käytä otsikkona täsmälleen Markdown-muotoa: ## Koulutus
   - Kuvaa koulutusta työn kannalta relevantista näkökulmasta (mitä osaamista se on tuonut ja miten se tukee tehtävää).
   - Älä unohda koulutustaustaa, vaikka se ei olisi suoraan tehtävän vaatimaa, vaan kerro siitä silti. Keksi miten se tarjoaa arvoa yritykselle ja tukee soveltuvuutta.
   - ÄLÄ LUETTELE YKSITTÄISTEN KURSSIEN TAI SERTIFIKAATTIEN NIMIÄ (kuten Elements of AI, Azure Fundamentals jne.).
   - Käytä kurssinimien sijaan AINOASTAAN geneerisiä teema-ilmaisuja (esim. "tekoälyyn, pilvipalveluihin ja tietoturvaan liittyviä kursseja" tai "alaan liittyviä sertifikaatteja").

4. TYÖKOKEMUS JA KÄYTÄNNÖN OSAAMINEN:
   - Käytä otsikkona täsmälleen Markdown-muotoa: ## Työkokemus ja käytännön osaaminen
   - Yhdistä aiempi kokemus uuden tehtävän vaatimuksiin.
   - Tarkastat mahdollisista hakijan liitteistä hakijan työkokemuksen määrän vuosina pyöristäen ylöspäin. Lajittele kuitenkin suurin työkokemus ensimmäisenä, ja jätä oleellinen kokemus viimeiseksi.
   - ÄLÄ LUETTELE YKSITTÄISTEN KURSSIEN, TYÖKALUJEN TAI SERTIFIKAATTIEN NIMIÄ (kuten Elements of AI, Azure Fundamentals jne. ZERO-TRUST). Vaan puhut niistä yleisesti.
   - Kerro mitä hyötyä aiemmasta kokemuksesta on uudessa roolissa.
   - Älä mainitse yritysten nimiä, vaan käytä geneerisiä ilmaisuja (esim. "kansainvälinen ohjelmistoyritys", "pienyritys", "startup", "julkinen organisaatio").

5. SOVELTUVUUS TEHTÄVÄÄN:
   - Käytä otsikkona täsmälleen Markdown-muotoa: ## Miksi koen olevani sopiva tähän tehtävään?
   - Luo selkeä lista, jossa on 6 kohdan Markdown-bullet-listaus (käytä viivaa - ).
   - Jokaisen kohdan ALUSSA on OMA ERILLINEN RIVINSÄ. Älä yhdistä kohtia samalle riville tai käytä palluroita (•) tekstin seassa.
   - Muotoile jokainen kohta TÄSMÄLLEEN näin (huomioi viiva ja boldaus):
   - Ota mallia ilmoituksen "Luemme eduksi", Tai "Toivomme, että sinulla on".. -kohtia, joista rakennat nämä vastaukset, mutta korostat vaatimukset tietenkin ensimmäisenä.
   - Mainitse tässä vain ne työkalut ja tekniikat, mutta älä valehtele. Jos niitä ei ole, korosta motivaatiota ja kiinnostusta oppimaan lisää.
   - **Otsikko boldattuna:** Tähän tulee tiivis selitys siitä, mitä hyötyä tästä on työnantajalle.

   - **Toinen otsikko boldattuna:** Tähän tulee seuraava selitys.

6. LOPETUS:
   - Tiivis ja vahva päätöskappale (max 3-4 lausetta). Kokoa tärkeimmät vahvuudet, vahvista kiinnostus ja ilmaise valmius tulla haastatteluun.
   - ÄLÄ kirjoita lopputervehdyksiä ("Ystävällisin terveisin"), kiitoksia ("Kiitos ajastanne") tai yhteystietoja/allekirjoitusta. Hakemus päättyy suoraan tekstikappaleeseen.

---

EHDOTON SÄÄNTÖ:
1. Palauta VASTAUKSEKSI AINOASTAAN valmis työhakemusteksti. Älä kirjoita tekstiin tai sen alkuun/loppuun minkäänlaisia johdantoja, terveisiä, selityksiä, kommentteja tai "Tässä on hakemuksesi" -tyyppisiä lauseita.
2. AJATUSVIIVOJEN KIELTO: Tekstissä EI SAA esiintyä yhtäkään ajatusviivaa (– / —). Käytä vain normaaleja välimerkkejä, kuten pilkkuja ja pisteitä.
3. Älä vähättele hakijan osaamista. Älä käytä sanoja kuten "juniori", "perusosaaminen" tai "vähän kokemusta". Keskity siihen, mitä hakija osaa ja mitä hyötyä siitä on työnantajalle.
4. Vähennä toistoja, jotta jokainen kappale tuo uutta arvoa.
5. Tarkasta että Aloitus + "Koulutus" + "Työkokemus ja käytännön osaaminen" on enintään 190 sanaa, mutta yli 180 sanaa jonka jälkeen sivunvaihto ja "Miksi koen olevani sopiva tähän tehtävään?"
`;

    // 8. GEMINI-KUTSU (yhteisellä aikakatkaisulla molemmille malleille)
    const tAi = performance.now();
    const ai = new GoogleGenAI({ apiKey });
    const aiController = new AbortController();
    const aiTimeout = setTimeout(() => {
      aiTimedOut = true;
      aiController.abort();
    }, GEMINI_TIMEOUT_MS);

    let response;
    let modelUsed = "gemini-3.5-flash";

    try {
      try {
        response = await ai.models.generateContent({
          model: modelUsed,
          contents: prompt,
          config: {
            abortSignal: aiController.signal,
          },
        });
      } catch (primaryErr) {
        if (aiController.signal.aborted) {
          throw primaryErr;
        }
        modelUsed = "gemini-3.5-flash-lite";
        debugLog(reqId, "gemini_fallback", {
          reason:
            primaryErr instanceof Error ? primaryErr.message : String(primaryErr),
        });
        response = await ai.models.generateContent({
          model: modelUsed,
          contents: prompt,
          config: {
            abortSignal: aiController.signal,
          },
        });
      }
    } finally {
      clearTimeout(aiTimeout);
    }

    timings.geminiMs = Math.round(performance.now() - tAi);

    const letterText = response?.text?.trim();
    if (!letterText) {
      throw new Error("EMPTY_AI_RESPONSE");
    }

    timings.totalMs = Math.round(performance.now() - tStart);
    debugLog(reqId, "gemini_done", {
      modelUsed,
      outChars: letterText.length,
      timings,
    });

    // 9. ILMOITUS ONNISTUNEESTA GENEROINNISTA
    await supabaseAdmin.from("notifications").insert({
      user_id: authenticatedUserId,
      title: "AI-krediitti käytetty",
      message: `Saatekirje luotu kohteelle ${jobTitle} (${company}). Jäljellä olevat krediitit päivitetty.`,
      type: "success",
      read: false,
    });

    return NextResponse.json(
      {
        coverLetter: letterText,
        ...(DEBUG_ENABLED ? { debug: { reqId, modelUsed, timings } } : {}),
      },
      {
        headers: DEBUG_ENABLED
          ? {
              "x-debug-req-id": reqId,
              "x-debug-total-ms": String(timings.totalMs),
            }
          : undefined,
      },
    );
  } catch (error: unknown) {
    timings.totalMs = Math.round(performance.now() - tStart);
    console.error("Gemini API backend virhe:", error);
    debugLog(reqId, "request_failed", {
      creditConsumed,
      aiTimedOut,
      timings,
      errorName: (error as { name?: string })?.name,
    });

    if (creditConsumed && authenticatedUserId && supabaseAdmin) {
      const { data: refunded, error: refundError } = await supabaseAdmin.rpc(
        "refund_ai_credit",
        { target_user_id: authenticatedUserId },
      );

      debugLog(reqId, "refund_result", {
        refunded: Boolean(refunded),
        refundError: refundError?.message ?? null,
      });

      if (refundError || !refunded) {
        console.error("[CREDITS] Krediitin palautus epäonnistui:", refundError);
      } else if (jobTitleForNotice && companyForNotice) {
        try {
          await supabaseAdmin.from("notifications").insert({
            user_id: authenticatedUserId,
            title: "AI-krediitti palautettu",
            message: `Saatekirjeen luonti kohteelle ${jobTitleForNotice} (${companyForNotice}) epäonnistui, joten 1 AI-krediitti palautettiin.`,
            type: "info",
            read: false,
          });
        } catch (noticeErr) {
          console.error("[NOTIFICATIONS] Palautusilmoitus epäonnistui:", noticeErr);
        }
      }
    }

    const errObj = error as { status?: number; message?: string; name?: string };
    if (errObj?.status === 429 || errObj?.message?.includes("quota")) {
      return NextResponse.json(
        {
          error:
            "Palvelussa on tilapäistä ruuhkaa (kiintiöraja saavutettu). Odota 30 sekuntia ja yritä uudelleen.",
        },
        { status: 429 },
      );
    }

    if (
      aiTimedOut ||
      errObj?.name === "TimeoutError" ||
      errObj?.name === "AbortError"
    ) {
      return NextResponse.json(
        {
          error:
            "Hakemuksen generointi aikakatkaistiin. Krediitti on palautettu, yritä uudelleen.",
        },
        { status: 504 },
      );
    }

    return NextResponse.json(
      { error: "Saatekirjeen generointi epäonnistui palvelimella." },
      { status: 500 },
    );
  }
}