"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Bell, LogOut, Search, CheckCheck, ExternalLink,
  Building2, Command, User
} from "lucide-react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem,
  DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { GlobalSearchModal } from "@/components/shared/global-search-modal";
import { formatDate } from "@/lib/utils";

interface HeaderProps {
  user?: {
    name: string;
    email: string;
    role: string;
    hospitalName?: string;
  };
}

const ROLE_LABELS: Record<string, string> = {
  HOSPITAL_ADMIN: "Hospital Administrator",
  DOCTOR: "Physician",
  NURSE: "Registered Nurse",
  RECEPTIONIST: "Receptionist",
  LAB_TECHNICIAN: "Lab Technician",
  PHARMACIST: "Pharmacist",
  ACCOUNTANT: "Accountant",
  CASHIER: "Cashier",
  DEPARTMENT_MANAGER: "Department Manager",
};

function getInitials(name: string): string {
  return name
    .split(" ")
    .map((n) => n[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();
}

interface HeaderNotification {
  id: string;
  title: string;
  message: string;
  read: boolean;
  createdAt: string;
}

export function Header({ user }: HeaderProps) {
  const router = useRouter();
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const [notifications, setNotifications] = useState<HeaderNotification[]>([]);

  // Fetch unread notification count
  useEffect(() => {
    async function loadNotifications() {
      try {
        const res = await fetch("/api/v1/notifications?limit=5");
        const json = await res.json();
        if (json.success) {
          setUnreadCount(json.data.unreadCount || 0);
          setNotifications(json.data.notifications || []);
        }
      } catch {
        // Ignored
      }
    }
    loadNotifications();
    const interval = setInterval(loadNotifications, 15000);
    return () => clearInterval(interval);
  }, []);

  // Global Ctrl+K / Cmd+K keyboard shortcut
  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setIsSearchOpen(true);
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  async function handleLogout() {
    setIsLoggingOut(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
      router.push("/login");
      router.refresh();
    } catch {
      setIsLoggingOut(false);
    }
  }

  async function handleMarkRead(id: string) {
    try {
      await fetch(`/api/v1/notifications/${id}/read`, { method: "PATCH" });
      setNotifications((prev) =>
        prev.map((n) => (n.id === id ? { ...n, read: true } : n))
      );
      setUnreadCount((prev) => Math.max(0, prev - 1));
    } catch {
      // Ignored
    }
  }

  async function handleMarkAllRead() {
    try {
      await fetch("/api/v1/notifications/mark-all-read", { method: "POST" });
      setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
      setUnreadCount(0);
    } catch {
      // Ignored
    }
  }

  const displayName = user?.name || "System User";
  const displayRole = user?.role ? (ROLE_LABELS[user.role] || user.role) : "Staff";

  return (
    <>
      <header className="sticky top-0 z-30 flex h-[60px] items-center justify-between border-b border-slate-200 bg-white px-6 gap-4">
        {/* Hospital Name & Online Status */}
        <div className="flex items-center gap-2 min-w-0">
          <Building2 className="h-4 w-4 text-teal-600 shrink-0" />
          <span className="text-sm font-semibold text-slate-800 truncate max-w-xs">
            {user?.hospitalName || "Hospital Healthcare System"}
          </span>
          <div className="h-1.5 w-1.5 rounded-full bg-emerald-500 shrink-0" title="System Online" />
        </div>

        {/* Global Search Bar Trigger */}
        <div className="flex-1 max-w-md mx-4 hidden md:block">
          <button
            type="button"
            onClick={() => setIsSearchOpen(true)}
            className="w-full flex items-center justify-between px-3 py-1.5 text-xs text-slate-400 bg-slate-50 border border-slate-200 rounded-xl hover:border-slate-300 hover:bg-slate-100/70 transition-colors shadow-xs"
          >
            <div className="flex items-center gap-2">
              <Search className="h-3.5 w-3.5 text-slate-400" />
              <span>Search patients (PT-), staff, visits, labs, invoices...</span>
            </div>
            <kbd className="inline-flex items-center gap-0.5 rounded border border-slate-200 bg-white px-1.5 py-0.5 text-[10px] font-mono font-bold text-slate-500">
              <Command className="h-2.5 w-2.5" /> K
            </kbd>
          </button>
        </div>

        {/* Right Side Actions */}
        <div className="flex items-center gap-2">
          {/* Mobile Search Button */}
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setIsSearchOpen(true)}
            className="md:hidden h-8 w-8 text-slate-500 hover:text-slate-700"
          >
            <Search className="h-4 w-4" />
          </Button>

          {/* Notifications Dropdown */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" className="relative h-8 w-8 text-slate-500 hover:text-slate-700">
                <Bell className="h-4 w-4" />
                {unreadCount > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 min-w-4 h-4 px-1 rounded-full bg-rose-500 text-white font-bold text-[10px] flex items-center justify-center animate-pulse">
                    {unreadCount > 9 ? "9+" : unreadCount}
                  </span>
                )}
                <span className="sr-only">Notifications</span>
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-80 p-0 rounded-2xl shadow-xl border-slate-200">
              <div className="flex items-center justify-between p-3 border-b border-slate-100 bg-slate-50/70">
                <div className="flex items-center gap-1.5">
                  <span className="text-xs font-bold text-slate-900">Notifications</span>
                  {unreadCount > 0 && (
                    <Badge className="bg-rose-100 text-rose-800 text-[10px] px-1.5 py-0">
                      {unreadCount} new
                    </Badge>
                  )}
                </div>
                {unreadCount > 0 && (
                  <button
                    type="button"
                    onClick={handleMarkAllRead}
                    className="text-[11px] text-teal-700 hover:text-teal-900 font-bold flex items-center gap-1"
                  >
                    <CheckCheck className="h-3 w-3" /> Mark all read
                  </button>
                )}
              </div>

              <div className="max-h-64 overflow-y-auto divide-y divide-slate-100 text-xs">
                {notifications.length === 0 ? (
                  <p className="p-4 text-center text-slate-400 text-xs">No notifications yet</p>
                ) : (
                  notifications.map((n) => (
                    <div
                      key={n.id}
                      className={`p-3 space-y-1 hover:bg-slate-50 transition-colors ${
                        !n.read ? "bg-teal-50/30" : ""
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <span className="font-bold text-slate-900 leading-tight">{n.title}</span>
                        {!n.read && (
                          <button
                            type="button"
                            onClick={() => handleMarkRead(n.id)}
                            className="text-[10px] text-teal-700 hover:underline shrink-0"
                          >
                            Read
                          </button>
                        )}
                      </div>
                      <p className="text-[11px] text-slate-600 line-clamp-2">{n.message}</p>
                      <p className="text-[10px] text-slate-400 font-mono">{formatDate(n.createdAt)}</p>
                    </div>
                  ))
                )}
              </div>

              <div className="p-2 border-t border-slate-100 text-center bg-slate-50">
                <Link
                  href="/notifications"
                  className="text-xs text-teal-700 hover:text-teal-900 font-bold flex items-center justify-center gap-1"
                >
                  Open Notification Center <ExternalLink className="h-3 w-3" />
                </Link>
              </div>
            </DropdownMenuContent>
          </DropdownMenu>

          {/* Divider */}
          <div className="h-5 w-px bg-slate-200" />

          {/* User Menu */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button className="flex items-center gap-2.5 rounded-lg px-2 py-1.5 text-sm transition-colors hover:bg-slate-50 focus:outline-none">
                <Avatar className="h-7 w-7 border border-teal-200">
                  <AvatarFallback className="bg-teal-50 text-teal-700 text-xs font-semibold">
                    {getInitials(displayName)}
                  </AvatarFallback>
                </Avatar>
                <div className="hidden sm:block text-left min-w-0">
                  <p className="text-[13px] font-medium text-slate-800 leading-tight truncate max-w-[130px]">
                    {displayName}
                  </p>
                  <p className="text-[11px] text-slate-500 leading-tight truncate max-w-[130px]">
                    {displayRole}
                  </p>
                </div>
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56">
              <DropdownMenuLabel className="font-normal">
                <div className="flex flex-col space-y-1">
                  <p className="text-sm font-medium leading-none text-slate-900">{displayName}</p>
                  <p className="text-xs leading-none text-slate-500">{user?.email}</p>
                </div>
              </DropdownMenuLabel>
              <DropdownMenuSeparator />
              <DropdownMenuItem asChild>
                <Link href="/staff" className="flex items-center gap-2 cursor-pointer">
                  <User className="h-4 w-4" />
                  <span>My Profile</span>
                </Link>
              </DropdownMenuItem>
              <DropdownMenuItem asChild>
                <Link href="/hospital" className="flex items-center gap-2 cursor-pointer">
                  <Building2 className="h-4 w-4" />
                  <span>Hospital Profile</span>
                </Link>
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                onClick={handleLogout}
                disabled={isLoggingOut}
                className="flex items-center gap-2 text-rose-600 focus:text-rose-600 cursor-pointer"
              >
                <LogOut className="h-4 w-4" />
                <span>{isLoggingOut ? "Signing out..." : "Sign out"}</span>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </header>

      {/* Global Search Modal Triggered by Ctrl+K or Click */}
      <GlobalSearchModal open={isSearchOpen} onOpenChange={setIsSearchOpen} />
    </>
  );
}
