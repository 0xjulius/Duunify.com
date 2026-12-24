"use client";

import { useState, useEffect, useCallback } from "react";
import ReactMarkdown, { defaultUrlTransform } from "react-markdown";
import { FileText, Sparkles, Pencil, Check, X, Loader2 } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { DocumentHeader } from "./DocumentHeader";
import { CoverLetterSkeleton } from "./CoverLetterSkeleton";

// 10 vaihetta x ~5s = kattaa noin 50 sekunnin generoinnin kiertämättä alusta
const GENERATING_STEPS = [
  "Analysoidaan työpaikkailmoituksen vaatimuksia...",
  "Kartoitetaan tehtävän kannalta tärkeimmät avainsanat...",
  "Poimitaan taustastasi olennaisimmat kokemukset...",
  "Yhdistetään osaamisesi työnantajan tarpeisiin...",
  "Rakennetaan vakuuttavaa aloitusta...",
  "Muotoillaan perusteluja sille, miksi sovit tehtävään...",
  "Kirjoitetaan kohdennettua työhakemusta...",
  "Hiotaan sävyä, sujuvuutta ja kieliasua...",
  "Tarkistetaan, että kokonaisuus pysyy luontevana...",
  "Viimeistellään työhakemusta valmiiksi...",
];

const STEP_INTERVAL_MS = 5000;
const MAX_LETTER_LENGTH = 30000;

const ALLOWED_MARKDOWN_ELEMENTS = [
  "h1",
  "h2",
  "h3",
  "p",
  "ul",
  "ol",
  "li",
  "strong",
  "em",
  "br",
  "a",
  "blockquote",
];

function safeUrlTransform(url: string): string {
  const transformed = defaultUrlTransform(url);
  if (!transformed) return "";
  const lower = transformed.trim().toLowerCase();
  if (
    lower.startsWith("https://") ||
    lower.startsWith("http://") ||
    lower.startsWith("mailto:") ||
    lower.startsWith("tel:")
  ) {
    return transformed;
  }
  return "";
}

function getSafeErrorMessage(error: string | null): string | null {
  if (!error) return null;
  const normalized = error.toLowerCase();
  if (
    normalized.includes("jwt") ||
    normalized.includes("postgres") ||
    normalized.includes("supabase") ||
    normalized.includes("sql") ||
    normalized.includes("token") ||
    normalized.includes("stack")
  ) {
    return "Hakemuksen käsittelyssä tapahtui virhe. Yritä hetken kuluttua uudelleen.";
  }
  return error.slice(0, 240);
}

interface CoverLetterCardProps {
  generating: boolean;
  generatedLetter: string;
  error: string | null;
  isEditingHeader: boolean;
  editFullName: string;
  editCity: string;
  editPhone: string;
  editEmail: string;
  onFullNameChange: (val: string) => void;
  onCityChange: (val: string) => void;
  onPhoneChange: (val: string) => void;
  onEmailChange: (val: string) => void;
  onRegenerate: () => void;
  onSaveLetter?: (updatedLetter: string) => Promise<void> | void;
}

export function CoverLetterCard({
  generating,
  generatedLetter,
  error,
  isEditingHeader,
  editFullName,
  editCity,
  editPhone,
  editEmail,
  onFullNameChange,
  onCityChange,
  onPhoneChange,
  onEmailChange,
  onRegenerate,
  onSaveLetter,
}: CoverLetterCardProps) {
  const [stepIndex, setStepIndex] = useState(0);
  const [isEditingLetter, setIsEditingLetter] = useState(false);
  const [draftLetter, setDraftLetter] = useState(generatedLetter);
  const [saving, setSaving] = useState(false);
  const [confirmRegenerateOpen, setConfirmRegenerateOpen] = useState(false);

  const safeError = getSafeErrorMessage(error);

  useEffect(() => {
    if (!isEditingLetter) {
      setDraftLetter(generatedLetter);
    }
  }, [generatedLetter, isEditingLetter]);

  useEffect(() => {
    if (generating) {
      setIsEditingLetter(false);
      setConfirmRegenerateOpen(false);
    }
  }, [generating]);

  useEffect(() => {
    if (!generating) {
      setStepIndex(0);
      return;
    }

    const interval = setInterval(() => {
      setStepIndex((prev) => Math.min(prev + 1, GENERATING_STEPS.length - 1));
    }, STEP_INTERVAL_MS);

    return () => clearInterval(interval);
  }, [generating]);

  const handleCancel = useCallback(() => {
    setDraftLetter(generatedLetter);
    setIsEditingLetter(false);
  }, [generatedLetter]);

  useEffect(() => {
    if (!isEditingLetter && !confirmRegenerateOpen) return;

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        if (confirmRegenerateOpen && !generating) {
          setConfirmRegenerateOpen(false);
        } else if (isEditingLetter && !saving) {
          handleCancel();
        }
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isEditingLetter, confirmRegenerateOpen, generating, saving, handleCancel]);

  const startEditing = () => {
    if (generating || !generatedLetter || !onSaveLetter) return;
    setDraftLetter(generatedLetter.slice(0, MAX_LETTER_LENGTH));
    setIsEditingLetter(true);
  };

  const handleContentClick = () => {
    const selection = window.getSelection();
    if (selection && selection.toString().trim().length > 0) return;
    startEditing();
  };

  const handleSave = async () => {
    if (!onSaveLetter || saving) return;
    const trimmed = draftLetter.trim().slice(0, MAX_LETTER_LENGTH);
    if (!trimmed) return;

    setSaving(true);
    try {
      await onSaveLetter(trimmed);
      setIsEditingLetter(false);
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmRegenerate = () => {
    setConfirmRegenerateOpen(false);
    onRegenerate();
  };

  return (
    <section className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-[#1F2937] rounded-3xl shadow-sm overflow-hidden print:border-none print:shadow-none print:bg-transparent">
      <div className="flex items-center justify-between gap-4 px-5 sm:px-7 py-5 border-b border-slate-200 dark:border-[#1F2937] print:hidden">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-xl bg-indigo-50 dark:bg-indigo-500/10 text-indigo-600 dark:text-indigo-400">
            <FileText size={19} />
          </div>

          <div>
            <h2 className="font-bold">Työhakemus</h2>
            {!generating && generatedLetter && onSaveLetter && (
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {isEditingLetter
                  ? "Muokkaustila aktiivinen (Esc peruuttaa)"
                  : "Klikkaa tekstiä muokataksesi"}
              </p>
            )}
          </div>
        </div>

        {!generating && generatedLetter && onSaveLetter && !isEditingLetter && (
          <button
            type="button"
            onClick={startEditing}
            className="min-h-[44px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition cursor-pointer"
          >
            <Pencil size={14} />
            Muokkaa
          </button>
        )}
      </div>

      <article
        lang="fi"
        className="px-6 sm:px-10 py-8 sm:py-10 print:p-0 print:m-0 print:text-black font-[Helvetica,Arial,sans-serif]"
      >
        <DocumentHeader
          isEditing={isEditingHeader}
          fullName={editFullName}
          city={editCity}
          phone={editPhone}
          email={editEmail}
          onFullNameChange={onFullNameChange}
          onCityChange={onCityChange}
          onPhoneChange={onPhoneChange}
          onEmailChange={onEmailChange}
        />

        {generating ? (
          <div className="relative">
            <div className="flex items-center justify-center gap-2.5 mb-8 text-xs font-medium text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-950/40 border border-indigo-100 dark:border-indigo-500/20 py-2.5 px-5 rounded-full w-fit mx-auto shadow-sm">
              <Sparkles size={14} className="animate-spin shrink-0" />
              <div className="min-h-[1rem] flex items-center overflow-hidden">
                <AnimatePresence mode="wait">
                  <motion.span
                    key={stepIndex}
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    transition={{ duration: 0.3 }}
                    className="whitespace-nowrap"
                  >
                    {GENERATING_STEPS[stepIndex]}
                  </motion.span>
                </AnimatePresence>
              </div>
            </div>

            <CoverLetterSkeleton />
          </div>
        ) : generatedLetter ? (
          <div className="max-w-2xl mx-auto space-y-6 text-base leading-relaxed text-left text-slate-700 dark:text-slate-300 print:text-black print:text-[12pt] print:leading-[1.5] print:font-[Helvetica,Arial,sans-serif]">
            {isEditingLetter ? (
              <div className="space-y-3 print:hidden">
                <textarea
                  value={draftLetter}
                  onChange={(e) =>
                    setDraftLetter(e.target.value.slice(0, MAX_LETTER_LENGTH))
                  }
                  maxLength={MAX_LETTER_LENGTH}
                  rows={18}
                  aria-label="Muokkaa työhakemuksen tekstiä"
                  className="w-full rounded-2xl border border-indigo-300 dark:border-indigo-700 bg-slate-50/70 dark:bg-slate-900/70 p-4 text-sm sm:text-base leading-relaxed text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />

                <div className="flex flex-wrap items-center justify-between gap-2.5 text-xs text-slate-500 dark:text-slate-400">
                  <span>
                    {draftLetter.length} / {MAX_LETTER_LENGTH} merkkiä
                  </span>

                  <div className="flex flex-wrap items-center gap-2.5">
                    <button
                      type="button"
                      onClick={handleCancel}
                      disabled={saving}
                      className="min-h-[44px] inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 text-sm font-semibold hover:bg-slate-50 dark:hover:bg-slate-800 transition cursor-pointer disabled:opacity-50"
                    >
                      <X size={16} />
                      Peruuta
                    </button>
                    <button
                      type="button"
                      onClick={handleSave}
                      disabled={saving || draftLetter.trim().length === 0}
                      className="min-h-[44px] inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold transition cursor-pointer disabled:opacity-50"
                    >
                      {saving ? (
                        <Loader2 size={16} className="animate-spin" />
                      ) : (
                        <Check size={16} />
                      )}
                      {saving ? "Tallennetaan..." : "Tallenna muutokset"}
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              <div
                onClick={onSaveLetter ? handleContentClick : undefined}
                className={`space-y-6 rounded-2xl transition [&_h1]:!text-left [&_h1]:text-xl [&_h1]:font-bold [&_h1]:text-slate-900 [&_h1]:dark:text-white [&_h1]:print:text-black [&_h1]:mt-6 [&_h1]:mb-3 [&_h2]:!text-left [&_h2]:text-lg [&_h2]:font-bold [&_h2]:text-slate-900 [&_h2]:dark:text-white [&_h2]:print:text-black [&_h2]:mt-6 [&_h2]:mb-2 [&_h3]:!text-left [&_h3]:font-bold [&_h3]:text-slate-900 [&_h3]:dark:text-white [&_h3]:print:text-black [&_h3]:mt-4 [&_strong]:font-semibold [&_strong]:text-slate-900 [&_strong]:dark:text-white [&_strong]:print:text-black [&_ul]:list-disc [&_ul]:pl-5 [&_ul]:space-y-2 [&_ul]:!text-left [&_ol]:list-decimal [&_ol]:pl-5 [&_ol]:!text-left [&_li]:!text-left [&_li]:[text-align:left] [&_li_p]:!text-left [&_li_p]:[text-align:left] [&_li_p]:mb-0 [&_li_strong]:!text-left [&>p]:mb-4 [&>p]:text-justify [&>p]:[text-justify:inter-word] [&>p]:hyphens-auto ${
                  onSaveLetter
                    ? "cursor-text hover:bg-slate-50/70 dark:hover:bg-slate-900/40 p-2 -m-2"
                    : ""
                }`}
              >
                <ReactMarkdown
                  skipHtml
                  allowedElements={ALLOWED_MARKDOWN_ELEMENTS}
                  urlTransform={safeUrlTransform}
                  components={{
                    a: ({ href, children, ...props }) => {
                      if (!href) {
                        return <span>{children}</span>;
                      }
                      const isExternal =
                        href.startsWith("http://") ||
                        href.startsWith("https://");
                      return (
                        <a
                          {...props}
                          href={href}
                          target={isExternal ? "_blank" : undefined}
                          rel={isExternal ? "noopener noreferrer" : undefined}
                          className="text-indigo-600 dark:text-indigo-400 underline underline-offset-2"
                        >
                          {children}
                        </a>
                      );
                    },
                    h2: ({ children, ...props }) => {
                      const text = String(children ?? "");
                      const isTarget = text.toLowerCase().includes("miksi koen");
                      return (
                        <h2
                          {...props}
                          style={{
                            textAlign: "left",
                            ...(isTarget
                              ? { breakBefore: "page", pageBreakBefore: "always" }
                              : {}),
                          }}
                        >
                          {children}
                        </h2>
                      );
                    },
                    h3: ({ children, ...props }) => {
                      const text = String(children ?? "");
                      const isTarget = text.toLowerCase().includes("miksi koen");
                      return (
                        <h3
                          {...props}
                          style={{
                            textAlign: "left",
                            ...(isTarget
                              ? { breakBefore: "page", pageBreakBefore: "always" }
                              : {}),
                          }}
                        >
                          {children}
                        </h3>
                      );
                    },
                    ul: ({ children, ...props }) => (
                      <ul {...props} style={{ textAlign: "left" }}>
                        {children}
                      </ul>
                    ),
                    li: ({ children, ...props }) => (
                      <li {...props} style={{ textAlign: "left" }}>
                        {children}
                      </li>
                    ),
                  }}
                >
                  {generatedLetter.slice(0, MAX_LETTER_LENGTH)}
                </ReactMarkdown>
              </div>
            )}

            <div className="pt-2 mt-4 text-left">
              <p className="!text-left m-0 p-0 leading-tight text-slate-700 dark:text-slate-300 print:text-black">
                Ystävällisin terveisin,
                <br />
                <strong className="font-semibold text-slate-900 dark:text-white print:text-black">
                  {editFullName || "Etunimi Sukunimi"},{" "}
                  {editCity || "Paikkakunta"}
                </strong>
                <br />
                {editPhone || "Puhelinnumero"}
                <br />
                {editEmail || "Sähköposti"}
              </p>
            </div>
          </div>
        ) : (
          <div className="py-12 text-center text-slate-400">
            <p className="text-sm">Ei hakemusta saatavilla.</p>
            {safeError && (
              <p className="text-xs text-red-500 mt-2">{safeError}</p>
            )}
            <button
              type="button"
              onClick={() => setConfirmRegenerateOpen(true)}
              className="mt-4 min-h-[44px] inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-600 text-white font-semibold text-sm hover:bg-indigo-700 transition cursor-pointer"
            >
              <Sparkles size={16} />
              Yritä uudelleen AI:lla
            </button>
          </div>
        )}
      </article>

      {confirmRegenerateOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="regenerate-confirm-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 print:hidden"
        >
          <div className="w-full max-w-md rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-6 shadow-xl text-left">
            <h3
              id="regenerate-confirm-title"
              className="text-base font-bold text-slate-900 dark:text-white"
            >
              Generoidaanko uusi hakemus?
            </h3>
            <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
              Uuden työhakemuksen luominen kuluttaa <strong>1 AI-krediitin</strong>.
              Haluatko varmasti jatkaa?
            </p>
            <div className="mt-6 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setConfirmRegenerateOpen(false)}
                className="min-h-[44px] inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition cursor-pointer"
              >
                Peruuta
              </button>
              <button
                type="button"
                onClick={handleConfirmRegenerate}
                className="min-h-[44px] inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 text-sm font-semibold text-white hover:bg-indigo-700 transition cursor-pointer"
              >
                <Sparkles size={16} />
                Vahvista ja generoi
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}