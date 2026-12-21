import { createClient } from "@/lib/supabase-server";
import { createClient as createAdminClient } from "@supabase/supabase-js";
import UsersTable from "@/components/Admin/UsersTable";
import { Users, CheckCircle2, Ban, Coins } from "lucide-react";

export const dynamic = "force-dynamic";

export default async function AdminUsersPage() {
  const supabase = await createClient();

  const supabaseAdmin = createAdminClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
  );

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const [profilesResult, authUsersResult, adminProfileResult, appsResult] =
    await Promise.all([
      supabase
        .from("profiles")
        .select(
          "id, email, full_name, avatar_url, role, created_at, is_banned, banned_until, ai_credits",
        )
        .order("created_at", { ascending: false }),
      supabaseAdmin.auth.admin.listUsers(),
      user
        ? supabase
            .from("profiles")
            .select("notify_new_users")
            .eq("id", user.id)
            .single()
        : null,
      supabase.from("applications").select("user_id"),
    ]);

  const profiles = profilesResult.data || [];
  const authUsers = authUsersResult.data.users || [];
  const currentAdminNotify =
    adminProfileResult?.data?.notify_new_users ?? false;

  const confirmationMap = new Map(
    authUsers.map((u) => [u.id, !!u.email_confirmed_at]),
  );

  const appCounts: Record<string, number> = {};
  (appsResult.data || []).forEach((a) => {
    appCounts[a.user_id] = (appCounts[a.user_id] || 0) + 1;
  });

  const users = profiles.map((p) => ({
    ...p,
    applicationCount: appCounts[p.id] || 0,
    is_confirmed: confirmationMap.get(p.id) ?? false,
    ai_credits: p.ai_credits ?? 0,
  }));

  const confirmedCount = users.filter((u) => u.is_confirmed && !u.is_banned).length;
  const bannedCount = users.filter((u) => u.is_banned).length;
  const totalCredits = users.reduce((sum, u) => sum + (u.ai_credits || 0), 0);

  const kpis = [
    {
      label: "Käyttäjät yhteensä",
      value: users.length,
      icon: Users,
      accent:
        "text-indigo-600 bg-indigo-50 dark:bg-indigo-500/10 dark:text-indigo-400",
    },
    {
      label: "Vahvistetut",
      value: confirmedCount,
      icon: CheckCircle2,
      accent:
        "text-emerald-600 bg-emerald-50 dark:bg-emerald-500/10 dark:text-emerald-400",
    },
    {
      label: "Estetyt tilit",
      value: bannedCount,
      icon: Ban,
      accent:
        "text-rose-600 bg-rose-50 dark:bg-rose-500/10 dark:text-rose-400",
    },
    {
      label: "AI-krediitit yhteensä",
      value: totalCredits,
      icon: Coins,
      accent:
        "text-amber-600 bg-amber-50 dark:bg-amber-500/10 dark:text-amber-400",
    },
  ];

  return (
    <main className="w-full max-w-[1600px] mx-auto px-5 pt-6 pb-[calc(env(safe-area-inset-bottom)+6rem)] sm:px-7 sm:pt-8 lg:px-10 lg:pb-10 space-y-7 text-slate-900 dark:text-slate-100">
      {/* Otsikkoalue */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="p-2.5 bg-indigo-600 text-white rounded-2xl shadow-lg shadow-indigo-600/20">
            <Users size={22} />
          </div>
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
              Käyttäjähallinta
            </h1>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
              Hallitse käyttäjätilejä, rooleja, AI-krediittejä, estoja ja
              ilmoitusasetuksia.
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

      {/* Käyttäjätaulukko */}
      <UsersTable
        users={users}
        currentAdminId={user?.id || ""}
        initialNotifySettings={currentAdminNotify}
      />
    </main>
  );
}