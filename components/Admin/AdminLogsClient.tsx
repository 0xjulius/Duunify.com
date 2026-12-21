"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import LocalDate from "@/components/local-date";
import {
  AlertCircle,
  CheckCircle2,
  AlertTriangle,
  ShieldAlert,
  Info,
  Globe,
  Monitor,
  Copy,
  Check,
  X,
  ChevronLeft,
  ChevronRight,
  Clock,
  Tag,
  Terminal,
  ExternalLink,
} from "lucide-react";

export type AdminLog = {
  id: string;
  created_at: string;
  action: string;
  details: string;
  ip_address: string | null;
  user_agent: string | null;
  referrer: string | null;
  status: "success" | "failure" | "warning" | "critical" | "info";
  category: string;
  profiles: {
    email: string;
    role: string;
    avatar_url?: string;
  } | null;
};

interface AdminLogsClientProps {
  logs: AdminLog[];
  currentPage: number;
  totalPages: number;
  totalLogs: number;
  searchQuery: string;
  statusFilter: string;
}

function parseUserAgent(ua: string | null): { label: string; full: string } {
  if (!ua) return { label: "—", full: "" };

  let browser = "Selain";
  if (ua.includes("Edg/")) browser = "Edge";
  else if (ua.includes("Chrome/") && !ua.includes("Chromium"))
    browser = "Chrome";
  else if (ua.includes("Firefox/")) browser = "Firefox";
  else if (ua.includes("Safari/") && !ua.includes("Chrome")) browser = "Safari";

  let os = "";
  if (ua.includes("Windows")) os = "Windows";
  else if (ua.includes("Mac OS")) os = "macOS";
  else if (ua.includes("Android")) os = "Android";
  else if (ua.includes("iPhone") || ua.includes("iPad")) os = "iOS";
  else if (ua.includes("Linux")) os = "Linux";

  return { label: os ? `${browser} · ${os}` : browser, full: ua };
}

function formatReferrer(referrer: string | null): string {
  if (!referrer || referrer === "Suoraan sivustolle") return "Suoraan";
  try {
    return new URL(referrer).hostname.replace("www.", "");
  } catch {
    return referrer.slice(0, 28);
  }
}

function getAvatarUrl(profiles: AdminLog["profiles"]): string {
  if (profiles?.email) {
    return (
      profiles.avatar_url ||
      `https://api.dicebear.com/7.x/initials/svg?seed=${encodeURIComponent(profiles.email)}&backgroundColor=4f46e5&textColor=ffffff`
    );
  }
  return "https://api.dicebear.com/7.x/bottts/svg?seed=system&backgroundColor=4f46e5";
}

const STATUS_META: Record<
  AdminLog["status"],
  {
    label: string;
    badge: string;
    dot: string;
    icon: React.ElementType;
  }
> = {
  success: {
    label: "Onnistunut",
    badge:
      "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-600/20 dark:bg-emerald-500/10 dark:text-emerald-400 dark:ring-emerald-500/20",
    dot: "bg-emerald-500",
    icon: CheckCircle2,
  },
  failure: {
    label: "Virhe",
    badge:
      "bg-rose-50 text-rose-700 ring-1 ring-rose-600/20 dark:bg-rose-500/10 dark:text-rose-400 dark:ring-rose-500/20",
    dot: "bg-rose-500",
    icon: AlertCircle,
  },
  warning: {
    label: "Varoitus",
    badge:
      "bg-amber-50 text-amber-800 ring-1 ring-amber-600/20 dark:bg-amber-500/10 dark:text-amber-300 dark:ring-amber-500/20",
    dot: "bg-amber-500",
    icon: AlertTriangle,
  },
  critical: {
    label: "Kriittinen",
    badge:
      "bg-red-100 text-red-800 ring-1 ring-red-600/30 dark:bg-red-500/20 dark:text-red-300 dark:ring-red-500/40 font-bold",
    dot: "bg-red-600 animate-pulse",
    icon: ShieldAlert,
  },
  info: {
    label: "Info",
    badge:
      "bg-indigo-50 text-indigo-700 ring-1 ring-indigo-600/20 dark:bg-indigo-500/10 dark:text-indigo-300 dark:ring-indigo-500/20",
    dot: "bg-indigo-500",
    icon: Info,
  },
};

export default function AdminLogsClient({
  logs,
  currentPage,
  totalPages,
  totalLogs,
  searchQuery,
  statusFilter,
}: AdminLogsClientProps) {
  const [selectedLog, setSelectedLog] = useState<AdminLog | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setSelectedLog(null);
    };
    if (selectedLog) {
      window.addEventListener("keydown", onKeyDown);
      document.body.style.overflow = "hidden";
    }
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = "";
    };
  }, [selectedLog]);

  const copyValue = async (key: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 1800);
    } catch {
      // fallback hiljaisesti
    }
  };

  const buildPageHref = (page: number) => {
    const params = new URLSearchParams();
    if (searchQuery) params.set("search", searchQuery);
    if (statusFilter !== "all") params.set("status", statusFilter);
    params.set("page", String(page));
    return `?${params.toString()}`;
  };

  const selectedMeta = selectedLog
    ? STATUS_META[selectedLog.status || "info"] || STATUS_META.info
    : null;
  const SelectedIcon = selectedMeta?.icon || Info;

  return (
    <>
      <div className="bg-white dark:bg-[#141720] rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden">
        {logs.length === 0 ? (
          <div className="px-6 py-20 text-center">
            <div className="mx-auto w-12 h-12 rounded-2xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center mb-3">
              <AlertCircle className="text-slate-400" size={22} />
            </div>
            <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">
              Ei hakukriteereitä vastaavia lokeja
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Kokeile tyhjentää hakusana tai vaihtaa tilasuodatinta.
            </p>
          </div>
        ) : (
          <>
            {/* --- MOBIILI & TABLETTI: Tiivis korttilista --- */}
            <div className="lg:hidden divide-y divide-slate-100 dark:divide-slate-800/80">
              {logs.map((log) => {
                const meta =
                  STATUS_META[log.status || "info"] || STATUS_META.info;
                const isSelected = selectedLog?.id === log.id;

                return (
                  <button
                    key={log.id}
                    type="button"
                    onClick={() => setSelectedLog(log)}
                    className={`w-full text-left px-4 py-4 transition cursor-pointer active:bg-slate-100 dark:active:bg-slate-800/70 space-y-2.5 ${
                      isSelected
                        ? "bg-indigo-50/60 dark:bg-indigo-500/10"
                        : "hover:bg-slate-50/70 dark:hover:bg-slate-800/30"
                    }`}
                  >
                    {/* Ylärivi: tilapilleri + aikaleima */}
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold min-w-0 ${meta.badge}`}
                      >
                        <span
                          className={`w-1.5 h-1.5 rounded-full shrink-0 ${meta.dot}`}
                        />
                        <span className="truncate">{log.action}</span>
                      </span>
                      <span className="text-[11px] font-medium text-slate-400 dark:text-slate-500 tabular-nums shrink-0">
                        <LocalDate date={log.created_at} />
                      </span>
                    </div>

                    {/* Kuvaus */}
                    <p className="text-xs text-slate-700 dark:text-slate-200 line-clamp-2 leading-relaxed">
                      {log.details}
                    </p>

                    {/* Alarivi: käyttäjä + IP/lähde */}
                    <div className="flex items-center justify-between gap-3 pt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                      <div className="flex items-center gap-2 min-w-0">
                        <img
                          src={getAvatarUrl(log.profiles)}
                          alt="Avatar"
                          className="w-5 h-5 rounded-full border border-slate-200 dark:border-slate-700 object-cover shrink-0"
                        />
                        <span className="truncate font-medium text-slate-700 dark:text-slate-300">
                          {log.profiles?.email || "Järjestelmä"}
                        </span>
                      </div>
                      <span className="font-mono text-[10px] text-slate-400 truncate shrink-0">
                        {log.ip_address || formatReferrer(log.referrer)}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* --- TYÖPÖYTÄ: Lokitaulukko --- */}
            <div className="hidden lg:block w-full overflow-x-auto">
              <div className="min-w-[1040px] divide-y divide-slate-100 dark:divide-slate-800/80">
                <div className="grid grid-cols-[140px_210px_165px_1fr_130px_130px] gap-4 bg-slate-50/80 dark:bg-[#0f1219] px-6 py-3.5 text-[11px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider">
                  <div>Aikaleima</div>
                  <div>Käyttäjä</div>
                  <div>Tila / Toiminto</div>
                  <div>Kuvaus</div>
                  <div>IP / Lähde</div>
                  <div>Selain</div>
                </div>

                {logs.map((log) => {
                  const ua = parseUserAgent(log.user_agent);
                  const referrerLabel = formatReferrer(log.referrer);
                  const meta =
                    STATUS_META[log.status || "info"] || STATUS_META.info;
                  const isSelected = selectedLog?.id === log.id;

                  return (
                    <button
                      key={log.id}
                      type="button"
                      onClick={() => setSelectedLog(log)}
                      className={`w-full text-left grid grid-cols-[140px_210px_165px_1fr_130px_130px] gap-4 items-center px-6 py-4 transition cursor-pointer group ${
                        isSelected
                          ? "bg-indigo-50/60 dark:bg-indigo-500/10"
                          : "hover:bg-slate-50/80 dark:hover:bg-slate-800/40"
                      }`}
                    >
                      <div className="text-xs font-medium text-slate-500 dark:text-slate-400 tabular-nums">
                        <LocalDate date={log.created_at} />
                      </div>

                      <div className="flex items-center gap-2.5 min-w-0">
                        <img
                          src={getAvatarUrl(log.profiles)}
                          alt="Avatar"
                          className="w-7 h-7 rounded-full border border-slate-200 dark:border-slate-700 object-cover shrink-0"
                        />
                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                            {log.profiles?.email || "Järjestelmä"}
                          </p>
                          <p className="text-[11px] text-slate-400 dark:text-slate-500 truncate">
                            {log.profiles?.role === "admin"
                              ? "Admin"
                              : log.category || "Yleinen"}
                          </p>
                        </div>
                      </div>

                      <div className="min-w-0">
                        <span
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold max-w-full ${meta.badge}`}
                        >
                          <span
                            className={`w-1.5 h-1.5 rounded-full shrink-0 ${meta.dot}`}
                          />
                          <span className="truncate">{log.action}</span>
                        </span>
                      </div>

                      <div className="text-xs text-slate-600 dark:text-slate-300 truncate group-hover:text-slate-900 dark:group-hover:text-white transition">
                        {log.details}
                      </div>

                      <div className="min-w-0">
                        <p className="text-xs font-mono text-slate-600 dark:text-slate-300 truncate">
                          {log.ip_address || "—"}
                        </p>
                        <p className="text-[11px] text-slate-400 truncate flex items-center gap-1 mt-0.5">
                          <Globe size={10} className="shrink-0" />
                          {referrerLabel}
                        </p>
                      </div>

                      <div className="text-xs text-slate-500 dark:text-slate-400 truncate flex items-center justify-between gap-2">
                        <span className="truncate">{ua.label}</span>
                        <ChevronRight
                          size={14}
                          className="text-slate-300 dark:text-slate-600 group-hover:text-indigo-500 group-hover:translate-x-0.5 transition shrink-0"
                        />
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </>
        )}

       {/* PAGINATION */}
        {totalPages > 1 && (
          <div className="px-4 sm:px-6 py-4 pb-6 sm:pb-4 bg-slate-50/70 dark:bg-[#0f1219] border-t border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400 tabular-nums">
              Sivu{" "}
              <span className="font-bold text-slate-900 dark:text-white">
                {currentPage}
              </span>{" "}
              / <span className="font-bold">{totalPages}</span> · Yhteensä{" "}
              <span className="font-bold text-slate-900 dark:text-white">
                {totalLogs}
              </span>{" "}
              tapahtumaa
            </p>
            <div className="flex items-center gap-1.5 self-end sm:self-auto">
              <Link
                href={buildPageHref(Math.max(1, currentPage - 1))}
                className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold border border-slate-200 dark:border-slate-700 transition ${
                  currentPage === 1
                    ? "pointer-events-none opacity-40"
                    : "bg-white dark:bg-[#141720] text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
                }`}
              >
                <ChevronLeft size={14} />
                Edellinen
              </Link>

              <Link
                href={buildPageHref(Math.min(totalPages, currentPage + 1))}
                className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold border border-slate-200 dark:border-slate-700 transition ${
                  currentPage === totalPages
                    ? "pointer-events-none opacity-40"
                    : "bg-white dark:bg-[#141720] text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
                }`}
              >
                Seuraava
                <ChevronRight size={14} />
              </Link>
            </div>
          </div>
        )}
      </div>

      {/* Yksityiskohtien Slide-Over Modaali (mobiilissa koko leveys) */}
      <AnimatePresence>
        {selectedLog && selectedMeta && (
          <div className="fixed inset-0 z-50 flex justify-end">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setSelectedLog(null)}
              className="fixed inset-0 bg-slate-950/45 backdrop-blur-[2px]"
            />

            <motion.div
              initial={{ x: "100%" }}
              animate={{ x: 0 }}
              exit={{ x: "100%" }}
              transition={{ type: "spring", stiffness: 360, damping: 36 }}
              className="relative z-10 w-full sm:max-w-lg h-full bg-white dark:bg-[#141720] sm:border-l border-slate-200 dark:border-slate-800 shadow-2xl flex flex-col"
            >
              {/* Header */}
              <div className="px-5 sm:px-6 py-5 border-b border-slate-200 dark:border-slate-800 flex items-start justify-between gap-4">
                <div className="space-y-2 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold ${selectedMeta.badge}`}
                    >
                      <SelectedIcon size={13} />
                      {selectedMeta.label}
                    </span>
                    {selectedLog.category && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-[11px] font-medium">
                        <Tag size={11} />
                        {selectedLog.category}
                      </span>
                    )}
                  </div>
                  <h2 className="text-lg font-bold text-slate-900 dark:text-white break-words">
                    {selectedLog.action}
                  </h2>
                </div>

                <button
                  type="button"
                  onClick={() => setSelectedLog(null)}
                  aria-label="Sulje"
                  className="p-2 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 dark:hover:text-slate-200 dark:hover:bg-slate-800 transition cursor-pointer shrink-0"
                >
                  <X size={18} />
                </button>
              </div>

              {/* Body */}
              <div className="flex-1 overflow-y-auto px-5 sm:px-6 py-5 sm:py-6 space-y-6">
                <div className="space-y-2">
                  <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
                    Tapahtuman kuvaus
                  </p>
                  <div className="p-4 rounded-xl bg-slate-50 dark:bg-[#0f1219] border border-slate-200/80 dark:border-slate-800 text-sm text-slate-700 dark:text-slate-200 leading-relaxed whitespace-pre-wrap break-words">
                    {selectedLog.details || "Ei tarkempaa kuvausta."}
                  </div>
                </div>

                <div className="space-y-2">
                  <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
                    Käyttäjä / Tekijä
                  </p>
                  <div className="flex items-center gap-3 p-3.5 rounded-xl border border-slate-200 dark:border-slate-800">
                    <img
                      src={getAvatarUrl(selectedLog.profiles)}
                      alt="Avatar"
                      className="w-10 h-10 rounded-full border border-slate-200 dark:border-slate-700 object-cover shrink-0"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-bold text-slate-900 dark:text-white truncate">
                        {selectedLog.profiles?.email || "Järjestelmä"}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 capitalize">
                        Rooli: {selectedLog.profiles?.role || "system"}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="space-y-2">
                  <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
                    Tekniset tiedot
                  </p>
                  <div className="rounded-xl border border-slate-200 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                    <div className="flex items-center justify-between gap-4 px-4 py-3">
                      <span className="text-slate-500 dark:text-slate-400 flex items-center gap-2 shrink-0">
                        <Clock size={13} />
                        Aikaleima
                      </span>
                      <span className="font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
                        <LocalDate date={selectedLog.created_at} />
                      </span>
                    </div>

                    <div className="flex items-center justify-between gap-4 px-4 py-3">
                      <span className="text-slate-500 dark:text-slate-400 flex items-center gap-2 shrink-0">
                        <Terminal size={13} />
                        Tapahtuma-ID
                      </span>
                      <button
                        type="button"
                        onClick={() => copyValue("id", selectedLog.id)}
                        className="inline-flex items-center gap-1.5 font-mono text-slate-700 dark:text-slate-300 hover:text-indigo-600 dark:hover:text-indigo-400 transition cursor-pointer min-w-0"
                      >
                        <span className="truncate max-w-[160px] sm:max-w-[190px]">
                          {selectedLog.id}
                        </span>
                        {copiedKey === "id" ? (
                          <Check size={13} className="text-emerald-500 shrink-0" />
                        ) : (
                          <Copy size={13} className="shrink-0 opacity-60" />
                        )}
                      </button>
                    </div>

                    <div className="flex items-center justify-between gap-4 px-4 py-3">
                      <span className="text-slate-500 dark:text-slate-400 flex items-center gap-2 shrink-0">
                        <Globe size={13} />
                        IP-osoite
                      </span>
                      {selectedLog.ip_address ? (
                        <button
                          type="button"
                          onClick={() =>
                            copyValue("ip", selectedLog.ip_address!)
                          }
                          className="inline-flex items-center gap-1.5 font-mono font-semibold text-slate-900 dark:text-slate-100 hover:text-indigo-600 dark:hover:text-indigo-400 transition cursor-pointer"
                        >
                          {selectedLog.ip_address}
                          {copiedKey === "ip" ? (
                            <Check size={13} className="text-emerald-500" />
                          ) : (
                            <Copy size={13} className="opacity-60" />
                          )}
                        </button>
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                    </div>

                    <div className="flex items-center justify-between gap-4 px-4 py-3">
                      <span className="text-slate-500 dark:text-slate-400 flex items-center gap-2 shrink-0">
                        <ExternalLink size={13} />
                        Lähde (Referrer)
                      </span>
                      <span className="font-medium text-slate-900 dark:text-slate-100 truncate max-w-[180px] sm:max-w-[230px]">
                        {selectedLog.referrer || "Suoraan sivustolle"}
                      </span>
                    </div>

                    <div className="px-4 py-3 space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-slate-500 dark:text-slate-400 flex items-center gap-2">
                          <Monitor size={13} />
                          Selain (User-Agent)
                        </span>
                        <span className="font-semibold text-slate-900 dark:text-slate-100 text-right">
                          {parseUserAgent(selectedLog.user_agent).label}
                        </span>
                      </div>
                      {selectedLog.user_agent && (
                        <p className="font-mono text-[11px] text-slate-500 dark:text-slate-400 bg-slate-50 dark:bg-[#0f1219] p-2.5 rounded-lg break-all leading-relaxed">
                          {selectedLog.user_agent}
                        </p>
                      )}
                    </div>
                  </div>
                </div>
              </div>

              {/* Footer */}
              <div className="px-5 sm:px-6 py-4 pb-[calc(env(safe-area-inset-bottom)+1rem)] border-t border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#0f1219] flex items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() =>
                    copyValue("json", JSON.stringify(selectedLog, null, 2))
                  }
                  className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#141720] text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition cursor-pointer"
                >
                  {copiedKey === "json" ? (
                    <>
                      <Check size={14} className="text-emerald-500" />
                      Kopioitu JSONina
                    </>
                  ) : (
                    <>
                      <Copy size={14} />
                      Kopioi JSON
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => setSelectedLog(null)}
                  className="px-4 py-2 rounded-xl bg-slate-900 dark:bg-indigo-600 text-white text-xs font-semibold hover:bg-slate-800 dark:hover:bg-indigo-700 transition cursor-pointer"
                >
                  Sulje
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </>
  );
}