import Link from "next/link";
import { createClient } from "@/lib/supabase-server";
import LocalDate from "@/components/local-date";
import {
  Users,
  Briefcase,
  TrendingUp,
  Clock,
  ShieldAlert,
  SquareActivity,
  DollarSign,
  ArrowUpRight,
  CheckCircle2,
  AlertCircle,
  AlertTriangle,
  Info,
  UserPlus,
} from "lucide-react";

export const dynamic = "force-dynamic";

type RecentLog = {
  id: string;
  created_at: string;
  action: string;
  details: string;
  status: "success" | "failure" | "warning" | "critical" | "info";
  category: string | null;
  profiles: {
    email: string;
    role: string;
  } | null;
};

type RecentUser = {
  id: string;
  email: string;
  role: string;
  created_at: string;
};

const STATUS_META: Record<
  string,
  { label: string; badge: string; dot: string; icon: React.ElementType }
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
      "bg-red-100 text-red-800 ring-1 ring-red-600/30 dark:bg-red-500/20 dark:text-red-300 dark:ring-red-500/40",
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

const APPLICATION_STATUS_STYLE: Record<
  string,
  { label: string; bar: string }
> = {
  rejected: { label: "Hylätty", bar: "bg-rose-500" },
  hylätty: { label: "Hylätty", bar: "bg-rose-500" },
  saved: { label: "Tallennettu", bar: "bg-indigo-500" },
  tallennettu: { label: "Tallennettu", bar: "bg-indigo-500" },
  applied: { label: "Haettu", bar: "bg-emerald-500" },
  haettu: { label: "Haettu", bar: "bg-emerald-500" },
  archived: { label: "Arkistoitu", bar: "bg-slate-400" },
  arkistoitu: { label: "Arkistoitu", bar: "bg-slate-400" },
};

export default async function AdminDashboardPage() {
  const supabase = await createClient();
  const sevenDaysAgo = new Date(Date.now() - 7 * 86400000).toISOString();

  const [
    { count: userCount },
    { count: newUsersCount },
    { count: appCount },
    { count: weekCount },
    { count: alertLogCount },
    { data: statusRows },
    { data: recentLogs },
    { data: recentUsers },
  ] = await Promise.all([
    supabase.from("profiles").select("*", { count: "exact", head: true }),
    supabase
      .from("profiles")
      .select("*", { count: "exact", head: true })
      .gte("created_at", sevenDaysAgo),
    supabase.from("applications").select("*", { count: "exact", head: true }),
    supabase
      .from("applications")
      .select("*", { count: "exact", head: true })
      .gte("created_at", sevenDaysAgo),
    supabase
      .from("admin_logs")
      .select("*", { count: "exact", head: true })
      .in("status", ["failure", "warning", "critical"]),
    supabase.from("applications").select("status"),
    supabase
      .from("admin_logs")
      .select(
        `
        id,
        created_at,
        action,
        details,
        status,
        category,
        profiles!admin_logs_user_id_fkey (
          email,
          role
        )
      `,
      )
      .order("created_at", { ascending: false })
      .limit(5),
    supabase
      .from("profiles")
      .select("id, email, role, created_at")
      .order("created_at", { ascending: false })
      .limit(5),
  ]);

  const statusCounts: Record<string, number> = {};
  (statusRows || []).forEach((r) => {
    const key = (r.status || "unknown").toLowerCase();
    statusCounts[key] = (statusCounts[key] || 0) + 1;
  });

  const sortedStatuses = Object.entries(statusCounts).sort((a, b) => b[1] - a[1]);

  const totalApps = appCount ?? 0;
  const activeApps = sortedStatuses
    .filter(([key]) => !["rejected", "hylätty", "archived", "arkistoitu"].includes(key))
    .reduce((sum, [, count]) => sum + count, 0);

  const stats = [
    {
      label: "Käyttäjät",
      value: userCount ?? 0,
      meta: `+${newUsersCount ?? 0} uutta / 7 pv`,
      href: "/admin/users",
      icon: Users,
      accent:
        "text-blue-600 bg-blue-50 dark:bg-blue-500/10 dark:text-blue-400",
    },
    {
      label: "Hakemukset yhteensä",
      value: totalApps,
      meta: `${activeApps} aktiivista`,
      href: "/admin/applications",
      icon: Briefcase,
      accent:
        "text-amber-600 bg-amber-50 dark:bg-amber-500/10 dark:text-amber-400",
    },
    {
      label: "Uusia 7 päivässä",
      value: weekCount ?? 0,
      meta: "Hakemuskasvu",
      href: "/admin/applications",
      icon: TrendingUp,
      accent:
        "text-violet-600 bg-violet-50 dark:bg-violet-500/10 dark:text-violet-400",
    },
    {
      label: "Huomiota vaativat lokit",
      value: alertLogCount ?? 0,
      meta: "Virheet, varoitukset & kriittiset",
      href: "/admin/logs?status=failure",
      icon: ShieldAlert,
      accent:
        "text-rose-600 bg-rose-50 dark:bg-rose-500/10 dark:text-rose-400",
    },
  ];

  const logsList = (recentLogs || []) as unknown as RecentLog[];
  const usersList = (recentUsers || []) as RecentUser[];

  return (
    <main className="w-full max-w-[1600px] mx-auto px-5 pt-6 pb-[calc(env(safe-area-inset-bottom)+6rem)] sm:px-7 sm:pt-8 lg:px-10 lg:pb-10 space-y-7 text-slate-900 dark:text-slate-100">
      {/* Yläotsikko & pikalinkit */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Yleiskatsaus
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Alustan tilannehuone: kasvu, hakemusten jakauma ja viimeisimmät
            ylläpitotapahtumat.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <Link
            href="/admin/revenue"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#141720] text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition"
          >
            <DollarSign size={14} className="text-emerald-500" />
            Talous (mock)
          </Link>
          <Link
            href="/admin/logs"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-900 dark:bg-indigo-600 text-xs font-semibold text-white hover:bg-indigo-600 dark:hover:bg-indigo-700 transition"
          >
            <SquareActivity size={14} />
            Avaa loki
          </Link>
        </div>
      </div>

      {/* KPI-kortit */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5">
        {stats.map((s) => {
          const Icon = s.icon;
          return (
            <Link
              key={s.label}
              href={s.href}
              className="group rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#141720] p-6 shadow-sm transition hover:shadow-md hover:border-indigo-500/30 flex flex-col justify-between min-h-[152px]"
            >
              <div className="flex items-center justify-between gap-3">
                <p className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  {s.label}
                </p>
                <div className={`p-2 rounded-xl shrink-0 ${s.accent}`}>
                  <Icon size={17} />
                </div>
              </div>

              <div className="mt-5 space-y-1.5">
                <div className="flex items-baseline justify-between gap-2">
                  <p className="text-3xl font-extrabold tracking-tight tabular-nums text-slate-900 dark:text-white leading-none">
                    {s.value.toLocaleString("fi-FI")}
                  </p>
                  <ArrowUpRight
                    size={16}
                    className="text-slate-300 dark:text-slate-600 group-hover:text-indigo-500 transition shrink-0"
                  />
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {s.meta}
                </p>
              </div>
            </Link>
          );
        })}
      </div>

      {/* Keskirivi: Hakemusten tilajakauma + Viimeisimmät tapahtumat */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        {/* Hakemukset tilan mukaan */}
        <section className="xl:col-span-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#141720] p-6 shadow-sm flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-3 mb-5">
              <h2 className="font-bold text-slate-900 dark:text-white flex items-center gap-2 text-base">
                <Clock size={18} className="text-slate-400 dark:text-slate-500" />
                Hakemukset tilan mukaan
              </h2>
              <Link
                href="/admin/applications"
                className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline"
              >
                Kaikki
              </Link>
            </div>

            {sortedStatuses.length === 0 ? (
              <p className="text-sm text-slate-400 py-8 text-center">
                Ei hakemuksia vielä.
              </p>
            ) : (
              <div className="space-y-4">
                {sortedStatuses.map(([status, count]) => {
                  const pct = totalApps ? Math.round((count / totalApps) * 100) : 0;
                  const style = APPLICATION_STATUS_STYLE[status] || {
                    label: status,
                    bar: "bg-blue-500 dark:bg-[#3B82F6]",
                  };

                  return (
                    <div key={status} className="space-y-1.5">
                      <div className="flex justify-between text-sm gap-2">
                        <span className="text-slate-700 dark:text-slate-300 font-semibold capitalize">
                          {style.label}
                        </span>
                        <span className="text-slate-500 dark:text-slate-400 font-medium tabular-nums">
                          {count} ({pct}%)
                        </span>
                      </div>
                      <div className="h-2 bg-slate-100 dark:bg-[#0f1219] rounded-full overflow-hidden">
                        <div
                          className={`h-full ${style.bar} rounded-full transition-all duration-500`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="mt-6 pt-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>Aktiivinen osuus</span>
            <span className="font-bold text-slate-900 dark:text-white tabular-nums">
              {totalApps ? Math.round((activeApps / totalApps) * 100) : 0}% (
              {activeApps} / {totalApps})
            </span>
          </div>
        </section>

        {/* Viimeisimmät tapahtumalokit */}
        <section className="xl:col-span-7 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#141720] p-6 shadow-sm flex flex-col">
          <div className="flex items-center justify-between gap-3 mb-5">
            <h2 className="font-bold text-slate-900 dark:text-white flex items-center gap-2 text-base">
              <SquareActivity
                size={18}
                className="text-indigo-500 dark:text-indigo-400"
              />
              Viimeisimmät tapahtumat
            </h2>
            <Link
              href="/admin/logs"
              className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline"
            >
              Avaa lokinäkymä
            </Link>
          </div>

          {logsList.length === 0 ? (
            <div className="flex-1 flex items-center justify-center py-10 text-sm text-slate-400">
              Ei kirjattuja tapahtumia.
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {logsList.map((log) => {
                const meta = STATUS_META[log.status || "info"] || STATUS_META.info;
                return (
                  <Link
                    key={log.id}
                    href="/admin/logs"
                    className="py-3.5 flex items-start justify-between gap-4 hover:bg-slate-50/70 dark:hover:bg-slate-800/30 -mx-2 px-2 rounded-xl transition"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span
                          className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[11px] font-semibold ${meta.badge}`}
                        >
                          <span
                            className={`w-1.5 h-1.5 rounded-full ${meta.dot}`}
                          />
                          {log.action}
                        </span>
                        <span className="text-xs text-slate-500 dark:text-slate-400 truncate">
                          {log.profiles?.email || "Järjestelmä"}
                        </span>
                      </div>
                      <p className="text-xs text-slate-600 dark:text-slate-300 truncate">
                        {log.details}
                      </p>
                    </div>
                    <span className="text-[11px] text-slate-400 tabular-nums shrink-0">
                      <LocalDate date={log.created_at} />
                    </span>
                  </Link>
                );
              })}
            </div>
          )}
        </section>
      </div>

      {/* Alarivi: Uusimmat käyttäjät */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#141720] p-6 shadow-sm">
        <div className="flex items-center justify-between gap-3 mb-4">
          <h2 className="font-bold text-slate-900 dark:text-white flex items-center gap-2 text-base">
            <UserPlus size={18} className="text-slate-400 dark:text-slate-500" />
            Uusimmat käyttäjät
          </h2>
          <Link
            href="/admin/users"
            className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline"
          >
            Hallinnoi käyttäjiä
          </Link>
        </div>

        {usersList.length === 0 ? (
          <p className="text-sm text-slate-400 py-4">Ei käyttäjiä.</p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-5 gap-3">
            {usersList.map((u) => (
              <Link
                key={u.id}
                href="/admin/users"
                className="rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/60 dark:bg-[#0f1219] p-3.5 hover:border-indigo-500/40 transition min-w-0"
              >
                <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
                  {u.email}
                </p>
                <div className="mt-2 flex items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                  <span className="uppercase font-semibold tracking-wider text-indigo-600 dark:text-indigo-400">
                    {u.role || "user"}
                  </span>
                  <span className="tabular-nums">
                    <LocalDate date={u.created_at} />
                  </span>
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>
    </main>
  );
}