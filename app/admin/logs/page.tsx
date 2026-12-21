import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import Link from "next/link";
import {
  SquareActivity,
  Search,
  CheckCircle2,
  AlertCircle,
  ShieldAlert,
  Activity,
} from "lucide-react";
import AdminLogsClient, {
  type AdminLog,
} from "@/components/Admin/AdminLogsClient";

export const dynamic = "force-dynamic";

interface PageProps {
  searchParams: Promise<{
    page?: string;
    search?: string;
    status?: string;
  }>;
}

export default async function AdminLogsPage({ searchParams }: PageProps) {
  const cookieStore = await cookies();
  const resolvedParams = await searchParams;

  const currentPage = Number(resolvedParams.page) || 1;
  const searchQuery = resolvedParams.search || "";
  const statusFilter = resolvedParams.status || "all";
  const itemsPerPage = 20;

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
  if (!user) redirect("/login");

  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .single();

  if (profile?.role !== "admin") redirect("/dashboard");

  // Pika-KPI:t koko lokitaulusta rinnakkain
  const [totalRes, successRes, errorRes, criticalRes] = await Promise.all([
    supabase.from("admin_logs").select("id", { count: "exact", head: true }),
    supabase
      .from("admin_logs")
      .select("id", { count: "exact", head: true })
      .eq("status", "success"),
    supabase
      .from("admin_logs")
      .select("id", { count: "exact", head: true })
      .in("status", ["failure", "warning"]),
    supabase
      .from("admin_logs")
      .select("id", { count: "exact", head: true })
      .eq("status", "critical"),
  ]);

  let query = supabase.from("admin_logs").select(
    `
      id,
      created_at,
      action,
      details,
      ip_address,
      user_agent,
      referrer,
      status,
      category,
      user_id,
      profiles!admin_logs_user_id_fkey (
        email,
        role,
        avatar_url
      )
    `,
    { count: "exact" },
  );

  if (statusFilter !== "all") {
    query = query.eq("status", statusFilter);
  }

  if (searchQuery) {
    query = query.or(
      `action.ilike.%${searchQuery}%,details.ilike.%${searchQuery}%`,
    );
  }

  const from = (currentPage - 1) * itemsPerPage;
  const to = from + itemsPerPage - 1;

  const {
    data: logs,
    error,
    count,
  } = (await query
    .order("created_at", { ascending: false })
    .range(from, to)) as unknown as {
    data: AdminLog[] | null;
    error: unknown;
    count: number | null;
  };

  if (error) console.error("Virhe lokien haussa:", error);

  const totalLogs = count || 0;
  const totalPages = Math.ceil(totalLogs / itemsPerPage);

  const kpis = [
    {
      label: "Tapahtumat yhteensä",
      value: totalRes.count ?? 0,
      icon: Activity,
      accent:
        "text-indigo-600 bg-indigo-50 dark:bg-indigo-500/10 dark:text-indigo-400",
    },
    {
      label: "Onnistuneet",
      value: successRes.count ?? 0,
      icon: CheckCircle2,
      accent:
        "text-emerald-600 bg-emerald-50 dark:bg-emerald-500/10 dark:text-emerald-400",
    },
    {
      label: "Virheet & varoitukset",
      value: errorRes.count ?? 0,
      icon: AlertCircle,
      accent:
        "text-amber-600 bg-amber-50 dark:bg-amber-500/10 dark:text-amber-400",
    },
    {
      label: "Kriittiset",
      value: criticalRes.count ?? 0,
      icon: ShieldAlert,
      accent: "text-rose-600 bg-rose-50 dark:bg-rose-500/10 dark:text-rose-400",
    },
  ];

  return (
    <div className="w-full max-w-[1600px] mx-auto px-5 pt-6 pb-24 sm:px-7 sm:pt-8 lg:px-10 lg:pb-10 space-y-7 text-slate-900 dark:text-slate-100">
      {/* Otsikkoalue */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="p-2.5 bg-indigo-600 text-white rounded-2xl shadow-lg shadow-indigo-600/20">
            <SquareActivity size={22} />
          </div>
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
              Tapahtumaloki
            </h1>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
              Klikkaa mitä tahansa riviä nähdäksesi tapahtuman tarkat tiedot ja
              JSON-raakadatan.
            </p>
          </div>
        </div>
      </div>

      {/* KPI-rivi */}
      <div className="grid grid-cols-2 xl:grid-cols-4 gap-4 sm:gap-5">
        {kpis.map((kpi) => {
          const Icon = kpi.icon;
          return (
            <div
              key={kpi.label}
              className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#141720] p-5 shadow-sm flex items-center justify-between gap-3"
            >
              <div className="space-y-1 min-w-0">
                <p className="text-xs font-medium text-slate-500 dark:text-slate-400 truncate">
                  {kpi.label}
                </p>
                <p className="text-2xl sm:text-3xl font-extrabold tracking-tight tabular-nums text-slate-900 dark:text-white">
                  {kpi.value.toLocaleString("fi-FI")}
                </p>
              </div>
              <div className={`p-2.5 rounded-xl shrink-0 ${kpi.accent}`}>
                <Icon className="h-5 w-5" />
              </div>
            </div>
          );
        })}
      </div>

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
              placeholder="Hae toimintoa tai kuvausta..."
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

        <div className="flex flex-wrap items-center gap-1.5">
          {[
            { id: "all", label: "Kaikki" },
            { id: "success", label: "Onnistunut" },
            { id: "failure", label: "Virhe" },
            { id: "warning", label: "Varoitus" },
            { id: "critical", label: "Kriittinen" },
            { id: "info", label: "Info" },
          ].map((btn) => {
            const isActive = statusFilter === btn.id;
            const params = new URLSearchParams();
            if (searchQuery) params.set("search", searchQuery);
            if (btn.id !== "all") params.set("status", btn.id);

            return (
              <Link
                key={btn.id}
                href={`?${params.toString()}`}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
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

      {/* Interaktiivinen taulukko + Slide-over modaali */}
      <AdminLogsClient
        logs={logs || []}
        currentPage={currentPage}
        totalPages={totalPages}
        totalLogs={totalLogs}
        searchQuery={searchQuery}
        statusFilter={statusFilter}
      />
    </div>
  );
}