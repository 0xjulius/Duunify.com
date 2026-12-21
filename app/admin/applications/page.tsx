import { createServerClient } from "@supabase/ssr";
import { createClient as createAdminClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import {
  Briefcase,
  TrendingUp,
  CheckCircle2,
  Archive,
} from "lucide-react";
import AdminApplicationsClient, {
  type AdminApplication,
} from "@/components/Admin/AdminApplicationsClient";

export const dynamic = "force-dynamic";

interface PageProps {
  searchParams: Promise<{
    page?: string;
    search?: string;
    status?: string;
  }>;
}

const CLOSED_STATUSES = new Set([
  "hylätty",
  "rejected",
  "arkistoitu",
  "archived",
]);

type RawApplicationRow = Omit<AdminApplication, "profiles">;

export default async function AdminApplicationsPage({ searchParams }: PageProps) {
  const cookieStore = await cookies();
  const resolvedParams = await searchParams;

  const currentPage = Math.max(1, Number(resolvedParams.page) || 1);
  const searchQuery = resolvedParams.search?.trim() || "";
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

  const supabaseAdmin = createAdminClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
  );

  const sevenDaysAgo = new Date(Date.now() - 7 * 86400000).toISOString();

  const [totalRes, weekRes, statusRowsRes] = await Promise.all([
    supabaseAdmin
      .from("applications")
      .select("id", { count: "exact", head: true }),
    supabaseAdmin
      .from("applications")
      .select("id", { count: "exact", head: true })
      .gte("created_at", sevenDaysAgo),
    supabaseAdmin.from("applications").select("status"),
  ]);

  const statusRows = statusRowsRes.data || [];
  const closedCount = statusRows.filter((r) =>
    CLOSED_STATUSES.has((r.status || "").toLowerCase()),
  ).length;
  const activeCount = Math.max(0, statusRows.length - closedCount);

  let query = supabaseAdmin.from("applications").select(
    `
      id,
      created_at,
      company,
      company_logo,
      job_title,
      job_url,
      location,
      applied_date,
      valid_through,
      status,
      employment_type,
      salary_min,
      salary_max,
      job_description,
      user_id
    `,
    { count: "exact" },
  );

  if (statusFilter !== "all") {
    query = query.eq("status", statusFilter);
  }

  if (searchQuery) {
    query = query.or(
      `company.ilike.%${searchQuery}%,job_title.ilike.%${searchQuery}%,location.ilike.%${searchQuery}%`,
    );
  }

  const from = (currentPage - 1) * itemsPerPage;
  const to = from + itemsPerPage - 1;

  const {
    data: rawApplications,
    error,
    count,
  } = (await query
    .order("created_at", { ascending: false })
    .range(from, to)) as unknown as {
    data: RawApplicationRow[] | null;
    error: unknown;
    count: number | null;
  };

  if (error) console.error("Virhe hakemusten haussa:", error);

  const userIds = Array.from(
    new Set((rawApplications || []).map((a) => a.user_id).filter(Boolean)),
  );

  const profileMap = new Map<
    string,
    {
      email: string;
      full_name?: string | null;
      avatar_url?: string | null;
    }
  >();

  if (userIds.length > 0) {
    const { data: profilesData, error: profilesError } = await supabaseAdmin
      .from("profiles")
      .select("id, email, full_name, avatar_url")
      .in("id", userIds);

    if (profilesError) {
      console.error("Virhe profiilien haussa:", profilesError);
    } else {
      (profilesData || []).forEach((p) => {
        profileMap.set(p.id, {
          email: p.email,
          full_name: p.full_name,
          avatar_url: p.avatar_url,
        });
      });
    }
  }

  const applications: AdminApplication[] = (rawApplications || []).map((app) => ({
    ...app,
    profiles: profileMap.get(app.user_id) || null,
  }));

  const totalApps = count || 0;
  const totalPages = Math.max(1, Math.ceil(totalApps / itemsPerPage));

  const kpis = [
    {
      label: "Hakemukset yhteensä",
      value: totalRes.count ?? 0,
      icon: Briefcase,
      accent:
        "text-indigo-600 bg-indigo-50 dark:bg-indigo-500/10 dark:text-indigo-400",
    },
    {
      label: "Uusia 7 päivässä",
      value: weekRes.count ?? 0,
      icon: TrendingUp,
      accent:
        "text-violet-600 bg-violet-50 dark:bg-violet-500/10 dark:text-violet-400",
    },
    {
      label: "Aktiiviset",
      value: activeCount,
      icon: CheckCircle2,
      accent:
        "text-emerald-600 bg-emerald-50 dark:bg-emerald-500/10 dark:text-emerald-400",
    },
    {
      label: "Hylätyt / arkistoidut",
      value: closedCount,
      icon: Archive,
      accent:
        "text-slate-600 bg-slate-100 dark:bg-slate-800 dark:text-slate-300",
    },
  ];

  return (
    <main className="w-full max-w-[1600px] mx-auto px-5 pt-6 pb-[calc(env(safe-area-inset-bottom)+6rem)] sm:px-7 sm:pt-8 lg:px-10 lg:pb-10 space-y-7 text-slate-900 dark:text-slate-100">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="p-2.5 bg-indigo-600 text-white rounded-2xl shadow-lg shadow-indigo-600/20">
            <Briefcase size={22} />
          </div>
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
              Hakemukset
            </h1>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
              Valvo käyttäjien työnhakemuksia, tiloja, palkkatietoja ja ilmoituslinkkejä.
            </p>
          </div>
        </div>
      </div>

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

      <AdminApplicationsClient
        applications={applications}
        currentPage={currentPage}
        totalPages={totalPages}
        totalApps={totalApps}
        searchQuery={searchQuery}
        statusFilter={statusFilter}
      />
    </main>
  );
}