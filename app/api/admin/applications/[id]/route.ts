import { NextResponse } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { createClient as createAdminClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  if (!id) {
    return NextResponse.json(
      { error: "Puuttuva hakemus-ID." },
      { status: 400 },
    );
  }

  const cookieStore = await cookies();
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        get(name) {
          return cookieStore.get(name)?.value;
        },
      },
    },
  );

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "Ei kirjautunut." }, { status: 401 });
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .single();

  if (profile?.role !== "admin") {
    return NextResponse.json({ error: "Ei oikeuksia." }, { status: 403 });
  }

  const supabaseAdmin = createAdminClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
  );

  // 1. Haetaan hakemuksen omistaja ja tiedot ennen poistoa
  const { data: existingApp, error: fetchError } = await supabaseAdmin
    .from("applications")
    .select("id, user_id, job_title, company")
    .eq("id", id)
    .maybeSingle();

  if (fetchError) {
    console.error("Virhe hakemuksen haussa ennen poistoa:", fetchError);
    return NextResponse.json(
      { error: "Hakemuksen tietojen haku epäonnistui." },
      { status: 500 },
    );
  }

  if (!existingApp) {
    return NextResponse.json(
      { error: "Hakemusta ei löytynyt." },
      { status: 404 },
    );
  }

  // 2. Poistetaan hakemus
  const { error: deleteError } = await supabaseAdmin
    .from("applications")
    .delete()
    .eq("id", id);

  if (deleteError) {
    console.error("Virhe hakemuksen poistossa:", deleteError);
    return NextResponse.json(
      { error: "Hakemuksen poisto epäonnistui." },
      { status: 500 },
    );
  }

  // 3. Luodaan ilmoitus käyttäjän omaan notifications-tauluun
  if (existingApp.user_id) {
    const appLabel =
      [existingApp.job_title, existingApp.company]
        .filter(Boolean)
        .join(" – ") || "työhakemus";

    const { error: notifError } = await supabaseAdmin
      .from("notifications")
      .insert({
        user_id: existingApp.user_id,
        title: "Hakemus poistettu ylläpidon toimesta",
        message: `Automaattinen järjestelmä on huomannut hakemuksen (${appLabel}) rikkovan sääntöjä. Ylläpitäjä on poistanut hakemuksesi.`,
        type: "warning",
        read: false,
      });

    if (notifError) {
      console.error("Virhe ilmoituksen luonnissa:", notifError);
      return NextResponse.json({
        ok: true,
        warning:
          "Hakemus poistettiin, mutta ilmoituksen tallennus epäonnistui.",
      });
    }
  }

  return NextResponse.json({ ok: true });
}
