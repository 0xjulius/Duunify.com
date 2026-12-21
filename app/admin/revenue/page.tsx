"use client";

import { useState } from "react";
import {
  Info,
  TrendingUp,
  TrendingDown,
  DollarSign,
  Users,
  Repeat,
  Activity,
  ShieldAlert,
  Sparkles,
} from "lucide-react";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip as RechartsTooltip,
  CartesianGrid,
  BarChart,
  Bar,
} from "recharts";

interface MetricCardData {
  id: string;
  label: string;
  abbreviation: string;
  value: string;
  change: string;
  positive: boolean;
  description: string;
  formula: string;
  icon: React.ElementType;
  accent: string;
}

const revenueMetrics: MetricCardData[] = [
  {
    id: "mrr",
    label: "Kuukausittainen toistuva liikevaihto",
    abbreviation: "MRR",
    value: "1 480 €",
    change: "+18,4 %",
    positive: true,
    description:
      "Monthly Recurring Revenue. Kuvaa ennustettavaa kuukausittaista tuloa aktiivisista tilauksista ilman kertaluonteisia maksuja.",
    formula: "Aktiiviset tilaajat × kuukausihinta",
    icon: DollarSign,
    accent:
      "text-emerald-600 bg-emerald-50 dark:bg-emerald-500/10 dark:text-emerald-400",
  },
  {
    id: "arr",
    label: "Vuotuinen toistuva liikevaihto",
    abbreviation: "ARR",
    value: "17 760 €",
    change: "+18,4 %",
    positive: true,
    description:
      "Annual Recurring Revenue. Ennustettava vuositasoinen liikevaihto nykyisillä aktiivisilla tilauksilla.",
    formula: "MRR × 12",
    icon: TrendingUp,
    accent:
      "text-indigo-600 bg-indigo-50 dark:bg-indigo-500/10 dark:text-indigo-400",
  },
  {
    id: "arpu",
    label: "Keskituotto per maksava käyttäjä",
    abbreviation: "ARPU",
    value: "19,73 €",
    change: "+4,2 %",
    positive: true,
    description:
      "Average Revenue Per User. Kertoo, kuinka paljon yksi maksava asiakas tuottaa keskimäärin kuukaudessa.",
    formula: "MRR ÷ maksavat asiakkaat (75 kpl)",
    icon: Users,
    accent: "text-sky-600 bg-sky-50 dark:bg-sky-500/10 dark:text-sky-400",
  },
  {
    id: "churn",
    label: "Asiakaspysyvyyden poistuma",
    abbreviation: "Churn",
    value: "3,8 %",
    change: "-0,6 %-yks.",
    positive: true,
    description:
      "Kuinka suuri osuus maksavista asiakkaista peruutti tilauksensa tarkastelujakson aikana. Pienempi luku on parempi.",
    formula: "(Poistuneet tilaajat ÷ alkutilaajat) × 100",
    icon: TrendingDown,
    accent:
      "text-amber-600 bg-amber-50 dark:bg-amber-500/10 dark:text-amber-400",
  },
  {
    id: "nrr",
    label: "Nettoliikevaihdon pysyvyys",
    abbreviation: "NRR",
    value: "108 %",
    change: "+3 %-yks.",
    positive: true,
    description:
      "Net Revenue Retention. Kertoo, miten olemassa olevien asiakkaiden liikevaihto kehittyy lisämyynnin ja peruutusten jälkeen. Yli 100 % tarkoittaa kasvua ilman uusia asiakkaita.",
    formula: "((Alku-MRR + lisämyynti - churn) ÷ Alku-MRR) × 100",
    icon: Repeat,
    accent:
      "text-violet-600 bg-violet-50 dark:bg-violet-500/10 dark:text-violet-400",
  },
  {
    id: "ltv",
    label: "Asiakkaan elinkaaren arvo",
    abbreviation: "LTV",
    value: "415 €",
    change: "+9,1 %",
    positive: true,
    description:
      "Customer Lifetime Value. Arvioitu kokonaistuotto, jonka yksi maksava asiakas tuo koko asiakassuhteensa aikana.",
    formula: "(ARPU × kate-%) ÷ kuukausi-Churn",
    icon: Activity,
    accent: "text-cyan-600 bg-cyan-50 dark:bg-cyan-500/10 dark:text-cyan-400",
  },
  {
    id: "cac",
    label: "Asiakkuuden hankintakustannus",
    abbreviation: "CAC",
    value: "48 €",
    change: "-6,5 %",
    positive: true,
    description:
      "Customer Acquisition Cost. Kuinka paljon markkinointiin ja hankintaan kuluu rahaa yhtä uutta maksavaa asiakasta kohden.",
    formula: "Markkinointi- ja myyntikulut ÷ uudet maksavat asiakkaat",
    icon: ShieldAlert,
    accent: "text-rose-600 bg-rose-50 dark:bg-rose-500/10 dark:text-rose-400",
  },
  {
    id: "ltvcac",
    label: "Elinkaaren ja hankinnan suhde",
    abbreviation: "LTV:CAC",
    value: "8,6x",
    change: "+1,2x",
    positive: true,
    description:
      "Vertaa asiakkaan elinkaaren arvoa hankintakustannukseen. SaaS-alalla yli 3x pidetään yleisesti terveenä tasona.",
    formula: "LTV ÷ CAC",
    icon: Sparkles,
    accent:
      "text-indigo-600 bg-indigo-50 dark:bg-indigo-500/10 dark:text-indigo-400",
  },
];

const mrrHistory = {
  "3kk": [
    { month: "Loka", mrr: 1090, churned: 45 },
    { month: "Marras", mrr: 1250, churned: 38 },
    { month: "Joulu", mrr: 1480, churned: 56 },
  ],
  "6kk": [
    { month: "Heinä", mrr: 620, churned: 30 },
    { month: "Elo", mrr: 780, churned: 28 },
    { month: "Syys", mrr: 940, churned: 40 },
    { month: "Loka", mrr: 1090, churned: 45 },
    { month: "Marras", mrr: 1250, churned: 38 },
    { month: "Joulu", mrr: 1480, churned: 56 },
  ],
  "12kk": [
    { month: "Tammi", mrr: 190, churned: 0 },
    { month: "Helmi", mrr: 260, churned: 15 },
    { month: "Maalis", mrr: 320, churned: 20 },
    { month: "Huhti", mrr: 390, churned: 18 },
    { month: "Touko", mrr: 460, churned: 25 },
    { month: "Kesä", mrr: 540, churned: 22 },
    { month: "Heinä", mrr: 620, churned: 30 },
    { month: "Elo", mrr: 780, churned: 28 },
    { month: "Syys", mrr: 940, churned: 40 },
    { month: "Loka", mrr: 1090, churned: 45 },
    { month: "Marras", mrr: 1250, churned: 38 },
    { month: "Joulu", mrr: 1480, churned: 56 },
  ],
};

const planBreakdown = [
  { plan: "Free", users: 340, revenue: 0 },
  { plan: "Pro (14,90 €)", users: 54, revenue: 805 },
  { plan: "Plus (29,90 €)", users: 21, revenue: 628 },
  { plan: "AI-krediitit", users: 19, revenue: 47 },
];

export default function AdminRevenuePage() {
  const [range, setRange] = useState<"3kk" | "6kk" | "12kk">("6kk");
  const [openInfoId, setOpenInfoId] = useState<string | null>(null);

  const latestMrr = mrrHistory[range][mrrHistory[range].length - 1]?.mrr ?? 1480;
  const totalPlanRevenue = planBreakdown.reduce((sum, item) => sum + item.revenue, 0);

  return (
    <div className="w-full max-w-[1600px] mx-auto px-5 pt-6 pb-[calc(env(safe-area-inset-bottom)+6rem)] sm:px-7 sm:pt-8 lg:px-10 lg:pb-10 space-y-8">
      {/* Yläotsikko */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-1">
        <div className="space-y-1.5">
          <div className="flex items-center gap-3 flex-wrap">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
              Talous ja SaaS-mittarit
            </h1>
            <span className="px-2.5 py-0.5 text-xs font-medium rounded-full bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300">
              Mock-data
            </span>
          </div>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Toistuva liikevaihto, asiakaspysyvyys ja yksikkötalous. Vie hiiri tai
            klikkaa kortin{" "}
            <span className="font-semibold text-slate-700 dark:text-slate-200">
              i
            </span>
            -ikonia nähdäksesi selityksen.
          </p>
        </div>

        {/* Aikavälin valitsin */}
        <div className="inline-flex rounded-xl bg-slate-100 dark:bg-slate-800/80 p-1 shrink-0 self-start sm:self-auto border border-slate-200/70 dark:border-slate-700/70">
          {(["3kk", "6kk", "12kk"] as const).map((item) => (
            <button
              key={item}
              onClick={() => setRange(item)}
              className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg transition cursor-pointer ${
                range === item
                  ? "bg-white dark:bg-[#181b26] text-slate-900 dark:text-slate-100 shadow-sm"
                  : "text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200"
              }`}
            >
              {item}
            </button>
          ))}
        </div>
      </div>

      {/* KPI-kortit: luvut keskiössä */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5">
        {revenueMetrics.map((metric) => {
          const Icon = metric.icon;
          const isOpen = openInfoId === metric.id;

          return (
            <div
              key={metric.id}
              onMouseLeave={() => setOpenInfoId(null)}
              className="relative rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#181b26] p-6 shadow-sm transition hover:shadow-md flex flex-col justify-between min-h-[164px]"
            >
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className={`p-2 rounded-xl shrink-0 ${metric.accent}`}>
                    <Icon className="h-4 w-4" />
                  </div>
                  <span className="text-xs font-bold tracking-wider uppercase text-slate-500 dark:text-slate-400 truncate">
                    {metric.abbreviation}
                  </span>
                </div>

                {/* Oikea yläkulma: info-ikoni */}
                <button
                  type="button"
                  aria-label={`Selitys lyhenteelle ${metric.abbreviation}`}
                  onClick={() => setOpenInfoId(isOpen ? null : metric.id)}
                  onMouseEnter={() => setOpenInfoId(metric.id)}
                  className="p-1.5 -mt-1 -mr-1 rounded-lg text-slate-400 hover:text-indigo-600 hover:bg-slate-100 dark:hover:text-indigo-400 dark:hover:bg-slate-800 transition cursor-pointer shrink-0"
                >
                  <Info className="h-4 w-4" />
                </button>
              </div>

              {/* Tooltip / selityskupla */}
              {isOpen && (
                <div className="absolute right-4 top-14 z-20 w-[calc(100vw-3.5rem)] max-w-xs sm:w-72 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#12141c] p-4 shadow-xl text-left">
                  <p className="text-xs font-bold text-slate-900 dark:text-slate-100">
                    {metric.abbreviation} — {metric.label}
                  </p>
                  <p className="text-xs text-slate-600 dark:text-slate-300 mt-1.5 leading-relaxed">
                    {metric.description}
                  </p>
                  <p className="mt-2.5 pt-2.5 border-t border-slate-100 dark:border-slate-800 text-[11px] font-mono text-indigo-600 dark:text-indigo-400">
                    Kaava: {metric.formula}
                  </p>
                </div>
              )}

              <div className="mt-5 space-y-2">
                <div className="flex items-baseline justify-between gap-3">
                  <p className="text-3xl font-extrabold tracking-tight tabular-nums text-slate-900 dark:text-slate-100 leading-none">
                    {metric.value}
                  </p>
                  <span
                    className={`text-xs font-semibold px-2.5 py-1 rounded-full tabular-nums shrink-0 ${
                      metric.positive
                        ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-400"
                        : "bg-rose-50 text-rose-700 dark:bg-rose-500/10 dark:text-rose-400"
                    }`}
                  >
                    {metric.change}
                  </span>
                </div>

                <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                  {metric.label}
                </p>
              </div>
            </div>
          );
        })}
      </div>

      {/* Kaaviot */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        {/* MRR-trendi */}
        <div className="xl:col-span-8 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#181b26] p-6 shadow-sm flex flex-col">
          <div className="flex items-baseline justify-between gap-4 mb-6">
            <div className="space-y-0.5">
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                MRR-kehitys ({range})
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Kuukausittainen toistuva liikevaihto euroina
              </p>
            </div>
            <p className="text-2xl font-extrabold tracking-tight tabular-nums text-slate-900 dark:text-slate-100 shrink-0">
              {latestMrr.toLocaleString("fi-FI")} €
            </p>
          </div>

          <div className="h-80 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart
                data={mrrHistory[range]}
                margin={{ top: 8, right: 16, left: 0, bottom: 0 }}
              >
                <defs>
                  <linearGradient id="mrrGradient" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#6366f1" stopOpacity={0.25} />
                    <stop offset="95%" stopColor="#6366f1" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid
                  strokeDasharray="3 3"
                  stroke="#e2e8f0"
                  opacity={0.4}
                />
                <XAxis
                  dataKey="month"
                  tick={{ fontSize: 12 }}
                  stroke="#94a3b8"
                  tickMargin={8}
                />
                <YAxis
                  tick={{ fontSize: 12 }}
                  stroke="#94a3b8"
                  tickFormatter={(v) => `${v} €`}
                  width={60}
                />
                <RechartsTooltip
                  formatter={(value) => [`${value} €`, "MRR"]}
                  contentStyle={{
                    borderRadius: "12px",
                    border: "1px solid #e2e8f0",
                    fontSize: "12px",
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="mrr"
                  stroke="#6366f1"
                  strokeWidth={2.5}
                  fillOpacity={1}
                  fill="url(#mrrGradient)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Pakettijakauma */}
        <div className="xl:col-span-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#181b26] p-6 shadow-sm flex flex-col justify-between">
          <div className="flex items-baseline justify-between gap-4 mb-5">
            <div className="space-y-0.5">
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                Liikevaihto paketeittain
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Nykyinen kuukausi (mock)
              </p>
            </div>
            <p className="text-2xl font-extrabold tracking-tight tabular-nums text-slate-900 dark:text-slate-100 shrink-0">
              {totalPlanRevenue.toLocaleString("fi-FI")} €
            </p>
          </div>

          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={planBreakdown.filter((p) => p.revenue > 0)}
                margin={{ top: 8, right: 8, left: -12, bottom: 0 }}
              >
                <CartesianGrid
                  strokeDasharray="3 3"
                  stroke="#e2e8f0"
                  opacity={0.4}
                />
                <XAxis
                  dataKey="plan"
                  tick={{ fontSize: 11 }}
                  stroke="#94a3b8"
                  tickMargin={8}
                />
                <YAxis
                  tick={{ fontSize: 11 }}
                  stroke="#94a3b8"
                  tickFormatter={(v) => `${v} €`}
                />
                <RechartsTooltip
                  formatter={(value) => [`${value} €`, "Tuotto"]}
                  contentStyle={{
                    borderRadius: "12px",
                    border: "1px solid #e2e8f0",
                    fontSize: "12px",
                  }}
                />
                <Bar dataKey="revenue" fill="#10b981" radius={[8, 8, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>

          <div className="mt-6 space-y-2.5 border-t border-slate-100 dark:border-slate-800 pt-4">
            {planBreakdown.map((item) => (
              <div
                key={item.plan}
                className="flex items-center justify-between text-xs gap-3"
              >
                <span className="text-slate-600 dark:text-slate-300 font-medium truncate">
                  {item.plan}
                </span>
                <div className="flex items-center gap-4 shrink-0 tabular-nums">
                  <span className="text-slate-400">{item.users} käyttäjää</span>
                  <span className="font-bold text-slate-900 dark:text-slate-100 w-12 text-right">
                    {item.revenue} €
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}