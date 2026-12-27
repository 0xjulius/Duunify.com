"use client";

import { useState, useEffect } from "react";
import { supabase } from "@/lib/supabase";
import { Bell, Check, Trash2, Sparkles, AlertTriangle } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import NotificationsModal from "./NotificationsModal";

export interface NotificationItem {
  id: string;
  user_id: string;
  title: string;
  message: string;
  type: "info" | "success" | "warning";
  read: boolean;
  created_at: string;
}

function formatTimestamp(dateString: string) {
  const date = new Date(dateString);
  const now = new Date();

  const isToday =
    date.getDate() === now.getDate() &&
    date.getMonth() === now.getMonth() &&
    date.getFullYear() === now.getFullYear();

  const timeString = date.toLocaleTimeString("fi-FI", {
    hour: "2-digit",
    minute: "2-digit",
  });

  if (isToday) {
    return `Tänään klo ${timeString}`;
  }

  const yesterday = new Date(now);
  yesterday.setDate(yesterday.getDate() - 1);
  if (yesterday.toDateString() === date.toDateString()) {
    return `Eilen klo ${timeString}`;
  }

  return `${date.toLocaleDateString("fi-FI")} klo ${timeString}`;
}

export default function NotificationsDropdown() {
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [userId, setUserId] = useState<string | null>(null);
  const [selectedNotification, setSelectedNotification] =
    useState<NotificationItem | null>(null);

  useEffect(() => {
    let activeChannel: ReturnType<typeof supabase.channel> | null = null;

    async function initNotifications() {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      if (!session?.user) return;

      const uid = session.user.id;
      setUserId(uid);

      const { data } = await supabase
        .from("notifications")
        .select("*")
        .eq("user_id", uid)
        .order("created_at", { ascending: false });

      if (data) setNotifications(data as NotificationItem[]);

      const channelName = `user-notifications-${uid}`;
      const existingChannel = supabase
        .getChannels()
        .find((c) => c.topic === `realtime:${channelName}`);
      if (existingChannel) {
        await supabase.removeChannel(existingChannel);
      }

      const newChannel = supabase.channel(channelName);

      newChannel.on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "notifications",
          filter: `user_id=eq.${uid}`,
        },
        (payload) => {
          const newNotif = payload.new as NotificationItem;
          setNotifications((prev) => [newNotif, ...prev]);
        },
      );

      newChannel.subscribe();
      activeChannel = newChannel;
    }

    initNotifications();

    return () => {
      if (activeChannel) {
        supabase.removeChannel(activeChannel);
      }
    };
  }, []);

  const unreadCount = notifications.filter((n) => !n.read).length;

  const markAllAsRead = async () => {
    if (!userId) return;
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));

    await supabase
      .from("notifications")
      .update({ read: true })
      .eq("user_id", userId)
      .eq("read", false);
  };

  const clearAll = async () => {
    if (!userId) return;
    setNotifications([]);

    await supabase.from("notifications").delete().eq("user_id", userId);
  };

  const markAsRead = async (id: string, currentRead: boolean) => {
    if (currentRead) return;

    setNotifications((prev) =>
      prev.map((n) => (n.id === id ? { ...n, read: true } : n)),
    );

    if (selectedNotification && selectedNotification.id === id) {
      setSelectedNotification((prev) => (prev ? { ...prev, read: true } : null));
    }

    await supabase.from("notifications").update({ read: true }).eq("id", id);
  };

  const deleteNotification = async (id: string) => {
    setNotifications((prev) => prev.filter((n) => n.id !== id));
    setSelectedNotification(null);

    await supabase.from("notifications").delete().eq("id", id);
  };

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger
          aria-label={
            unreadCount > 0
              ? `Ilmoitukset, ${unreadCount} lukematonta`
              : "Ilmoitukset"
          }
          className="relative p-2.5 text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100 bg-slate-100 dark:bg-slate-800/60 hover:bg-slate-200 dark:hover:bg-slate-700/60 rounded-xl transition outline-none cursor-pointer overflow-visible"
        >
          <Bell className="h-5 w-5" />
          {unreadCount > 0 && (
            <span className="absolute -top-1.5 -right-1.5 min-w-[20px] h-[20px] px-1.5 flex items-center justify-center rounded-full bg-indigo-600 text-white text-[10px] font-bold leading-none tabular-nums ring-2 ring-white dark:ring-[#12141c] pointer-events-none">
              {unreadCount > 99 ? "99+" : unreadCount}
            </span>
          )}
        </DropdownMenuTrigger>

        <DropdownMenuContent
          align="end"
          sideOffset={8}
          className="w-[22rem] sm:w-[28rem] md:w-[32rem] max-w-[calc(100vw-2rem)] rounded-2xl bg-white dark:bg-[#181b26] border-slate-200 dark:border-slate-800 shadow-2xl p-0 overflow-hidden z-50"
        >
          <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100 dark:border-slate-800">
            <div className="flex items-center gap-2.5">
              <DropdownMenuLabel className="p-0 font-bold text-slate-900 dark:text-slate-100 text-base">
                Ilmoitukset
              </DropdownMenuLabel>
              {unreadCount > 0 && (
                <span className="px-2.5 py-0.5 text-xs font-semibold bg-indigo-50 dark:bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 rounded-full tabular-nums">
                  {unreadCount} uutta
                </span>
              )}
            </div>

            <div className="flex items-center gap-1">
              {unreadCount > 0 && (
                <button
                  type="button"
                  onClick={markAllAsRead}
                  title="Merkitse kaikki luetuiksi"
                  className="p-2 text-xs text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition cursor-pointer"
                >
                  <Check size={16} />
                </button>
              )}
              {notifications.length > 0 && (
                <button
                  type="button"
                  onClick={clearAll}
                  title="Tyhjennä ilmoitukset"
                  className="p-2 text-xs text-slate-500 hover:text-rose-600 dark:text-slate-400 dark:hover:text-rose-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition cursor-pointer"
                >
                  <Trash2 size={16} />
                </button>
              )}
            </div>
          </div>

          <div className="max-h-[28rem] overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800/60">
            {notifications.length === 0 ? (
              <div className="p-10 text-center text-slate-400 dark:text-slate-500 text-sm">
                Ei ilmoituksia
              </div>
            ) : (
              notifications.map((item) => (
                <DropdownMenuItem
                  key={item.id}
                  onClick={(e) => {
                    e.preventDefault();
                    setTimeout(() => {
                      setSelectedNotification(item);
                    }, 50);
                  }}
                  className={`flex items-start gap-3.5 px-5 py-4 cursor-pointer transition focus:bg-slate-50 dark:focus:bg-slate-800/50 ${
                    !item.read ? "bg-slate-50/70 dark:bg-slate-800/20" : ""
                  }`}
                >
                  <div className="mt-0.5 shrink-0">
                    {item.type === "success" && (
                      <div className="p-2 rounded-xl bg-emerald-50 dark:bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                        <Check size={16} />
                      </div>
                    )}
                    {item.type === "info" && (
                      <div className="p-2 rounded-xl bg-indigo-50 dark:bg-indigo-500/10 text-indigo-600 dark:text-indigo-400">
                        <Sparkles size={16} />
                      </div>
                    )}
                    {item.type === "warning" && (
                      <div className="p-2 rounded-xl bg-amber-50 dark:bg-amber-500/10 text-amber-600 dark:text-amber-400">
                        <AlertTriangle size={16} />
                      </div>
                    )}
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-3">
                      <p
                        className={`text-sm leading-snug ${
                          !item.read
                            ? "font-semibold text-slate-900 dark:text-slate-100"
                            : "font-medium text-slate-700 dark:text-slate-300"
                        }`}
                      >
                        {item.title}
                      </p>
                      {item.created_at && (
                        <span className="text-[11px] text-slate-400 dark:text-slate-500 shrink-0 whitespace-nowrap">
                          {formatTimestamp(item.created_at)}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 line-clamp-2 leading-relaxed">
                      {item.message}
                    </p>
                  </div>

                  {!item.read && (
                    <span className="h-2 w-2 rounded-full bg-indigo-600 shrink-0 mt-2" />
                  )}
                </DropdownMenuItem>
              ))
            )}
          </div>
        </DropdownMenuContent>
      </DropdownMenu>

      <NotificationsModal
        notification={selectedNotification}
        isOpen={Boolean(selectedNotification)}
        onClose={() => setSelectedNotification(null)}
        onMarkAsRead={markAsRead}
        onDelete={deleteNotification}
      />
    </>
  );
}