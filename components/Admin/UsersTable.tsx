"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import UserDetailsModal from "@/components/Admin/UserDetailsModal";
import { toast } from "sonner";
import {
  Search,
  Trash2,
  ShieldCheck,
  Shield,
  Bell,
  BellOff,
  Mail,
  MailCheck,
  Ban,
  UserCheck,
  Coins,
  Plus,
  Minus,
  Eye,
  AlertTriangle,
  X,
} from "lucide-react";

interface UserRow {
  id: string;
  email: string;
  full_name: string | null;
  avatar_url: string | null;
  role: string;
  created_at: string;
  applicationCount: number;
  is_confirmed?: boolean;
  is_banned?: boolean;
  banned_until?: string | null;
  ai_credits: number;
}

type StatusFilter = "all" | "confirmed" | "pending" | "banned" | "admin";

function getCreditBadgeStyles(credits: number) {
  if (credits === 0) {
    return "bg-rose-50 dark:bg-rose-500/10 border-rose-200 dark:border-rose-500/20 text-rose-700 dark:text-rose-300";
  }
  if (credits < 5) {
    return "bg-amber-50 dark:bg-amber-500/10 border-amber-200 dark:border-amber-500/20 text-amber-700 dark:text-amber-300";
  }
  if (credits < 10) {
    return "bg-indigo-50 dark:bg-indigo-500/10 border-indigo-200 dark:border-indigo-500/20 text-indigo-700 dark:text-indigo-300";
  }
  return "bg-emerald-50 dark:bg-emerald-500/10 border-emerald-200 dark:border-emerald-500/20 text-emerald-700 dark:text-emerald-300";
}

export default function UsersTable({
  users: initial,
  currentAdminId,
  initialNotifySettings,
}: {
  users: UserRow[];
  currentAdminId: string;
  initialNotifySettings: boolean;
}) {
  const [users, setUsers] = useState(initial);
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");

  const [deleteTarget, setDeleteTarget] = useState<UserRow | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [confirmingId, setConfirmingId] = useState<string | null>(null);

  const [banTarget, setBanTarget] = useState<UserRow | null>(null);
  const [banDuration, setBanDuration] = useState<string>("24h");
  const [banning, setBanning] = useState(false);

  const [unbanTarget, setUnbanTarget] = useState<UserRow | null>(null);
  const [unbanning, setUnbanning] = useState(false);

  const [roleTarget, setRoleTarget] = useState<UserRow | null>(null);
  const [updatingRole, setUpdatingRole] = useState(false);

  const [creditTarget, setCreditTarget] = useState<UserRow | null>(null);
  const [creditAmount, setCreditAmount] = useState<number>(0);
  const [updatingCredits, setUpdatingCredits] = useState(false);

  const [selectedUserForDetails, setSelectedUserForDetails] =
    useState<UserRow | null>(null);

  const [notifyNewUsers, setNotifyNewUsers] = useState(initialNotifySettings);
  const [updatingNotify, setUpdatingNotify] = useState(false);

  const hasOpenModal = Boolean(
    creditTarget || roleTarget || banTarget || unbanTarget || deleteTarget,
  );

  useEffect(() => {
    if (!hasOpenModal) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setCreditTarget(null);
        setRoleTarget(null);
        setBanTarget(null);
        setUnbanTarget(null);
        setDeleteTarget(null);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [hasOpenModal]);

  const filtered = users.filter((u) => {
    const matchesQuery = (u.email + (u.full_name || ""))
      .toLowerCase()
      .includes(query.toLowerCase());
    if (!matchesQuery) return false;

    if (statusFilter === "banned") return !!u.is_banned;
    if (statusFilter === "admin") return u.role === "admin";
    if (statusFilter === "confirmed") return !u.is_banned && !!u.is_confirmed;
    if (statusFilter === "pending") return !u.is_banned && !u.is_confirmed;
    return true;
  });

  async function handleBanSubmit() {
    if (!banTarget) return;
    if (banTarget.id === currentAdminId) {
      toast.error("Et voi estää itseäsi.");
      return;
    }

    setBanning(true);
    const res = await fetch(`/api/admin/users/${banTarget.id}/ban`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ban: true, duration: banDuration }),
    });
    setBanning(false);

    if (!res.ok) {
      toast.error("Käyttäjän estäminen epäonnistui.");
      return;
    }

    let newBannedUntil: string | null = null;
    const hours = parseInt(banDuration, 10);
    if (!Number.isNaN(hours)) {
      const d = new Date();
      d.setHours(d.getHours() + hours);
      newBannedUntil = d.toISOString();
    }

    setUsers((prev) =>
      prev.map((u) =>
        u.id === banTarget.id
          ? { ...u, is_banned: true, banned_until: newBannedUntil }
          : u,
      ),
    );
    toast.success(`Käyttäjä ${banTarget.email} estetty.`);
    setBanTarget(null);
  }

  async function handleUnbanSubmit() {
    if (!unbanTarget) return;
    setUnbanning(true);
    const res = await fetch(`/api/admin/users/${unbanTarget.id}/ban`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ban: false, duration: "none" }),
    });
    setUnbanning(false);

    if (!res.ok) {
      toast.error("Eston poistaminen epäonnistui.");
      return;
    }

    setUsers((prev) =>
      prev.map((u) =>
        u.id === unbanTarget.id
          ? { ...u, is_banned: false, banned_until: null }
          : u,
      ),
    );
    toast.success(`Käyttäjän ${unbanTarget.email} esto poistettu.`);
    setUnbanTarget(null);
  }

  async function handleUpdateCredits() {
    if (!creditTarget) return;
    setUpdatingCredits(true);

    const { error } = await supabase
      .from("profiles")
      .update({ ai_credits: creditAmount })
      .eq("id", creditTarget.id);

    setUpdatingCredits(false);

    if (error) {
      toast.error("Krediittien päivitys epäonnistui.");
      return;
    }

    setUsers((prev) =>
      prev.map((u) =>
        u.id === creditTarget.id ? { ...u, ai_credits: creditAmount } : u,
      ),
    );
    toast.success("Krediitit päivitetty.");
    setCreditTarget(null);
  }

  async function handleManuallyConfirm(user: UserRow) {
    if (user.is_confirmed) return;
    setConfirmingId(user.id);

    const res = await fetch(`/api/admin/users/${user.id}/confirm`, {
      method: "POST",
    });
    setConfirmingId(null);

    if (!res.ok) {
      toast.error("Vahvistus epäonnistui.");
      return;
    }

    setUsers((prev) =>
      prev.map((u) => (u.id === user.id ? { ...u, is_confirmed: true } : u)),
    );
    toast.success("Käyttäjä vahvistettu onnistuneesti.");
  }

  async function handleNotificationToggle(checked: boolean) {
    if (!currentAdminId) return;
    setUpdatingNotify(true);

    const { error } = await supabase
      .from("profiles")
      .update({ notify_new_users: checked })
      .eq("id", currentAdminId);

    setUpdatingNotify(false);

    if (error) {
      toast.error("Asetuksen tallennus epäonnistui.");
      return;
    }

    setNotifyNewUsers(checked);
    toast.success(
      checked
        ? "Sähköposti-ilmoitukset päällä."
        : "Ilmoitukset poistettu käytöstä.",
    );
  }

  async function confirmRoleToggle() {
    if (!roleTarget) return;
    if (roleTarget.id === currentAdminId) {
      toast.error("Et voi muokata omaa rooliasi.");
      return;
    }

    setUpdatingRole(true);
    const newRole = roleTarget.role === "admin" ? "user" : "admin";

    const { error } = await supabase
      .from("profiles")
      .update({ role: newRole })
      .eq("id", roleTarget.id);

    setUpdatingRole(false);

    if (error) {
      toast.error("Roolin muutos epäonnistui.");
      return;
    }

    setUsers((prev) =>
      prev.map((u) => (u.id === roleTarget.id ? { ...u, role: newRole } : u)),
    );
    toast.success("Rooli päivitetty.");
    setRoleTarget(null);
  }

  async function confirmDelete() {
    if (!deleteTarget) return;
    setDeleting(true);

    const res = await fetch(`/api/admin/users/${deleteTarget.id}`, {
      method: "DELETE",
    });
    setDeleting(false);

    if (!res.ok) {
      toast.error("Käyttäjän poisto epäonnistui.");
      return;
    }

    setUsers((prev) => prev.filter((u) => u.id !== deleteTarget.id));
    toast.success("Käyttäjä poistettu.");
    setDeleteTarget(null);
  }

  const renderStatusBadge = (u: UserRow) => {
    if (u.is_banned) {
      return (
        <span className="inline-flex items-center gap-1 text-[11px] bg-rose-50 dark:bg-rose-500/10 text-rose-700 dark:text-rose-400 ring-1 ring-rose-600/20 px-2 py-0.5 rounded-full font-semibold">
          <span className="w-1.5 h-1.5 rounded-full bg-rose-500" />
          Estetty
        </span>
      );
    }
    if (u.is_confirmed) {
      return (
        <span className="inline-flex items-center gap-1 text-[11px] bg-emerald-50 dark:bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 ring-1 ring-emerald-600/20 px-2 py-0.5 rounded-full font-semibold">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
          Vahvistettu
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 text-[11px] bg-amber-50 dark:bg-amber-500/10 text-amber-800 dark:text-amber-300 ring-1 ring-amber-600/20 px-2 py-0.5 rounded-full font-semibold">
        <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
        Odottaa
      </span>
    );
  };

  const renderActions = (u: UserRow) => (
    <div className="flex items-center justify-end gap-1">
      <button
        type="button"
        onClick={() => setSelectedUserForDetails(u)}
        title="Näytä historia ja tiedot"
        className="p-2 rounded-lg text-slate-400 hover:text-indigo-600 hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
      >
        <Eye size={16} />
      </button>
      <button
        type="button"
        onClick={() => {
          setCreditTarget(u);
          setCreditAmount(u.ai_credits);
        }}
        title="Muokkaa krediittejä"
        className="p-2 rounded-lg text-slate-400 hover:text-indigo-600 hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
      >
        <Coins size={16} />
      </button>
      <button
        type="button"
        onClick={() => handleManuallyConfirm(u)}
        disabled={u.is_confirmed || confirmingId === u.id}
        title={u.is_confirmed ? "Sähköposti vahvistettu" : "Vahvista sähköposti"}
        className={`p-2 rounded-lg transition ${
          u.is_confirmed
            ? "text-emerald-500 cursor-not-allowed opacity-70"
            : "text-slate-400 hover:text-indigo-600 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
        }`}
      >
        {u.is_confirmed ? <MailCheck size={16} /> : <Mail size={16} />}
      </button>
      <button
        type="button"
        onClick={() => {
          if (u.is_banned) {
            setUnbanTarget(u);
          } else {
            setBanTarget(u);
            setBanDuration("24h");
          }
        }}
        disabled={u.id === currentAdminId}
        title={u.is_banned ? "Poista esto" : "Estä käyttäjä"}
        className={`p-2 rounded-lg transition ${
          u.id === currentAdminId
            ? "opacity-30 cursor-not-allowed"
            : u.is_banned
              ? "text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/30 cursor-pointer"
              : "text-slate-400 hover:text-rose-600 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
        }`}
      >
        {u.is_banned ? <UserCheck size={16} /> : <Ban size={16} />}
      </button>
      <button
        type="button"
        onClick={() => setRoleTarget(u)}
        disabled={u.id === currentAdminId}
        title="Vaihda rooli"
        className={`p-2 rounded-lg transition ${
          u.id === currentAdminId
            ? "opacity-30 cursor-not-allowed"
            : "text-slate-400 hover:text-indigo-600 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
        }`}
      >
        {u.role === "admin" ? <Shield size={16} /> : <ShieldCheck size={16} />}
      </button>
      <button
        type="button"
        onClick={() => setDeleteTarget(u)}
        disabled={u.id === currentAdminId}
        title="Poista käyttäjä"
        className={`p-2 rounded-lg transition ${
          u.id === currentAdminId
            ? "opacity-30 cursor-not-allowed"
            : "text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 cursor-pointer"
        }`}
      >
        <Trash2 size={16} />
      </button>
    </div>
  );

  return (
    <div className="bg-white dark:bg-[#141720] rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden w-full">
      {/* Työkalurivi */}
      <div className="p-4 sm:p-5 border-b border-slate-100 dark:border-slate-800/80 flex flex-col lg:flex-row lg:items-center justify-between gap-4 bg-slate-50/60 dark:bg-[#0f1219]">
        <div className="flex flex-col sm:flex-row sm:items-center gap-3 flex-1 min-w-0">
          <div className="relative w-full sm:max-w-xs">
            <Search
              className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
              size={16}
            />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Etsi nimellä tai sähköpostilla..."
              className="w-full h-10 pl-9 pr-8 bg-white dark:bg-[#141720] border border-slate-200 dark:border-slate-800 rounded-xl text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery("")}
                aria-label="Tyhjennä haku"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X size={14} />
              </button>
            )}
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0">
            {(
              [
                { id: "all", label: "Kaikki" },
                { id: "confirmed", label: "Vahvistetut" },
                { id: "pending", label: "Odottaa" },
                { id: "banned", label: "Estetyt" },
                { id: "admin", label: "Admin" },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setStatusFilter(tab.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition cursor-pointer ${
                  statusFilter === tab.id
                    ? "bg-indigo-600 text-white shadow-sm"
                    : "bg-white dark:bg-[#141720] text-slate-600 dark:text-slate-400 border border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <label className="flex items-center gap-2.5 text-xs sm:text-sm font-medium text-slate-700 dark:text-slate-300 cursor-pointer select-none bg-white dark:bg-[#141720] border border-slate-200 dark:border-slate-800 px-4 py-2.5 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-800/60 transition shrink-0">
          <input
            type="checkbox"
            checked={notifyNewUsers}
            disabled={updatingNotify}
            onChange={(e) => handleNotificationToggle(e.target.checked)}
            className="h-4 w-4 rounded border-slate-300 dark:border-slate-700 text-indigo-600 focus:ring-indigo-500 cursor-pointer disabled:opacity-50"
          />
          <span className="inline-flex items-center gap-1.5">
            {notifyNewUsers ? (
              <Bell size={15} className="text-indigo-500" />
            ) : (
              <BellOff size={15} className="text-slate-400" />
            )}
            Ilmoita uusista käyttäjistä
          </span>
        </label>
      </div>

      {/* MOBIILINÄKYMÄ */}
      <div className="lg:hidden divide-y divide-slate-100 dark:divide-slate-800/80">
        {filtered.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-400">
            Ei käyttäjiä hakuehdoilla.
          </div>
        ) : (
          filtered.map((u) => (
            <div
              key={u.id}
              className={`p-4 space-y-3 ${
                u.is_banned ? "bg-rose-50/40 dark:bg-rose-950/10" : ""
              }`}
            >
              <div className="flex items-center gap-3">
                <img
                  src={
                    u.avatar_url ||
                    `https://api.dicebear.com/7.x/initials/svg?seed=${encodeURIComponent(u.email)}&backgroundColor=4f46e5&textColor=ffffff`
                  }
                  className="w-10 h-10 rounded-full object-cover border border-slate-200 dark:border-slate-700 shrink-0"
                  alt=""
                />
                <div className="min-w-0 flex-1">
                  <button
                    type="button"
                    onClick={() => setSelectedUserForDetails(u)}
                    className="font-semibold text-sm text-slate-900 dark:text-white truncate block text-left hover:underline cursor-pointer"
                  >
                    {u.full_name || "—"}
                  </button>
                  <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                    {u.email}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span
                  className={`font-semibold px-2.5 py-0.5 rounded-full ${
                    u.role === "admin"
                      ? "bg-indigo-50 dark:bg-indigo-500/15 text-indigo-700 dark:text-indigo-300"
                      : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400"
                  }`}
                >
                  {u.role === "admin" ? "Admin" : "Käyttäjä"}
                </span>

                <button
                  type="button"
                  onClick={() => {
                    setCreditTarget(u);
                    setCreditAmount(u.ai_credits);
                  }}
                  className={`px-2.5 py-0.5 rounded-full font-semibold inline-flex items-center gap-1 border tabular-nums cursor-pointer ${getCreditBadgeStyles(u.ai_credits)}`}
                >
                  <Coins size={12} /> {u.ai_credits} kpl
                </button>

                {renderStatusBadge(u)}
              </div>

              <div className="flex items-center justify-between border-t border-slate-100 dark:border-slate-800/80 pt-2.5 text-xs text-slate-400 tabular-nums">
                <span>
                  {u.applicationCount} hakemusta ·{" "}
                  {new Date(u.created_at).toLocaleDateString("fi-FI")}
                </span>
                {renderActions(u)}
              </div>
            </div>
          ))
        )}
      </div>

      {/* TYÖPÖYTÄNÄKYMÄ */}
      <div className="hidden lg:block overflow-x-auto w-full">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-[11px] text-slate-400 dark:text-slate-500 uppercase tracking-wider border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#0f1219]">
              <th className="px-6 py-3.5 font-bold">Käyttäjä</th>
              <th className="px-6 py-3.5 font-bold">Rooli</th>
              <th className="px-6 py-3.5 font-bold">AI-krediitit</th>
              <th className="px-6 py-3.5 font-bold">Hakemuksia</th>
              <th className="px-6 py-3.5 font-bold">Liittymisaika</th>
              <th className="px-6 py-3.5 font-bold text-right">Toiminnot</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
            {filtered.length === 0 ? (
              <tr>
                <td
                  colSpan={6}
                  className="px-6 py-14 text-center text-slate-400"
                >
                  Ei käyttäjiä hakuehdoilla.
                </td>
              </tr>
            ) : (
              filtered.map((u) => (
                <tr
                  key={u.id}
                  className={`hover:bg-slate-50/70 dark:hover:bg-slate-800/30 transition ${
                    u.is_banned ? "bg-rose-50/30 dark:bg-rose-950/10" : ""
                  }`}
                >
                  <td className="px-6 py-4">
                    <div className="flex items-center gap-3">
                      <img
                        src={
                          u.avatar_url ||
                          `https://api.dicebear.com/7.x/initials/svg?seed=${encodeURIComponent(u.email)}&backgroundColor=4f46e5&textColor=ffffff`
                        }
                        className="w-8 h-8 rounded-full object-cover border border-slate-200 dark:border-slate-700 shrink-0"
                        alt=""
                      />
                      <div className="min-w-0">
                        <button
                          type="button"
                          onClick={() => setSelectedUserForDetails(u)}
                          className="font-semibold text-slate-900 dark:text-white truncate block text-left hover:underline cursor-pointer"
                        >
                          {u.full_name || "—"}
                        </button>
                        <div className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-2 flex-wrap mt-0.5">
                          <span className="truncate">{u.email}</span>
                          {renderStatusBadge(u)}
                        </div>
                      </div>
                    </div>
                  </td>
                  <td className="px-6 py-4">
                    <span
                      className={`text-xs font-semibold px-2.5 py-1 rounded-full ${
                        u.role === "admin"
                          ? "bg-indigo-50 dark:bg-indigo-500/15 text-indigo-700 dark:text-indigo-300"
                          : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400"
                      }`}
                    >
                      {u.role === "admin" ? "Admin" : "Käyttäjä"}
                    </span>
                  </td>
                  <td className="px-6 py-4">
                    <button
                      type="button"
                      onClick={() => {
                        setCreditTarget(u);
                        setCreditAmount(u.ai_credits);
                      }}
                      className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-xl border font-semibold text-xs tabular-nums transition cursor-pointer ${getCreditBadgeStyles(u.ai_credits)}`}
                      title="Muokkaa krediittejä"
                    >
                      <Coins size={13} />
                      <span>{u.ai_credits} kpl</span>
                    </button>
                  </td>
                  <td className="px-6 py-4 text-slate-700 dark:text-slate-300 font-medium tabular-nums">
                    {u.applicationCount}
                  </td>
                  <td className="px-6 py-4 text-slate-500 dark:text-slate-400 font-medium whitespace-nowrap tabular-nums">
                    {new Date(u.created_at).toLocaleDateString("fi-FI")}
                  </td>
                  <td className="px-6 py-4">{renderActions(u)}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* KÄYTTÄJÄN HISTORIA- JA TIETOMODALI */}
      <UserDetailsModal
        user={selectedUserForDetails}
        onClose={() => setSelectedUserForDetails(null)}
      />

      {/* KREDIITTIEN MUOKKAUSMODALI */}
      {creditTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-sm"
          onClick={() => setCreditTarget(null)}
        >
          <div
            className="bg-white dark:bg-[#141720] rounded-2xl p-6 max-w-sm w-full border border-slate-200 dark:border-slate-800 shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-xl bg-indigo-50 dark:bg-indigo-500/10 text-indigo-600 dark:text-indigo-400">
                <Coins size={20} />
              </div>
              <div className="min-w-0">
                <h3 className="font-bold text-slate-900 dark:text-white text-base">
                  Muokkaa AI-krediittejä
                </h3>
                <p className="text-xs text-slate-500 truncate">
                  {creditTarget.email}
                </p>
              </div>
            </div>

            <div className="space-y-2">
              <label className="text-xs font-bold text-slate-400 uppercase tracking-wider">
                Krediittimäärä
              </label>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setCreditAmount((prev) => Math.max(0, prev - 1))}
                  className="h-10 w-10 flex items-center justify-center rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 transition cursor-pointer"
                >
                  <Minus size={16} />
                </button>
                <input
                  type="number"
                  value={creditAmount}
                  onChange={(e) =>
                    setCreditAmount(Math.max(0, parseInt(e.target.value, 10) || 0))
                  }
                  className="flex-1 h-10 text-center tabular-nums bg-slate-50 dark:bg-[#0f1219] border border-slate-200 dark:border-slate-800 rounded-xl text-sm font-bold text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                />
                <button
                  type="button"
                  onClick={() => setCreditAmount((prev) => prev + 1)}
                  className="h-10 w-10 flex items-center justify-center rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 transition cursor-pointer"
                >
                  <Plus size={16} />
                </button>
              </div>
            </div>

            <div className="flex gap-2 pt-2">
              <button
                type="button"
                onClick={() => setCreditTarget(null)}
                className="flex-1 h-10 rounded-xl border border-slate-200 dark:border-slate-800 text-sm font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition cursor-pointer"
              >
                Peruuta
              </button>
              <button
                type="button"
                onClick={handleUpdateCredits}
                disabled={updatingCredits}
                className="flex-1 h-10 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-bold shadow-sm transition disabled:opacity-50 cursor-pointer"
              >
                {updatingCredits ? "Tallennetaan..." : "Tallenna"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ROOLIN MUUTOKSEN VARMISTUSMODALI */}
      {roleTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-sm"
          onClick={() => setRoleTarget(null)}
        >
          <div
            className="bg-white dark:bg-[#141720] rounded-2xl p-6 max-w-sm w-full border border-slate-200 dark:border-slate-800 shadow-2xl text-center space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-indigo-50 dark:bg-indigo-500/10 text-indigo-600 dark:text-indigo-400">
              {roleTarget.role === "admin" ? (
                <Shield size={24} />
              ) : (
                <ShieldCheck size={24} />
              )}
            </div>

            <div>
              <h3 className="font-bold text-slate-900 dark:text-white text-lg">
                {roleTarget.role === "admin"
                  ? "Poistetaanko admin-oikeudet?"
                  : "Tehdäänkö käyttäjästä admin?"}
              </h3>
              <p className="text-sm text-slate-500 dark:text-slate-400 mt-2 leading-relaxed">
                Olet muuttamassa käyttäjän{" "}
                <strong className="text-slate-800 dark:text-slate-200">
                  {roleTarget.email}
                </strong>{" "}
                roolia.
              </p>
            </div>

            <div className="flex gap-2 pt-2">
              <button
                type="button"
                onClick={() => setRoleTarget(null)}
                className="flex-1 h-10 rounded-xl border border-slate-200 dark:border-slate-800 text-sm font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition cursor-pointer"
              >
                Peruuta
              </button>
              <button
                type="button"
                onClick={confirmRoleToggle}
                disabled={updatingRole}
                className="flex-1 h-10 rounded-xl bg-indigo-600 text-white text-sm font-bold shadow-sm hover:bg-indigo-500 transition disabled:opacity-50 cursor-pointer"
              >
                {updatingRole ? "Päivitetään..." : "Kyllä, muuta rooli"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* BÄNNI-MODALI */}
      {banTarget && !banTarget.is_banned && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-sm"
          onClick={() => setBanTarget(null)}
        >
          <div
            className="bg-white dark:bg-[#141720] rounded-2xl p-6 max-w-sm w-full border border-slate-200 dark:border-slate-800 shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div>
              <h3 className="font-bold text-slate-900 dark:text-white text-lg flex items-center gap-2">
                <Ban size={18} className="text-rose-500" /> Estä käyttäjä
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                Valitse portkielon kesto käyttäjälle{" "}
                <span className="font-semibold text-slate-700 dark:text-slate-200">
                  {banTarget.email}
                </span>
                .
              </p>
            </div>

            <div className="space-y-2">
              <label className="text-xs font-bold text-slate-400 uppercase tracking-wider">
                Eston kesto
              </label>
              <select
                value={banDuration}
                onChange={(e) => setBanDuration(e.target.value)}
                className="w-full h-10 px-3 bg-slate-50 dark:bg-[#0f1219] border border-slate-200 dark:border-slate-800 rounded-xl text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
              >
                <option value="24h">1 päivä (24 tuntia)</option>
                <option value="168h">1 viikko</option>
                <option value="720h">1 kuukausi (30 päivää)</option>
                <option value="87600h">Ikuisesti (10 vuotta)</option>
              </select>
            </div>

            <div className="flex gap-2 pt-2">
              <button
                type="button"
                onClick={() => setBanTarget(null)}
                className="flex-1 h-10 rounded-xl border border-slate-200 dark:border-slate-800 text-sm font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition cursor-pointer"
              >
                Peruuta
              </button>
              <button
                type="button"
                onClick={handleBanSubmit}
                disabled={banning}
                className="flex-1 h-10 rounded-xl bg-rose-600 text-white text-sm font-bold shadow-sm hover:bg-rose-500 transition disabled:opacity-50 cursor-pointer"
              >
                {banning ? "Estetään..." : "Aseta esto"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ESTON POISTON MODALI */}
      {unbanTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-sm"
          onClick={() => setUnbanTarget(null)}
        >
          <div
            className="bg-white dark:bg-[#141720] rounded-2xl p-6 max-w-sm w-full border border-slate-200 dark:border-slate-800 shadow-2xl text-center space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-rose-50 dark:bg-rose-500/10 text-rose-600 dark:text-rose-400">
              <AlertTriangle size={24} />
            </div>
            <div>
              <h3 className="font-bold text-slate-900 dark:text-white text-lg">
                Haluatko poistaa eston?
              </h3>
              <p className="text-sm text-slate-500 dark:text-slate-400 mt-2 leading-relaxed">
                Olet poistamassa eston käyttäjältä{" "}
                <strong className="text-slate-800 dark:text-slate-200">
                  {unbanTarget.email}
                </strong>
                .
              </p>
            </div>
            <div className="flex gap-2 pt-2">
              <button
                type="button"
                onClick={() => setUnbanTarget(null)}
                className="flex-1 h-10 rounded-xl border border-slate-200 dark:border-slate-800 text-sm font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition cursor-pointer"
              >
                Peruuta
              </button>
              <button
                type="button"
                onClick={handleUnbanSubmit}
                disabled={unbanning}
                className="flex-1 h-10 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-sm font-bold shadow-sm transition disabled:opacity-50 cursor-pointer"
              >
                {unbanning ? "Poistetaan..." : "Kyllä, poista esto"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* POISTOMODAALI */}
      {deleteTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-sm"
          onClick={() => setDeleteTarget(null)}
        >
          <div
            className="bg-white dark:bg-[#141720] rounded-2xl p-6 max-w-sm w-full border border-slate-200 dark:border-slate-800 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="font-bold text-slate-900 dark:text-white text-lg">
              Poista käyttäjä?
            </h3>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-2 leading-relaxed">
              Tämä poistaa pysyvästi käyttäjän{" "}
              <strong className="text-slate-900 dark:text-white">
                {deleteTarget.email}
              </strong>{" "}
              ja kaikki hänen tietonsa. Toimintoa ei voi perua.
            </p>
            <div className="flex gap-2 mt-6">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="flex-1 h-10 rounded-xl border border-slate-200 dark:border-slate-800 text-sm font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition cursor-pointer"
              >
                Peruuta
              </button>
              <button
                type="button"
                onClick={confirmDelete}
                disabled={deleting}
                className="flex-1 h-10 rounded-xl bg-rose-600 text-white text-sm font-bold shadow-sm hover:bg-rose-500 transition disabled:opacity-50 cursor-pointer"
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