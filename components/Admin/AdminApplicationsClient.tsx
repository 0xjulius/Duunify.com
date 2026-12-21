"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { toast } from "sonner";
import LocalDate from "@/components/local-date";
import {
  Search,
  Briefcase,
  MapPin,
  ExternalLink,
  ChevronLeft,
  ChevronRight,
  X,
  Copy,
  Check,
  Building2,
  Clock,
  FileText,
  User,
  Wallet,
  Calendar,
  Trash2,
  AlertTriangle,
} from "lucide-react";

export type AdminApplication = {
  id: string;
  created_at: string;
  company: string | null;
  company_logo: string | null;
  job_title: string | null;
  job_url: string | null;
  location: string | null;
  applied_date: string | null;
  valid_through: string | null;
  status: string | null;
  employment_type: string | null;
  salary_min: number | null;
  salary_max: number | null;
  job_description: string | null;
  user_id: string;
  profiles: {
    email: string;
    full_name?: string | null;
    avatar_url?: string | null;
  } | null;
};

interface AdminApplicationsClientProps {
  applications: AdminApplication[];
  currentPage: number;
  totalPages: number;
  totalApps: number;
  searchQuery: string;
  statusFilter: string;
}

const STATUS_FILTERS = [
  { id: "all", label: "Kaikki" },
  { id: "Tallennettu", label: "Tallennettu" },
  { id: "Haettu", label: "Haettu" },
  { id: "Haastattelu", label: "Haastattelu" },
  { id: "Tarjous", label: "Tarjous" },
  { id: "Hylätty", label: "Hylätty" },
  { id: "Arkistoitu", label: "Arkistoitu" },
];

function getStatusMeta(status: string | null) {
  const key = (status || "Tallennettu").toLowerCase();
  switch (key) {
    case "haettu":
    case "applied":
      return {
        label: "Haettu",
        badge:
          "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-600/20 dark:bg-emerald-500/10 dark:text-emerald-400",
        dot: "bg-emerald-500",
      };
    case "haastattelu":
    case "interview":
      return {
        label: "Haastattelu",
        badge:
          "bg-indigo-50 text-indigo-700 ring-1 ring-indigo-600/20 dark:bg-indigo-500/10 dark:text-indigo-300",
        dot: "bg-indigo-500",
      };
    case "tarjous":
    case "offer":
      return {
        label: "Tarjous",
        badge:
          "bg-amber-50 text-amber-800 ring-1 ring-amber-600/20 dark:bg-amber-500/10 dark:text-amber-300",
        dot: "bg-amber-500",
      };
    case "hylätty":
    case "rejected":
      return {
        label: "Hylätty",
        badge:
          "bg-rose-50 text-rose-700 ring-1 ring-rose-600/20 dark:bg-rose-500/10 dark:text-rose-400",
        dot: "bg-rose-500",
      };
    case "arkistoitu":
    case "archived":
      return {
        label: "Arkistoitu",
        badge:
          "bg-slate-100 text-slate-600 ring-1 ring-slate-500/20 dark:bg-slate-800 dark:text-slate-300",
        dot: "bg-slate-400",
      };
    default:
      return {
        label: status || "Tallennettu",
        badge:
          "bg-sky-50 text-sky-700 ring-1 ring-sky-600/20 dark:bg-sky-500/10 dark:text-sky-300",
        dot: "bg-sky-500",
      };
  }
}

function formatSalary(min: number | null, max: number | null): string {
  if (min && max)
    return `${min.toLocaleString("fi-FI")}–${max.toLocaleString("fi-FI")} €/kk`;
  if (min) return `alkaen ${min.toLocaleString("fi-FI")} €/kk`;
  if (max) return `enintään ${max.toLocaleString("fi-FI")} €/kk`;
  return "—";
}

function CompanyLogo({ app, size = 36 }: { app: AdminApplication; size?: number }) {
  if (app.company_logo) {
    return (
      <img
        src={app.company_logo}
        alt={app.company || "Yritys"}
        style={{ width: size, height: size }}
        className="rounded-xl object-contain bg-white border border-slate-200 dark:border-slate-700 p-1 shrink-0"
      />
    );
  }
  return (
    <div
      style={{ width: size, height: size }}
      className="rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-400 shrink-0"
    >
      <Building2 size={Math.max(14, Math.round(size * 0.45))} />
    </div>
  );
}

export default function AdminApplicationsClient({
  applications: initialApplications,
  currentPage,
  totalPages,
  totalApps: initialTotalApps,
  searchQuery,
  statusFilter,
}: AdminApplicationsClientProps) {
  const router = useRouter();
  const [applications, setApplications] = useState(initialApplications);
  const [totalApps, setTotalApps] = useState(initialTotalApps);

  const [selectedApp, setSelectedApp] = useState<AdminApplication | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<AdminApplication | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  useEffect(() => {
    setApplications(initialApplications);
    setTotalApps(initialTotalApps);
  }, [initialApplications, initialTotalApps]);

  useEffect(() => {
    if (!deleteTarget && !selectedApp) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (deleteTarget) setDeleteTarget(null);
        else setSelectedApp(null);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    if (selectedApp) document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = "";
    };
  }, [deleteTarget, selectedApp]);

  const copyValue = async (key: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 1800);
    } catch {
      // hiljainen fallback
    }
  };

  async function confirmDelete() {
    if (!deleteTarget) return;
    setDeleting(true);

    try {
      const res = await fetch(`/api/admin/applications/${deleteTarget.id}`, {
        method: "DELETE",
      });

      if (!res.ok) {
        const body = await res.json().catch(() => null);
        toast.error(body?.error || "Hakemuksen poisto epäonnistui.");
        return;
      }

      const deletedId = deleteTarget.id;
      setApplications((prev) => prev.filter((a) => a.id !== deletedId));
      setTotalApps((prev) => Math.max(0, prev - 1));
      if (selectedApp?.id === deletedId) setSelectedApp(null);
      setDeleteTarget(null);
      toast.success("Hakemus poistettu.");
      router.refresh();
    } catch {
      toast.error("Verkkovirhe hakemuksen poistossa.");
    } finally {
      setDeleting(false);
    }
  }

  const buildPageHref = (page: number) => {
    const params = new URLSearchParams();
    if (searchQuery) params.set("search", searchQuery);
    if (statusFilter !== "all") params.set("status", statusFilter);
    params.set("page", String(page));
    return `?${params.toString()}`;
  };

  const selectedMeta = selectedApp ? getStatusMeta(selectedApp.status) : null;

  return (
    <div className="space-y-4">
      {/* Työkalurivi */}
      <div className="bg-white dark:bg-[#141720] p-4 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <form method="GET" className="relative flex-1 max-w-md flex gap-2">
          <div className="relative flex-1">
            <Search
              className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
              size={16}
            />
            <input
              type="text"
              name="search"
              defaultValue={searchQuery}
              placeholder="Hae yritystä, tehtävää tai sijaintia..."
              className="w-full h-10 pl-9 pr-4 rounded-xl bg-slate-50 dark:bg-[#0f1219] border border-slate-200 dark:border-slate-800 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition"
            />
            {statusFilter !== "all" && (
              <input type="hidden" name="status" value={statusFilter} />
            )}
          </div>
          <button
            type="submit"
            className="h-10 px-4 bg-slate-900 dark:bg-indigo-600 text-white text-xs font-semibold rounded-xl hover:bg-indigo-600 dark:hover:bg-indigo-700 transition cursor-pointer"
          >
            Hae
          </button>
        </form>

        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 lg:pb-0">
          {STATUS_FILTERS.map((btn) => {
            const isActive = statusFilter === btn.id;
            const params = new URLSearchParams();
            if (searchQuery) params.set("search", searchQuery);
            if (btn.id !== "all") params.set("status", btn.id);

            return (
              <Link
                key={btn.id}
                href={`?${params.toString()}`}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition ${
                  isActive
                    ? "bg-indigo-600 text-white shadow-sm"
                    : "bg-slate-100 dark:bg-[#0f1219] text-slate-600 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-800"
                }`}
              >
                {btn.label}
              </Link>
            );
          })}
        </div>
      </div>

      {/* Lista / Taulukko */}
      <div className="bg-white dark:bg-[#141720] rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden">
        {applications.length === 0 ? (
          <div className="px-6 py-20 text-center">
            <div className="mx-auto w-12 h-12 rounded-2xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center mb-3">
              <Briefcase className="text-slate-400" size={22} />
            </div>
            <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">
              Ei hakemuksia hakuehdoilla
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Kokeile vaihtaa tilasuodatinta tai tyhjentää hakukenttä.
            </p>
          </div>
        ) : (
          <>
            {/* MOBIILI */}
            <div className="lg:hidden divide-y divide-slate-100 dark:divide-slate-800/80">
              {applications.map((app) => {
                const meta = getStatusMeta(app.status);
                const salary = formatSalary(app.salary_min, app.salary_max);
                return (
                  <div
                    key={app.id}
                    onClick={() => setSelectedApp(app)}
                    className="px-4 py-4 hover:bg-slate-50/70 dark:hover:bg-slate-800/30 transition cursor-pointer space-y-2.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${meta.badge}`}
                      >
                        <span className={`w-1.5 h-1.5 rounded-full ${meta.dot}`} />
                        {meta.label}
                      </span>
                      <span className="text-[11px] text-slate-400 tabular-nums">
                        {app.applied_date || <LocalDate date={app.created_at} />}
                      </span>
                    </div>

                    <div className="flex items-center gap-3 min-w-0">
                      <CompanyLogo app={app} size={36} />
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-bold text-slate-900 dark:text-white truncate">
                          {app.job_title || "Tehtävä puuttuu"}
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                          {app.company || "Yritys puuttuu"}
                          {app.location ? ` · ${app.location}` : ""}
                        </p>
                      </div>
                    </div>

                    <div
                      className="flex items-center justify-between gap-2 text-[11px] text-slate-400"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <span className="truncate">
                        {app.profiles?.email || app.user_id}
                        {salary !== "—" ? ` · ${salary}` : ""}
                      </span>
                      <div className="flex items-center gap-1 shrink-0">
                        {app.job_url && (
                          <a
                            href={app.job_url}
                            target="_blank"
                            rel="noreferrer"
                            title="Avaa työpaikkailmoitus"
                            className="p-1.5 rounded-lg text-slate-400 hover:text-indigo-600 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
                          >
                            <ExternalLink size={14} />
                          </a>
                        )}
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(app)}
                          title="Poista hakemus"
                          className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition cursor-pointer"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* TYÖPÖYTÄ */}
            <div className="hidden lg:block w-full overflow-x-auto">
              <div className="min-w-[1060px] divide-y divide-slate-100 dark:divide-slate-800/80">
                <div className="grid grid-cols-[1.5fr_1fr_140px_190px_130px_92px] gap-4 bg-slate-50/80 dark:bg-[#0f1219] px-6 py-3.5 text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                  <div>Tehtävä & yritys</div>
                  <div>Sijainti & tyyppi</div>
                  <div>Tila</div>
                  <div>Käyttäjä</div>
                  <div>Hakupäivä</div>
                  <div className="text-right">Toiminnot</div>
                </div>

                {applications.map((app) => {
                  const meta = getStatusMeta(app.status);
                  const salary = formatSalary(app.salary_min, app.salary_max);
                  return (
                    <div
                      key={app.id}
                      onClick={() => setSelectedApp(app)}
                      className="grid grid-cols-[1.5fr_1fr_140px_190px_130px_92px] gap-4 items-center px-6 py-4 hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition cursor-pointer group"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <CompanyLogo app={app} size={36} />
                        <div className="min-w-0">
                          <p className="text-sm font-bold text-slate-900 dark:text-white truncate group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition">
                            {app.job_title || "Tehtävä puuttuu"}
                          </p>
                          <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                            {app.company || "Yritys puuttuu"}
                            {salary !== "—" ? ` · ${salary}` : ""}
                          </p>
                        </div>
                      </div>

                      <div className="min-w-0">
                        <p className="text-xs text-slate-700 dark:text-slate-300 truncate flex items-center gap-1.5">
                          <MapPin size={13} className="text-slate-400 shrink-0" />
                          <span className="truncate">{app.location || "—"}</span>
                        </p>
                        <p className="text-[11px] text-slate-400 truncate mt-0.5">
                          {app.employment_type || "Ei määritelty"}
                        </p>
                      </div>

                      <div>
                        <span
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold ${meta.badge}`}
                        >
                          <span className={`w-1.5 h-1.5 rounded-full ${meta.dot}`} />
                          {meta.label}
                        </span>
                      </div>

                      <div className="text-xs text-slate-600 dark:text-slate-300 truncate">
                        {app.profiles?.email || app.user_id}
                      </div>

                      <div className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                        {app.applied_date || <LocalDate date={app.created_at} />}
                      </div>

                      <div
                        className="flex justify-end gap-1"
                        onClick={(e) => e.stopPropagation()}
                      >
                        {app.job_url ? (
                          <a
                            href={app.job_url}
                            target="_blank"
                            rel="noreferrer"
                            title="Avaa työpaikkailmoitus"
                            className="p-2 rounded-lg text-slate-400 hover:text-indigo-600 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
                          >
                            <ExternalLink size={15} />
                          </a>
                        ) : (
                          <span className="w-8 text-center text-xs text-slate-300 dark:text-slate-600">
                            —
                          </span>
                        )}
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(app)}
                          title="Poista hakemus"
                          className="p-2 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition cursor-pointer"
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </>
        )}

        {/* SIVUTUS */}
        {totalPages > 1 && (
          <div className="px-4 sm:px-6 py-4 bg-slate-50/70 dark:bg-[#0f1219] border-t border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400 tabular-nums">
              Sivu{" "}
              <span className="font-bold text-slate-900 dark:text-white">
                {currentPage}
              </span>{" "}
              / <span className="font-bold">{totalPages}</span> · Yhteensä{" "}
              <span className="font-bold text-slate-900 dark:text-white">
                {totalApps}
              </span>{" "}
              hakemusta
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

      {/* SLIDE-OVER YKSITYISKOHTAMODAALI */}
      <AnimatePresence>
        {selectedApp && selectedMeta && (
          <div className="fixed inset-0 z-50 flex justify-end">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setSelectedApp(null)}
              className="fixed inset-0 bg-slate-950/45 backdrop-blur-[2px]"
            />

            <motion.div
              initial={{ x: "100%" }}
              animate={{ x: 0 }}
              exit={{ x: "100%" }}
              transition={{ type: "spring", stiffness: 360, damping: 36 }}
              className="relative z-10 w-full sm:max-w-lg h-full bg-white dark:bg-[#141720] sm:border-l border-slate-200 dark:border-slate-800 shadow-2xl flex flex-col"
            >
              <div className="px-5 sm:px-6 py-5 border-b border-slate-200 dark:border-slate-800 flex items-start justify-between gap-4">
                <div className="flex items-start gap-3 min-w-0">
                  <CompanyLogo app={selectedApp} size={44} />
                  <div className="space-y-1.5 min-w-0">
                    <span
                      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold ${selectedMeta.badge}`}
                    >
                      <span className={`w-1.5 h-1.5 rounded-full ${selectedMeta.dot}`} />
                      {selectedMeta.label}
                    </span>
                    <h2 className="text-lg font-bold text-slate-900 dark:text-white break-words">
                      {selectedApp.job_title || "Tehtävä puuttuu"}
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {selectedApp.company || "Yritys puuttuu"}
                      {selectedApp.employment_type
                        ? ` · ${selectedApp.employment_type}`
                        : ""}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setSelectedApp(null)}
                  aria-label="Sulje"
                  className="p-2 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 dark:hover:text-slate-200 dark:hover:bg-slate-800 transition cursor-pointer shrink-0"
                >
                  <X size={18} />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto px-5 sm:px-6 py-6 space-y-5">
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                  <div className="flex items-center justify-between gap-4 px-4 py-3">
                    <span className="text-slate-500 flex items-center gap-2">
                      <User size={13} />
                      Käyttäjä
                    </span>
                    <span className="font-semibold text-slate-900 dark:text-white truncate">
                      {selectedApp.profiles?.email || selectedApp.user_id}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-4 px-4 py-3">
                    <span className="text-slate-500 flex items-center gap-2">
                      <MapPin size={13} />
                      Sijainti
                    </span>
                    <span className="font-medium text-slate-900 dark:text-white">
                      {selectedApp.location || "—"}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-4 px-4 py-3">
                    <span className="text-slate-500 flex items-center gap-2">
                      <Wallet size={13} />
                      Palkka
                    </span>
                    <span className="font-medium text-slate-900 dark:text-white tabular-nums">
                      {formatSalary(selectedApp.salary_min, selectedApp.salary_max)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-4 px-4 py-3">
                    <span className="text-slate-500 flex items-center gap-2">
                      <Clock size={13} />
                      Hakupäivä
                    </span>
                    <span className="font-medium text-slate-900 dark:text-white tabular-nums">
                      {selectedApp.applied_date || <LocalDate date={selectedApp.created_at} />}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-4 px-4 py-3">
                    <span className="text-slate-500 flex items-center gap-2">
                      <Calendar size={13} />
                      Haku päättyy
                    </span>
                    <span className="font-medium text-slate-900 dark:text-white tabular-nums">
                      {selectedApp.valid_through || "—"}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-4 px-4 py-3">
                    <span className="text-slate-500">Hakemus-ID</span>
                    <button
                      type="button"
                      onClick={() => copyValue("id", selectedApp.id)}
                      className="inline-flex items-center gap-1.5 font-mono text-slate-700 dark:text-slate-300 hover:text-indigo-600 cursor-pointer"
                    >
                      <span className="truncate max-w-[170px]">{selectedApp.id}</span>
                      {copiedKey === "id" ? (
                        <Check size={13} className="text-emerald-500" />
                      ) : (
                        <Copy size={13} className="opacity-60" />
                      )}
                    </button>
                  </div>
                </div>

                <div className="space-y-2">
                  <p className="text-xs font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                    <FileText size={13} />
                    Työpaikkakuvaus
                  </p>
                  <div className="p-4 rounded-xl bg-slate-50 dark:bg-[#0f1219] border border-slate-200/80 dark:border-slate-800 text-sm text-slate-700 dark:text-slate-200 whitespace-pre-wrap break-words leading-relaxed">
                    {selectedApp.job_description || "Ei työpaikkakuvausta."}
                  </div>
                </div>

                {selectedApp.job_url && (
                  <a
                    href={selectedApp.job_url}
                    target="_blank"
                    rel="noreferrer"
                    className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition"
                  >
                    <ExternalLink size={14} />
                    Avaa alkuperäinen työpaikkailmoitus
                  </a>
                )}
              </div>

              <div className="px-5 sm:px-6 py-4 pb-[calc(env(safe-area-inset-bottom)+1rem)] border-t border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#0f1219] flex items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => setDeleteTarget(selectedApp)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/30 text-rose-700 dark:text-rose-300 text-xs font-semibold hover:bg-rose-100 dark:hover:bg-rose-950/60 transition cursor-pointer"
                >
                  <Trash2 size={14} />
                  Poista hakemus
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedApp(null)}
                  className="px-4 py-2 rounded-xl bg-slate-900 dark:bg-indigo-600 text-white text-xs font-semibold hover:bg-slate-800 dark:hover:bg-indigo-700 transition cursor-pointer"
                >
                  Sulje
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* POISTOVARMISTUSMODAALI */}
      {deleteTarget && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-sm"
          onClick={() => !deleting && setDeleteTarget(null)}
        >
          <div
            className="bg-white dark:bg-[#141720] rounded-2xl p-6 max-w-sm w-full border border-slate-200 dark:border-slate-800 shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-rose-50 dark:bg-rose-500/10 text-rose-600 dark:text-rose-400">
              <AlertTriangle size={24} />
            </div>
            <div className="text-center">
              <h3 className="font-bold text-slate-900 dark:text-white text-lg">
                Poista hakemus?
              </h3>
              <p className="text-sm text-slate-500 dark:text-slate-400 mt-2 leading-relaxed">
                Poistetaan pysyvästi{" "}
                <strong className="text-slate-900 dark:text-white">
                  {deleteTarget.job_title || "hakemus"}
                </strong>
                {deleteTarget.company ? ` (${deleteTarget.company})` : ""}.
                Toimintoa ei voi perua.
              </p>
            </div>
            <div className="flex gap-2 pt-2">
              <button
                type="button"
                disabled={deleting}
                onClick={() => setDeleteTarget(null)}
                className="flex-1 h-10 rounded-xl border border-slate-200 dark:border-slate-800 text-sm font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition cursor-pointer disabled:opacity-50"
              >
                Peruuta
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={confirmDelete}
                className="flex-1 h-10 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-sm font-bold shadow-sm transition cursor-pointer disabled:opacity-50"
              >
                {deleting ? "Poistetaan..." : "Poista pysyvästi"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}