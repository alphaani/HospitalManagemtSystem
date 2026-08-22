"use client";

import React, { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import {
  CheckCheck, Check, FlaskConical, Pill, Calendar,
  DollarSign, Building2, RefreshCw, ExternalLink,
  Sparkles, Bell, AlertTriangle
} from "lucide-react";
import { formatDate } from "@/lib/utils";

interface NotificationItem {
  id: string;
  title: string;
  message: string;
  type: string;
  link: string | null;
  read: boolean;
  readAt: string | null;
  createdAt: string;
  department?: { id: string; name: string } | null;
}

const TYPE_CONFIG: Record<
  string,
  { label: string; icon: React.ComponentType<{ className?: string }>; color: string; badge: string }
> = {
  NEW_LAB_REQUEST: {
    label: "Laboratory Request",
    icon: FlaskConical,
    color: "bg-indigo-50 text-indigo-700 border-indigo-200",
    badge: "bg-indigo-100 text-indigo-800",
  },
  LAB_RESULT_COMPLETED: {
    label: "Lab Result Ready",
    icon: FlaskConical,
    color: "bg-emerald-50 text-emerald-700 border-emerald-200",
    badge: "bg-emerald-100 text-emerald-800",
  },
  NEW_PRESCRIPTION: {
    label: "Prescription Arrived",
    icon: Pill,
    color: "bg-teal-50 text-teal-700 border-teal-200",
    badge: "bg-teal-100 text-teal-800",
  },
  PATIENT_WAITING: {
    label: "Patient Waiting",
    icon: Calendar,
    color: "bg-amber-50 text-amber-700 border-amber-200",
    badge: "bg-amber-100 text-amber-800",
  },
  PAYMENT_RECEIVED: {
    label: "Payment Collected",
    icon: DollarSign,
    color: "bg-emerald-50 text-emerald-700 border-emerald-200",
    badge: "bg-emerald-100 text-emerald-800",
  },
  OUTSTANDING_PAYMENT: {
    label: "Payment Due",
    icon: AlertTriangle,
    color: "bg-rose-50 text-rose-700 border-rose-200",
    badge: "bg-rose-100 text-rose-800",
  },
  DEPARTMENT_REQUEST: {
    label: "Department Request",
    icon: Building2,
    color: "bg-blue-50 text-blue-700 border-blue-200",
    badge: "bg-blue-100 text-blue-800",
  },
  HOSPITAL_NOTIFICATION: {
    label: "Hospital Notice",
    icon: Building2,
    color: "bg-slate-100 text-slate-800 border-slate-300",
    badge: "bg-slate-200 text-slate-800",
  },
  INFO: {
    label: "System Alert",
    icon: Bell,
    color: "bg-slate-50 text-slate-700 border-slate-200",
    badge: "bg-slate-100 text-slate-700",
  },
};

export default function NotificationsPage() {
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [activeFilter, setActiveFilter] = useState<string>("ALL");
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  const fetchNotifications = useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await fetch(`/api/v1/notifications?limit=100${unreadOnly ? "&unreadOnly=true" : ""}`);
      const json = await res.json();
      if (json.success) {
        setNotifications(json.data.notifications || []);
        setUnreadCount(json.data.unreadCount || 0);
      }
    } catch {
      // Ignored
    } finally {
      setIsLoading(false);
    }
  }, [unreadOnly]);

  useEffect(() => {
    fetchNotifications();
  }, [fetchNotifications]);

  async function handleMarkRead(id: string) {
    try {
      await fetch(`/api/v1/notifications/${id}/read`, { method: "PATCH" });
      setNotifications((prev) =>
        prev.map((n) => (n.id === id ? { ...n, read: true, readAt: new Date().toISOString() } : n))
      );
      setUnreadCount((prev) => Math.max(0, prev - 1));
    } catch {
      // Ignored
    }
  }

  async function handleMarkAllRead() {
    try {
      await fetch("/api/v1/notifications/mark-all-read", { method: "POST" });
      setNotifications((prev) =>
        prev.map((n) => ({ ...n, read: true, readAt: new Date().toISOString() }))
      );
      setUnreadCount(0);
    } catch {
      // Ignored
    }
  }

  // Filter items
  const filteredNotifications = notifications.filter((n) => {
    if (activeFilter === "LAB" && !n.type.includes("LAB")) return false;
    if (activeFilter === "PHARMACY" && !n.type.includes("PRESCRIPTION")) return false;
    if (activeFilter === "VISITS" && !n.type.includes("WAITING") && !n.type.includes("VISIT")) return false;
    if (activeFilter === "BILLING" && !n.type.includes("PAYMENT")) return false;
    return true;
  });

  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      {/* Header Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl font-bold text-slate-900">Notification Center</h1>
            {unreadCount > 0 ? (
              <Badge className="bg-rose-500 text-white font-bold text-xs">
                {unreadCount} Unread
              </Badge>
            ) : (
              <Badge className="bg-emerald-600 text-white font-bold text-xs">
                All Caught Up
              </Badge>
            )}
          </div>
          <p className="text-sm text-slate-500 mt-0.5">
            Real-time hospital alerts, laboratory completions, pharmacy orders, and department updates
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={fetchNotifications}
            className="text-xs gap-1.5"
          >
            <RefreshCw className="h-3.5 w-3.5" /> Refresh
          </Button>
          {unreadCount > 0 && (
            <Button
              size="sm"
              onClick={handleMarkAllRead}
              className="bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold gap-1.5 shadow-sm"
            >
              <CheckCheck className="h-3.5 w-3.5" /> Mark All as Read
            </Button>
          )}
        </div>
      </div>

      {/* KPI Counters */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 font-mono">
        <Card className="p-3.5 border-slate-200">
          <span className="text-[11px] text-slate-500 uppercase font-sans font-bold block">Total Alerts</span>
          <p className="text-xl font-bold text-slate-900 mt-0.5">{notifications.length}</p>
        </Card>
        <Card className="p-3.5 border-rose-200 bg-rose-50/40">
          <span className="text-[11px] text-rose-700 uppercase font-sans font-bold block">Unread Alerts</span>
          <p className="text-xl font-bold text-rose-900 mt-0.5">{unreadCount}</p>
        </Card>
        <Card className="p-3.5 border-indigo-200 bg-indigo-50/40">
          <span className="text-[11px] text-indigo-700 uppercase font-sans font-bold block">Lab & Pharmacy</span>
          <p className="text-xl font-bold text-indigo-900 mt-0.5">
            {notifications.filter((n) => n.type.includes("LAB") || n.type.includes("PRESCRIPTION")).length}
          </p>
        </Card>
        <Card className="p-3.5 border-emerald-200 bg-emerald-50/40">
          <span className="text-[11px] text-emerald-700 uppercase font-sans font-bold block">Financial & Queue</span>
          <p className="text-xl font-bold text-emerald-900 mt-0.5">
            {notifications.filter((n) => n.type.includes("PAYMENT") || n.type.includes("WAITING")).length}
          </p>
        </Card>
      </div>

      {/* Filter Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {[
            { id: "ALL", label: "All Alerts" },
            { id: "LAB", label: "Laboratory" },
            { id: "PHARMACY", label: "Pharmacy" },
            { id: "VISITS", label: "Queue & Visits" },
            { id: "BILLING", label: "Billing & Cashier" },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveFilter(tab.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                activeFilter === tab.id
                  ? "bg-slate-900 text-white"
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setUnreadOnly(!unreadOnly)}
            className={`text-xs font-bold px-3 py-1.5 rounded-lg border transition-colors ${
              unreadOnly
                ? "bg-rose-50 border-rose-300 text-rose-800 font-bold"
                : "border-slate-200 text-slate-600 hover:bg-slate-50"
            }`}
          >
            {unreadOnly ? "Showing Unread Only" : "Show Unread Only"}
          </button>
        </div>
      </div>

      {/* Notifications Stream */}
      {isLoading ? (
        <div className="py-20 text-center space-y-2">
          <RefreshCw className="h-7 w-7 text-teal-600 animate-spin mx-auto" />
          <p className="text-xs text-slate-400">Loading hospital alerts...</p>
        </div>
      ) : filteredNotifications.length === 0 ? (
        <Card className="p-12 text-center border-dashed border-slate-200">
          <div className="h-12 w-12 rounded-full bg-slate-50 flex items-center justify-center mx-auto text-slate-400 mb-3">
            <Sparkles className="h-6 w-6" />
          </div>
          <h3 className="text-sm font-bold text-slate-800">No notifications in this category</h3>
          <p className="text-xs text-slate-400 mt-1 max-w-sm mx-auto">
            You&apos;re completely up to date. You will receive notifications when new lab requests, prescriptions, or patient events arrive.
          </p>
        </Card>
      ) : (
        <div className="space-y-2.5">
          {filteredNotifications.map((n) => {
            const config = TYPE_CONFIG[n.type] || TYPE_CONFIG.INFO;
            const Icon = config.icon;

            return (
              <Card
                key={n.id}
                className={`p-4 border transition-all ${
                  !n.read
                    ? "bg-white border-teal-300 shadow-sm ring-1 ring-teal-200/50"
                    : "bg-slate-50/50 border-slate-200 opacity-80 hover:opacity-100"
                }`}
              >
                <div className="flex items-start gap-3.5">
                  <div className={`h-10 w-10 rounded-xl border flex items-center justify-center shrink-0 ${config.color}`}>
                    <Icon className="h-5 w-5" />
                  </div>

                  <div className="flex-1 min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold text-slate-900">{n.title}</span>
                        <Badge className={`text-[10px] font-semibold px-1.5 py-0 ${config.badge}`}>
                          {config.label}
                        </Badge>
                        {!n.read && (
                          <span className="h-2 w-2 rounded-full bg-rose-500 shrink-0" title="Unread" />
                        )}
                      </div>
                      <span className="text-[11px] text-slate-400 font-mono">
                        {formatDate(n.createdAt)}
                      </span>
                    </div>

                    <p className="text-xs text-slate-700 leading-relaxed">{n.message}</p>

                    <div className="flex items-center justify-between pt-1 text-xs">
                      {n.link ? (
                        <Link
                          href={n.link}
                          className="text-xs text-teal-700 hover:text-teal-900 font-bold flex items-center gap-1 group"
                        >
                          Open record <ExternalLink className="h-3 w-3 group-hover:translate-x-0.5 transition-transform" />
                        </Link>
                      ) : (
                        <span />
                      )}

                      {!n.read ? (
                        <button
                          type="button"
                          onClick={() => handleMarkRead(n.id)}
                          className="text-[11px] text-slate-500 hover:text-slate-900 font-semibold flex items-center gap-1 px-2 py-0.5 rounded border border-slate-200 hover:bg-slate-100"
                        >
                          <Check className="h-3 w-3" /> Mark as read
                        </button>
                      ) : (
                        <span className="text-[10px] text-slate-400 font-mono">Read</span>
                      )}
                    </div>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
