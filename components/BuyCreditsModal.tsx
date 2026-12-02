"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { motion, AnimatePresence } from "framer-motion";
import { X, Sparkles, ArrowRight, MessageSquareHeart, Gift, ChevronDown } from "lucide-react";

interface BuyCreditsModalProps {
  isOpen: boolean;
  onClose: () => void;
  credits: number | null;
}

export default function BuyCreditsModal({ isOpen, onClose, credits }: BuyCreditsModalProps) {
  const [mounted, setMounted] = useState(false);
  const [isInstructionsOpen, setIsInstructionsOpen] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  if (!mounted) return null;

  const handleGoToContact = () => {
    onClose();
    window.open("/contact", "_blank", "noopener,noreferrer");
  };

  return createPortal(
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          onClick={onClose}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-md cursor-pointer"
        >
          <motion.div
            initial={{ scale: 0.95, opacity: 0, y: 12 }}
            animate={{ scale: 1, opacity: 1, y: 0 }}
            exit={{ scale: 0.95, opacity: 0, y: 12 }}
            transition={{ type: "spring", duration: 0.3, bounce: 0.1 }}
            onClick={(e) => e.stopPropagation()}
            className="bg-white dark:bg-[#131622] border border-slate-200 dark:border-slate-800/85 w-full max-w-md mx-4 rounded-3xl shadow-2xl overflow-hidden flex flex-col cursor-default relative max-h-[90vh]"
          >
            {/* Koristeellinen hehku taustalla */}
            <div className="absolute -top-24 -right-24 w-48 h-48 bg-indigo-500/10 dark:bg-indigo-600/20 rounded-full blur-3xl pointer-events-none" />
            <div className="absolute -bottom-24 -left-24 w-48 h-48 bg-violet-500/10 dark:bg-violet-600/20 rounded-full blur-3xl pointer-events-none" />

            {/* Modal Header */}
            <div className="p-5 sm:p-6 border-b border-slate-100 dark:border-slate-800/60 flex items-center justify-between bg-slate-50/50 dark:bg-[#181b2a]/50 relative z-10 shrink-0">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-indigo-500 via-indigo-600 to-violet-600 flex items-center justify-center text-white shadow-lg shadow-indigo-600/30 shrink-0">
                  <Sparkles size={22} className="animate-pulse" />
                </div>
                <div>
                  <h3 className="font-bold text-base sm:text-lg text-slate-900 dark:text-slate-100">
                    AI-krediitit &amp; Koekäyttö
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Nykyinen käyttösaldosi
                  </p>
                </div>
              </div>
              <button
                onClick={onClose}
                className="p-2 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800/80 transition cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            {/* Modal Content */}
            <div className="p-6 sm:p-7 flex flex-col items-center text-center space-y-5 relative z-10 overflow-y-auto">
              {/* Saldo-ympyrä */}
              <div className="relative shrink-0">
                <div className="absolute inset-0 rounded-full bg-gradient-to-tr from-indigo-500 to-violet-500 blur-md opacity-40 animate-pulse" />
                <div className="relative w-24 h-24 rounded-full bg-white dark:bg-[#181b2a] border-2 border-indigo-500/30 dark:border-indigo-500/40 flex flex-col items-center justify-center shadow-xl">
                  <span className="text-3xl font-extrabold bg-gradient-to-r from-indigo-600 to-violet-600 dark:from-indigo-400 dark:to-violet-400 bg-clip-text text-transparent">
                    {credits !== null ? credits : "..."}
                  </span>
                  <span className="text-[10px] uppercase tracking-wider font-bold text-slate-400 dark:text-slate-500 mt-0.5">
                    krediittiä
                  </span>
                </div>
              </div>

              <div className="space-y-2 shrink-0">
                <h4 className="font-extrabold text-base sm:text-lg text-slate-900 dark:text-slate-100">
                  Kiinnostuitko lisäkrediiteistä?
                </h4>
                <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 leading-relaxed max-w-sm">
                  Etsimme uusia koekäyttäjiä kehittämään palvelua ja toimintoja! Vastineeksi
                  kokemuksistasi, palautteestasi ja parannusehdotuksistasi saat maksuttomia
                  lisäkrediittejä ja pääset vaikuttamaan suoraan tuleviin ominaisuuksiin.
                </p>
                <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 font-medium leading-relaxed max-w-sm pt-0.5">
                  Näin maksimoit mahdollisuutesi työllistyä tämän työkalun avulla, kun
                  hiomme hakemuksesi ja palvelun entistä osuvammiksi.
                </p>
              </div>

              {/* Avattava ohjeet-osio */}
              <div className="w-full max-w-sm text-left rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-[#181b2a]/70 shrink-0">
                <button
                  type="button"
                  onClick={() => setIsInstructionsOpen((prev) => !prev)}
                  aria-expanded={isInstructionsOpen}
                  className="w-full px-4 py-3 flex items-center justify-between text-xs sm:text-sm font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100/80 dark:hover:bg-slate-800/60 transition rounded-2xl cursor-pointer"
                >
                  <span>Ohjeet</span>
                  <ChevronDown
                    size={16}
                    className={`text-slate-400 transition-transform duration-200 shrink-0 ${
                      isInstructionsOpen ? "rotate-180" : ""
                    }`}
                  />
                </button>

                <AnimatePresence initial={false}>
                  {isInstructionsOpen && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: "auto", opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.2 }}
                      className="overflow-hidden"
                    >
                      <div className="px-4 pb-4 pt-2.5 text-xs text-slate-600 dark:text-slate-300 space-y-2 border-t border-slate-200/60 dark:border-slate-800/60 leading-relaxed">
                        <p>
                          1. Kirjoita viesti aiheella{" "}
                          <span className="font-semibold text-indigo-600 dark:text-indigo-400 select-all">
                            yhteistyö - lisäkrediitit
                          </span>
                          .
                        </p>
                        <p>
                          2. Kerro lyhyesti käyttökokemuksestasi, mikä toimi hyvin ja mitä
                          parannuksia tai uusia toimintoja toivoisit.
                        </p>
                        <p>
                          3. Saat palautteen perusteella lisäkrediittejä tilillesi ja
                          varmistat parhaan hyödyn työnhakuusi.
                        </p>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              {/* Action Button -> /contact uuteen välilehteen */}
              <button
                type="button"
                onClick={handleGoToContact}
                className="w-full py-3.5 sm:py-4 px-6 rounded-2xl bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-500 hover:to-violet-500 text-white font-bold text-sm shadow-xl shadow-indigo-600/30 flex items-center justify-center gap-2.5 transition-all transform hover:-translate-y-0.5 active:translate-y-0 cursor-pointer group shrink-0"
              >
                <MessageSquareHeart size={18} className="text-indigo-200 group-hover:scale-110 transition-transform shrink-0" />
                <span>Siirry yhteydenottolomakkeelle</span>
                <ArrowRight size={16} className="group-hover:translate-x-1 transition-transform shrink-0" />
              </button>
              <span className="text-xs text-gray-400">Avautuu uuteen ikkunaan.</span>
            </div>

            {/* Modal Footer */}
            <div className="p-4 px-6 bg-slate-50/50 dark:bg-[#181b2a]/50 border-t border-slate-100 dark:border-slate-800/60 flex items-center justify-center text-xs text-slate-500 dark:text-slate-400 relative z-10 gap-1.5 shrink-0">
              <Gift size={15} className="text-indigo-500 shrink-0" />
              <span>Palautteesta ja ideoista luvassa reilusti lisäkrediittejä</span>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body
  );
}