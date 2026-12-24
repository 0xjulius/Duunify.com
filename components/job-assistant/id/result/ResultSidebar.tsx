"use client";

import { useState } from "react";
import Link from "next/link";
import {
  Copy,
  Check,
  Download,
  RefreshCw,
  Pencil,
  Trash2,
  FileText,
  Sparkles,
  X,
} from "lucide-react";

interface ResultSidebarProps {
  generating: boolean;
  hasLetter: boolean;
  copied: boolean;
  isEditingHeader: boolean;
  onCopy: () => void;
  onPrint: () => void;
  onRegenerate: () => void;
  onToggleEditHeader: () => void;
  onDelete: () => void;
}

export function ResultSidebar({
  generating,
  hasLetter,
  copied,
  isEditingHeader,
  onCopy,
  onPrint,
  onRegenerate,
  onToggleEditHeader,
  onDelete,
}: ResultSidebarProps) {
  const [confirmRegenerate, setConfirmRegenerate] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const handleConfirmRegenerate = () => {
    setConfirmRegenerate(false);
    onRegenerate();
  };

  const handleConfirmDelete = () => {
    setConfirmDelete(false);
    onDelete();
  };

  return (
    <aside className="space-y-4 pb-12 sm:pb-0 print:hidden">
      {/* ENSISIJAISET TOIMINNOT */}
      <div className="p-3 rounded-2xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-[#1F2937] shadow-sm space-y-2.5">
        <button
          type="button"
          onClick={onCopy}
          disabled={generating || !hasLetter}
          className={`w-full min-h-[44px] inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl font-semibold transition disabled:opacity-50 cursor-pointer shadow-sm ${
            copied
              ? "bg-emerald-600 hover:bg-emerald-700 text-white"
              : "bg-indigo-600 hover:bg-indigo-700 text-white"
          }`}
        >
          {copied ? <Check size={17} /> : <Copy size={17} />}
          {copied ? "Kopioitu!" : "Kopioi teksti"}
        </button>

        <button
          type="button"
          onClick={onPrint}
          disabled={generating || !hasLetter}
          className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-indigo-50/70 dark:bg-indigo-950/35 border border-indigo-200/80 dark:border-indigo-800/60 text-indigo-800 dark:text-indigo-200 hover:bg-indigo-100/80 dark:hover:bg-indigo-900/50 font-semibold transition disabled:opacity-50 cursor-pointer"
        >
          <Download size={17} />
          Tulosta / Lataa PDF
        </button>

        <button
          type="button"
          onClick={onToggleEditHeader}
          className={`w-full min-h-[44px] inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl border font-semibold transition cursor-pointer ${
            isEditingHeader
              ? "bg-indigo-50 dark:bg-indigo-950/50 border-indigo-300 dark:border-indigo-700 text-indigo-700 dark:text-indigo-300"
              : "border-slate-200 dark:border-[#1F2937] bg-slate-50 dark:bg-slate-900/60 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
          }`}
        >
          <Pencil size={17} />
          {isEditingHeader ? "Sulje muokkaus" : "Muokkaa ylätunnistetta"}
        </button>
      </div>

      {/* SIIRTYMÄ */}
      <Link
        href="/job-assistant/cover-letters"
        className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-[#1F2937] text-slate-700 dark:text-slate-200 font-semibold hover:bg-slate-50 dark:hover:bg-slate-800/80 transition shadow-sm"
      >
        <FileText size={17} className="text-slate-500 dark:text-slate-400" />
        Kaikki hakemukset
      </Link>

      {/* AI-GENEROINTI (ERILLÄ VAHINKOKLIKKAUSTEN VÄLTTÄMISEKSI) */}
      <div className="p-3 rounded-2xl bg-slate-50/90 dark:bg-slate-900/50 border border-slate-200 dark:border-[#1F2937] shadow-sm space-y-2.5">
        {!confirmRegenerate ? (
          <button
            type="button"
            onClick={() => {
              setConfirmDelete(false);
              setConfirmRegenerate(true);
            }}
            disabled={generating}
            className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-violet-50 dark:bg-violet-950/40 border border-violet-200 dark:border-violet-800/60 text-violet-800 dark:text-violet-200 hover:bg-violet-100 dark:hover:bg-violet-900/50 font-semibold transition disabled:opacity-50 cursor-pointer shadow-sm"
          >
            <RefreshCw size={17} className={generating ? "animate-spin" : ""} />
            {generating ? "Luodaan..." : "Luo uusi versio Geminillä"}
          </button>
        ) : (
          <div
            role="dialog"
            aria-label="Vahvista uuden version luonti"
            className="p-3 rounded-xl bg-white dark:bg-[#111827] border border-violet-300 dark:border-violet-700 space-y-3"
          >
            <div className="flex items-start gap-2 text-left">
              <Sparkles
                size={17}
                className="text-violet-600 dark:text-violet-400 shrink-0 mt-0.5"
              />
              <div className="space-y-1">
                <p className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  Luodaanko uusi versio?
                </p>
                <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                  Nykyinen saatekirje korvataan ja toiminto käyttää 1
                  AI-krediitin.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setConfirmRegenerate(false)}
                className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-sm font-semibold hover:bg-slate-100 dark:hover:bg-slate-700 transition cursor-pointer"
              >
                <X size={15} />
                Peruuta
              </button>
              <button
                type="button"
                onClick={handleConfirmRegenerate}
                disabled={generating}
                className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold transition disabled:opacity-50 cursor-pointer"
              >
                <RefreshCw size={15} />
                Vahvista
              </button>
            </div>
          </div>
        )}

        {!confirmDelete ? (
          <button
            type="button"
            onClick={() => {
              setConfirmRegenerate(false);
              setConfirmDelete(true);
            }}
            disabled={generating || !hasLetter}
            className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl border border-red-200 dark:border-red-900/50 bg-red-50 dark:bg-red-950/30 text-red-700 dark:text-red-400 hover:bg-red-100 dark:hover:bg-red-900/50 font-semibold transition disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
          >
            <Trash2 size={17} />
            Poista työhakemus
          </button>
        ) : (
          <div
            role="dialog"
            aria-label="Vahvista poistaminen"
            className="p-3 rounded-xl bg-white dark:bg-[#111827] border border-red-300 dark:border-red-800 space-y-3"
          >
            <div className="flex items-start gap-2 text-left">
              <Trash2
                size={17}
                className="text-red-600 dark:text-red-400 shrink-0 mt-0.5"
              />
              <div className="space-y-1">
                <p className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  Poistetaanko saatekirje?
                </p>
                <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                  Tallennettu saatekirje poistetaan tietokannasta. Toimintoa ei
                  voi peruuttaa.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setConfirmDelete(false)}
                className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-sm font-semibold hover:bg-slate-100 dark:hover:bg-slate-700 transition cursor-pointer"
              >
                <X size={15} />
                Peruuta
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                disabled={generating || !hasLetter}
                className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white text-sm font-semibold transition disabled:opacity-50 cursor-pointer"
              >
                <Trash2 size={15} />
                Poista
              </button>
            </div>
          </div>
        )}
      </div>
    </aside>
  );
}