"use client";

import { useState, useEffect, useRef } from "react";
import { supabase } from "@/lib/supabase";
import { useModal } from "@/components/logout/ModalProvider";
import Link from "next/link";
import { User, Settings, LogOut, ChevronDown, Plus } from "lucide-react";

import NotificationsDropdown from "@/components/NotificationsDropdown";
import QuickAddApplication from "@/components/applications/QuickAddApplication";
import AiCreditsBadge from "@/components/AiCreditsBadge";

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

const DIALOG_SELECTOR =
  '[role="dialog"], [data-slot="dialog-content"], [data-radix-dialog-content]';

export default function Header() {
  const [user, setUser] = useState<any>(null);
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [hideHeader, setHideHeader] = useState(false);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [isMobile, setIsMobile] = useState(false);
  const [hasScrolled, setHasScrolled] = useState(false);
  const { showLogout } = useModal();

  const headerRef = useRef<HTMLElement | null>(null);
  const scrollPositionsRef = useRef<WeakMap<EventTarget, number>>(
    new WeakMap(),
  );
  const isDialogOpenRef = useRef(false);

  useEffect(() => {
    isDialogOpenRef.current = isDialogOpen;
  }, [isDialogOpen]);

  useEffect(() => {
    const mediaQuery = window.matchMedia("(max-width: 1023px)");
    const syncViewport = () => setIsMobile(mediaQuery.matches);

    syncViewport();
    mediaQuery.addEventListener("change", syncViewport);

    return () => mediaQuery.removeEventListener("change", syncViewport);
  }, []);

  useEffect(() => {
    async function fetchUser() {
      const {
        data: { session },
      } = await supabase.auth.getSession();

      if (session) {
        setUser(session.user);
      }
    }

    fetchUser();
  }, []);

  useEffect(() => {
    const syncDialogState = () => {
      const open = Boolean(document.querySelector(DIALOG_SELECTOR));
      isDialogOpenRef.current = open;
      setIsDialogOpen(open);
    };

    syncDialogState();

    const observer = new MutationObserver(syncDialogState);
    observer.observe(document.body, {
      childList: true,
      subtree: true,
    });

    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const getScrollKey = (target: EventTarget | null): EventTarget => {
      if (!target || target === document) {
        return window;
      }
      return target;
    };

    const getScrollY = (key: EventTarget): number => {
      if (key === window) {
        return window.scrollY || document.documentElement.scrollTop || 0;
      }
      if (key instanceof HTMLElement) {
        return key.scrollTop;
      }
      return 0;
    };

    const handleScroll = (event: Event) => {
      const target = event.target as HTMLElement | null;

      if (
        isDialogOpenRef.current ||
        (target instanceof Element && target.closest(DIALOG_SELECTOR))
      ) {
        return;
      }

      const activeEl = document.activeElement;
      if (
        headerRef.current &&
        activeEl &&
        headerRef.current.contains(activeEl) &&
        activeEl.getAttribute("aria-expanded") === "true"
      ) {
        setHideHeader(false);
        return;
      }

      const key = getScrollKey(event.target);
      const currentY = Math.max(0, getScrollY(key));
      const prevY = scrollPositionsRef.current.get(key) ?? currentY;
      const delta = currentY - prevY;

      scrollPositionsRef.current.set(key, currentY);

      if (currentY > 0) {
        setHasScrolled(true);
      }

      if (currentY <= 12) {
        setHideHeader(false);
      } else if (delta > 6 && currentY > 50) {
        setHideHeader(true);
      } else if (delta < -6) {
        setHideHeader(false);
      }
    };

    window.addEventListener("scroll", handleScroll, {
      passive: true,
      capture: true,
    });

    return () => {
      window.removeEventListener("scroll", handleScroll, { capture: true });
    };
  }, []);

  const userName =
    user?.user_metadata?.full_name ||
    user?.user_metadata?.name ||
    user?.email?.split("@")[0] ||
    "Käyttäjä";

  const effectivelyHidden = hideHeader;

  const headerSizeClasses = effectivelyHidden
    ? isMobile
      ? "h-0 px-0 py-0 pointer-events-none"
      : "h-3 px-4 sm:px-6 py-0"
    : "h-16 px-4 sm:px-6 py-2.5";

  return (
    <>
      <header
        ref={headerRef}
        className={`relative w-full max-w-full bg-white dark:bg-[#0d0f18] sticky top-0 z-20 isolate ${
          hasScrolled ? "transition-[height,padding] duration-300 ease-out" : ""
        } ${headerSizeClasses} ${isDialogOpen && hideHeader ? "hidden" : ""}`}
      >
        <svg
          aria-hidden="true"
          viewBox="0 0 24 24"
          className="pointer-events-none hidden lg:block absolute left-0 -bottom-6 w-6 h-6 text-white dark:text-[#0d0f18]"
        >
          <path
            d="M 0 0 L 24 0 A 24 24 0 0 0 0 24 Z"
            fill="currentColor"
          />
        </svg>

        <div
          className={`h-full w-full flex items-center justify-between overflow-hidden ${
            hasScrolled ? "transition-all duration-200 ease-out" : ""
          } ${
            effectivelyHidden
              ? "opacity-0 -translate-y-3 pointer-events-none"
              : "opacity-100 translate-y-0"
          }`}
        >
          <div className="flex items-center gap-2 sm:gap-4 shrink-0">
            <Link
              href="/"
              className="lg:hidden text-lg sm:text-xl font-bold tracking-tight text-slate-900 dark:text-white hover:opacity-90 transition"
            >
              <span className="bg-gradient-to-r from-indigo-600 to-violet-500 bg-clip-text text-transparent">
                Duunify.
              </span>
            </Link>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-3">
            <AiCreditsBadge />

            <button
              onClick={() => setIsAddModalOpen(true)}
              className="flex items-center justify-center gap-1.5 px-3 sm:px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs sm:text-sm font-semibold shadow-sm hover:shadow transition-all active:scale-95 cursor-pointer whitespace-nowrap shrink-0"
              title="Lisää uusi työpaikkahakemus"
            >
              <Plus size={18} className="shrink-0" />
              <span className="hidden md:inline">Lisää työpaikka</span>
              <span className="hidden sm:inline md:hidden">Lisää</span>
            </button>

            <NotificationsDropdown />

            <DropdownMenu>
              <DropdownMenuTrigger className="flex items-center gap-2 p-1 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800/60 transition outline-none cursor-pointer shrink-0">
                <div className="h-8 w-8 rounded-full bg-indigo-600 text-white flex items-center justify-center font-bold text-sm shadow-sm overflow-hidden shrink-0">
                  {user?.user_metadata?.avatar_url ? (
                    <img
                      src={user.user_metadata.avatar_url}
                      alt={userName}
                      className="h-full w-full object-cover"
                    />
                  ) : user?.email ? (
                    user.email[0].toUpperCase()
                  ) : (
                    <User size={16} />
                  )}
                </div>

                <div className="hidden lg:flex flex-col text-left">
                  <span className="text-sm font-semibold text-slate-900 dark:text-slate-100 line-clamp-1 capitalize">
                    {userName}
                  </span>
                  <span className="text-xs text-slate-500 dark:text-slate-400 line-clamp-1">
                    {user?.email}
                  </span>
                </div>

                <ChevronDown
                  size={16}
                  className="text-slate-400 hidden sm:block ml-0.5"
                />
              </DropdownMenuTrigger>

              <DropdownMenuContent
                align="end"
                className="w-56 rounded-2xl bg-white dark:bg-[#181b26] border-slate-200 dark:border-slate-800 shadow-xl p-1.5 z-50"
              >
                <DropdownMenuLabel className="lg:hidden font-normal px-3 py-2">
                  <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate capitalize">
                    {userName}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                    {user?.email}
                  </p>
                </DropdownMenuLabel>

                <DropdownMenuSeparator className="lg:hidden bg-slate-100 dark:bg-slate-800" />

                <DropdownMenuItem asChild>
                  <Link
                    href="/settings"
                    className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-sm font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer transition"
                  >
                    <Settings size={16} className="text-slate-400" />
                    Asetukset
                  </Link>
                </DropdownMenuItem>

                <DropdownMenuSeparator className="bg-slate-100 dark:bg-slate-800 my-1" />

                <DropdownMenuItem
                  onClick={() => showLogout(userName)}
                  className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-sm font-medium text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 cursor-pointer transition"
                >
                  <LogOut size={16} />
                  Kirjaudu ulos
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
      </header>

      <QuickAddApplication
        open={isAddModalOpen}
        onOpenChange={setIsAddModalOpen}
        onSuccess={() => {
          window.location.reload();
        }}
      />
    </>
  );
}