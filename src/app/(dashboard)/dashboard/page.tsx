/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import React, { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import {
  Users, UserCheck, Stethoscope, FlaskConical, DollarSign,
  TrendingDown, Clock, RefreshCw, ExternalLink, ArrowRight,
  Pill, Receipt, Building2, Bell,
} from "lucide-react";
import {
  AreaChart, Area, BarChart, Bar, PieChart, Pie, Cell,
  XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend
} from "recharts";
import { LoadingSpinner } from "@/components/shared/ui-primitives";
import { cn } from "@/lib/utils";

const CHART_COLORS = ["#0d9488", "#3b82f6", "#8b5cf6", "#f59e0b", "#10b981"];

// ─── Role-specific Quick Actions ─────────────────────────────────────────────

const ROLE_QUICK_ACTIONS: Record<string, { label: string; href: string; icon: React.ReactNode; color: string }[]> = {
  RECEPTIONIST: [
    { label: "Register Patient", href: "/patients", icon: <Users className="h-5 w-5" />, color: "bg-teal-50 text-teal-700 border-teal-200" },
    { label: "New Visit", href: "/visits", icon: <Stethoscope className="h-5 w-5" />, color: "bg-blue-50 text-blue-700 border-blue-200" },
    { label: "Patient Queue", href: "/visits?view=queue", icon: <Clock className="h-5 w-5" />, color: "bg-amber-50 text-amber-700 border-amber-200" },
    { label: "Notifications", href: "/notifications", icon: <Bell className="h-5 w-5" />, color: "bg-rose-50 text-rose-700 border-rose-200" },
  ],
  DOCTOR: [
    { label: "My Queue", href: "/visits", icon: <Clock className="h-5 w-5" />, color: "bg-amber-50 text-amber-700 border-amber-200" },
    { label: "Active Consultations", href: "/consultations", icon: <UserCheck className="h-5 w-5" />, color: "bg-blue-50 text-blue-700 border-blue-200" },
    { label: "Lab Results", href: "/laboratory", icon: <FlaskConical className="h-5 w-5" />, color: "bg-indigo-50 text-indigo-700 border-indigo-200" },
    { label: "Patients", href: "/patients", icon: <Users className="h-5 w-5" />, color: "bg-teal-50 text-teal-700 border-teal-200" },
  ],
  NURSE: [
    { label: "Patient Queue", href: "/visits", icon: <Clock className="h-5 w-5" />, color: "bg-amber-50 text-amber-700 border-amber-200" },
    { label: "Patients", href: "/patients", icon: <Users className="h-5 w-5" />, color: "bg-teal-50 text-teal-700 border-teal-200" },
    { label: "Consultations", href: "/consultations", icon: <UserCheck className="h-5 w-5" />, color: "bg-blue-50 text-blue-700 border-blue-200" },
    { label: "Notifications", href: "/notifications", icon: <Bell className="h-5 w-5" />, color: "bg-rose-50 text-rose-700 border-rose-200" },
  ],
  LAB_TECHNICIAN: [
    { label: "Lab Workstation", href: "/laboratory", icon: <FlaskConical className="h-5 w-5" />, color: "bg-indigo-50 text-indigo-700 border-indigo-200" },
    { label: "Pending Orders", href: "/laboratory?tab=PENDING_OR_REQUESTED", icon: <Clock className="h-5 w-5" />, color: "bg-amber-50 text-amber-700 border-amber-200" },
    { label: "Patient Records", href: "/patients", icon: <Users className="h-5 w-5" />, color: "bg-teal-50 text-teal-700 border-teal-200" },
    { label: "Notifications", href: "/notifications", icon: <Bell className="h-5 w-5" />, color: "bg-rose-50 text-rose-700 border-rose-200" },
  ],
  PHARMACIST: [
    { label: "Pharmacy Queue", href: "/pharmacy", icon: <Pill className="h-5 w-5" />, color: "bg-purple-50 text-purple-700 border-purple-200" },
    { label: "Pending Rx", href: "/pharmacy?status=REQUESTED", icon: <Clock className="h-5 w-5" />, color: "bg-amber-50 text-amber-700 border-amber-200" },
    { label: "Patients", href: "/patients", icon: <Users className="h-5 w-5" />, color: "bg-teal-50 text-teal-700 border-teal-200" },
    { label: "Notifications", href: "/notifications", icon: <Bell className="h-5 w-5" />, color: "bg-rose-50 text-rose-700 border-rose-200" },
  ],
  ACCOUNTANT: [
    { label: "Billing Ledger", href: "/billing", icon: <Receipt className="h-5 w-5" />, color: "bg-emerald-50 text-emerald-700 border-emerald-200" },
    { label: "Payments", href: "/payments", icon: <DollarSign className="h-5 w-5" />, color: "bg-teal-50 text-teal-700 border-teal-200" },
    { label: "Outstanding Debt", href: "/billing?status=PARTIALLY_PAID", icon: <TrendingDown className="h-5 w-5" />, color: "bg-rose-50 text-rose-700 border-rose-200" },
    { label: "Reports", href: "/reports", icon: <ExternalLink className="h-5 w-5" />, color: "bg-blue-50 text-blue-700 border-blue-200" },
  ],
  CASHIER: [
    { label: "Record Payment", href: "/billing", icon: <DollarSign className="h-5 w-5" />, color: "bg-emerald-50 text-emerald-700 border-emerald-200" },
    { label: "Billing Ledger", href: "/billing", icon: <Receipt className="h-5 w-5" />, color: "bg-teal-50 text-teal-700 border-teal-200" },
    { label: "Payment History", href: "/payments", icon: <Clock className="h-5 w-5" />, color: "bg-blue-50 text-blue-700 border-blue-200" },
    { label: "Notifications", href: "/notifications", icon: <Bell className="h-5 w-5" />, color: "bg-rose-50 text-rose-700 border-rose-200" },
  ],
  DEPARTMENT_MANAGER: [
    { label: "Departments", href: "/departments", icon: <Building2 className="h-5 w-5" />, color: "bg-slate-50 text-slate-700 border-slate-200" },
    { label: "Staff Directory", href: "/staff", icon: <Users className="h-5 w-5" />, color: "bg-teal-50 text-teal-700 border-teal-200" },
    { label: "Lab Workstation", href: "/laboratory", icon: <FlaskConical className="h-5 w-5" />, color: "bg-indigo-50 text-indigo-700 border-indigo-200" },
    { label: "Reports", href: "/reports", icon: <ExternalLink className="h-5 w-5" />, color: "bg-blue-50 text-blue-700 border-blue-200" },
  ],
};

// ─── Component ────────────────────────────────────────────────────────────────

export default function HospitalDashboardPage() {
  const [data, setData] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [userRole, setUserRole] = useState<string>("HOSPITAL_ADMIN");
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);

  const loadDashboard = useCallback(async () => {
    setIsLoading(true);
    try {
      const [dashRes, meRes] = await Promise.all([
        fetch("/api/v1/dashboard/stats"),
        fetch("/api/auth/me"),
      ]);
      const dashJson = await dashRes.json();
      const meJson = await meRes.json();
      if (dashJson.success) {
        setData(dashJson.data);
        setLastUpdated(new Date());
      }
      if (meJson.success) {
        setUserRole(meJson.data.role);
      }
    } catch {
      // Silently fail — page still renders
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  if (isLoading || !data) {
    return (
      <div className="flex flex-col items-center justify-center py-32 gap-3">
        <LoadingSpinner size="lg" label="Loading hospital operations data..." />
        <p className="text-xs text-slate-400">Compiling patient queues, clinical encounters, and financial data</p>
      </div>
    );
  }

  const { metrics, visualizations, sections } = data;
  const quickActions = ROLE_QUICK_ACTIONS[userRole] || ROLE_QUICK_ACTIONS.HOSPITAL_ADMIN || [];

  return (
    <div className="space-y-6 max-w-[1400px]">
      {/* ── Page Header ── */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <div className="flex items-center gap-2.5 flex-wrap">
            <h1 className="text-xl font-bold text-slate-900">Hospital Operations Dashboard</h1>
            <Badge className="bg-teal-700 text-white font-semibold text-[10px] px-2">Live</Badge>
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            Real-time clinical volumes, triage queues, and revenue overview
            {lastUpdated && (
              <span className="ml-2 text-slate-400">
                · Updated {lastUpdated.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
              </span>
            )}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={loadDashboard} className="text-xs gap-1.5 h-8">
            <RefreshCw className="h-3.5 w-3.5" />
            Refresh
          </Button>
          <Link href="/reports">
            <Button size="sm" className="bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold gap-1.5 h-8">
              <ExternalLink className="h-3.5 w-3.5" />
              Reports
            </Button>
          </Link>
        </div>
      </div>

      {/* ── Role-Specific Quick Actions ── */}
      {quickActions.length > 0 && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {quickActions.map((action) => (
            <Link key={action.href} href={action.href}>
              <div className={cn(
                "flex items-center gap-3 rounded-xl border p-3.5 transition-all hover:shadow-sm hover:-translate-y-0.5 cursor-pointer group",
                action.color
              )}>
                <div className="shrink-0">{action.icon}</div>
                <div className="flex-1 min-w-0">
                  <span className="text-[13px] font-semibold leading-tight line-clamp-1">{action.label}</span>
                </div>
                <ArrowRight className="h-3.5 w-3.5 opacity-50 group-hover:opacity-100 transition-opacity shrink-0" />
              </div>
            </Link>
          ))}
        </div>
      )}

      {/* ── KPI Metrics Strip ── */}
      <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-7 gap-3">
        <MetricCard
          label="Total Patients"
          value={metrics.totalPatients}
          sub="Registered records"
          icon={<Users className="h-4 w-4" />}
          color="text-slate-500"
        />
        <MetricCard
          label="Today's Patients"
          value={metrics.todayPatients}
          sub={`${metrics.todayVisits} visits · ${metrics.todayRegistrations} new`}
          icon={<UserCheck className="h-4 w-4" />}
          color="text-teal-600"
          accent="teal"
        />
        <MetricCard
          label="Consultations"
          value={metrics.consultationsToday}
          sub="Today's encounters"
          icon={<Stethoscope className="h-4 w-4" />}
          color="text-blue-600"
          accent="blue"
        />
        <MetricCard
          label="Lab Tests"
          value={metrics.totalLabTests}
          sub={`${metrics.pendingLabs} in progress`}
          icon={<FlaskConical className="h-4 w-4" />}
          color="text-indigo-600"
          accent="indigo"
        />
        <MetricCard
          label="Today's Revenue"
          value={`$${(metrics.todayRevenue || 0).toLocaleString()}`}
          sub={`$${(metrics.totalCollectedRevenue || 0).toLocaleString()} total`}
          icon={<DollarSign className="h-4 w-4" />}
          color="text-emerald-600"
          accent="emerald"
        />
        <MetricCard
          label="Outstanding"
          value={`$${(metrics.outstandingDebt || 0).toLocaleString()}`}
          sub="Unsettled balances"
          icon={<TrendingDown className="h-4 w-4" />}
          color="text-rose-600"
          accent="rose"
        />
        <MetricCard
          label="Pending Queue"
          value={metrics.totalPendingRequests}
          sub={`${metrics.waitingVisits} waiting · ${metrics.pendingPrescriptions} Rx`}
          icon={<Clock className="h-4 w-4" />}
          color="text-amber-600"
          accent="amber"
        />
      </div>

      {/* ── Charts ── */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Revenue Trend */}
        <Card className="lg:col-span-2 border-slate-200 shadow-none">
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <div>
                <CardTitle className="text-sm font-semibold text-slate-900">Revenue & Collections Trend</CardTitle>
                <CardDescription className="text-xs">Daily collections over the last 7 operating days</CardDescription>
              </div>
              <Badge className="bg-emerald-100 text-emerald-800 text-[10px] font-mono">Cash Flow</Badge>
            </div>
          </CardHeader>
          <CardContent className="pt-0">
            <div className="h-52 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={visualizations.revenueTrend} margin={{ top: 5, right: 5, left: -25, bottom: 0 }}>
                  <defs>
                    <linearGradient id="colorRevenue" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#0d9488" stopOpacity={0.35} />
                      <stop offset="95%" stopColor="#0d9488" stopOpacity={0.0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                  <XAxis dataKey="date" tick={{ fontSize: 10, fill: "#94a3b8" }} />
                  <YAxis tick={{ fontSize: 10, fill: "#94a3b8" }} />
                  <Tooltip
                    contentStyle={{ backgroundColor: "#0f172a", borderRadius: "8px", color: "#fff", fontSize: "11px", border: "none" }}
                    formatter={(val: any) => [`$${Number(val).toLocaleString()}`, "Collected"]}
                  />
                  <Area type="monotone" dataKey="collections" stroke="#0d9488" strokeWidth={2} fillOpacity={1} fill="url(#colorRevenue)" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        {/* Payment Methods */}
        <Card className="border-slate-200 shadow-none">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-semibold text-slate-900">Payment Methods</CardTitle>
            <CardDescription className="text-xs">Settlement channel breakdown</CardDescription>
          </CardHeader>
          <CardContent className="pt-0">
            <div className="h-52 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={visualizations.paymentMethods}
                    cx="50%"
                    cy="50%"
                    innerRadius={45}
                    outerRadius={72}
                    paddingAngle={3}
                    dataKey="value"
                  >
                    {visualizations.paymentMethods.map((_: any, index: number) => (
                      <Cell key={`cell-${index}`} fill={CHART_COLORS[index % CHART_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={{ backgroundColor: "#0f172a", borderRadius: "8px", color: "#fff", fontSize: "11px", border: "none" }}
                    formatter={(val: any) => [`$${Number(val).toLocaleString()}`, "Amount"]}
                  />
                  <Legend iconType="circle" wrapperStyle={{ fontSize: "11px" }} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Department Volumes */}
      <Card className="border-slate-200 shadow-none">
        <CardHeader className="pb-2">
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="text-sm font-semibold text-slate-900">Department Patient Volumes</CardTitle>
              <CardDescription className="text-xs">Comparative visits per hospital department</CardDescription>
            </div>
            <Link href="/departments" className="text-xs text-teal-700 font-semibold hover:underline flex items-center gap-1">
              Manage <ArrowRight className="h-3 w-3" />
            </Link>
          </div>
        </CardHeader>
        <CardContent className="pt-0">
          <div className="h-48 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={visualizations.departmentVolumes} margin={{ top: 5, right: 5, left: -25, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                <XAxis dataKey="name" tick={{ fontSize: 10, fill: "#94a3b8" }} />
                <YAxis tick={{ fontSize: 10, fill: "#94a3b8" }} />
                <Tooltip
                  contentStyle={{ backgroundColor: "#0f172a", borderRadius: "8px", color: "#fff", fontSize: "11px", border: "none" }}
                  formatter={(val: any, name: any) => [val, name === "visits" ? "Patient Visits" : "Staff"]}
                />
                <Legend iconType="circle" wrapperStyle={{ fontSize: "11px" }} />
                <Bar dataKey="visits" fill="#0d9488" radius={[4, 4, 0, 0]} name="Patient Visits" />
                <Bar dataKey="staff" fill="#cbd5e1" radius={[4, 4, 0, 0]} name="Assigned Staff" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </CardContent>
      </Card>

      {/* ── Operational Sections ── */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Recent Patient Activity */}
        <Card className="border-slate-200 shadow-none">
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <CardTitle className="text-sm font-semibold text-slate-900">Recent Patient Encounters</CardTitle>
              <Link href="/visits" className="text-xs text-teal-700 font-semibold hover:underline flex items-center gap-1">
                All <ArrowRight className="h-3 w-3" />
              </Link>
            </div>
          </CardHeader>
          <CardContent className="pt-0">
            <div className="divide-y divide-slate-100 text-xs max-h-64 overflow-y-auto scrollbar-thin">
              {sections.recentPatientActivity.length === 0 ? (
                <p className="py-8 text-center text-slate-400 italic text-xs">No patient activity today</p>
              ) : (
                sections.recentPatientActivity.map((v: any) => (
                  <div key={v.id} className="py-2.5 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <strong className="text-slate-900 text-[12px]">{v.patientName}</strong>
                        {v.queueNumber && (
                          <span className="font-mono text-[10px] font-bold text-teal-700 bg-teal-50 px-1.5 rounded shrink-0">
                            {v.queueNumber}
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-slate-500 truncate">{v.department} · {v.doctor}</p>
                    </div>
                    <StatusBadge status={v.status} className="shrink-0" />
                  </div>
                ))
              )}
            </div>
          </CardContent>
        </Card>

        {/* Pending Requests */}
        <Card className="border-slate-200 shadow-none">
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <CardTitle className="text-sm font-semibold text-slate-900">Pending Requests</CardTitle>
              <span className="text-[10px] font-bold text-amber-800 bg-amber-100 px-2 py-0.5 rounded-full">
                Action Required
              </span>
            </div>
          </CardHeader>
          <CardContent className="pt-0 space-y-3">
            <div>
              <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1.5">
                Lab Orders ({sections.pendingRequests.labs.length})
              </p>
              <div className="space-y-1.5 max-h-28 overflow-y-auto scrollbar-thin">
                {sections.pendingRequests.labs.length === 0 ? (
                  <p className="text-[11px] text-slate-400 italic">No pending lab orders</p>
                ) : (
                  sections.pendingRequests.labs.map((l: any) => (
                    <div key={l.id} className="flex items-center justify-between text-xs">
                      <div>
                        <span className="font-semibold text-slate-800 block">{l.testName}</span>
                        <span className="text-[10px] text-slate-400">{l.patientName}</span>
                      </div>
                      <Link href="/laboratory">
                        <Button size="sm" variant="outline" className="h-6 text-[10px] px-2 text-indigo-700 border-indigo-200 hover:bg-indigo-50">
                          Process
                        </Button>
                      </Link>
                    </div>
                  ))
                )}
              </div>
            </div>

            <div className="pt-2.5 border-t border-slate-100">
              <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1.5">
                Prescriptions ({sections.pendingRequests.prescriptions.length})
              </p>
              <div className="space-y-1.5 max-h-28 overflow-y-auto scrollbar-thin">
                {sections.pendingRequests.prescriptions.length === 0 ? (
                  <p className="text-[11px] text-slate-400 italic">No pending prescriptions</p>
                ) : (
                  sections.pendingRequests.prescriptions.map((rx: any) => (
                    <div key={rx.id} className="flex items-center justify-between text-xs">
                      <div>
                        <span className="font-semibold text-slate-800 block">{rx.patientName}</span>
                        <span className="text-[10px] text-slate-400">{rx.itemCount} items · Dr. {rx.doctor}</span>
                      </div>
                      <Link href="/pharmacy">
                        <Button size="sm" variant="outline" className="h-6 text-[10px] px-2 text-purple-700 border-purple-200 hover:bg-purple-50">
                          Dispense
                        </Button>
                      </Link>
                    </div>
                  ))
                )}
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Staff Activity */}
        <Card className="border-slate-200 shadow-none">
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <CardTitle className="text-sm font-semibold text-slate-900">On-Duty Staff</CardTitle>
              <Link href="/staff" className="text-xs text-teal-700 font-semibold hover:underline flex items-center gap-1">
                Roster <ArrowRight className="h-3 w-3" />
              </Link>
            </div>
          </CardHeader>
          <CardContent className="pt-0">
            <div className="divide-y divide-slate-100 text-xs max-h-64 overflow-y-auto scrollbar-thin">
              {sections.staffActivity.length === 0 ? (
                <p className="py-8 text-center text-slate-400 italic text-xs">No staff data available</p>
              ) : (
                sections.staffActivity.map((s: any) => (
                  <div key={s.id} className="py-2 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <strong className="text-[12px] text-slate-900 block truncate">{s.fullName}</strong>
                      <span className="text-[11px] text-slate-500 font-mono">
                        {s.role.replace(/_/g, " ")} · {s.department}
                      </span>
                    </div>
                    <span className="text-[10px] font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full shrink-0">
                      Active
                    </span>
                  </div>
                ))
              )}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

// ─── Metric Card ──────────────────────────────────────────────────────────────

import { StatusBadge } from "@/components/shared/status-badge";

function MetricCard({
  label, value, sub, icon, color, accent,
}: {
  label: string;
  value: string | number;
  sub?: string;
  icon: React.ReactNode;
  color?: string;
  accent?: string;
}) {
  const accentBg = accent ? `bg-${accent}-50/60 border-${accent}-200` : "bg-white border-slate-200";
  const accentText = accent ? `text-${accent}-700` : "text-slate-400";

  return (
    <div className={cn("rounded-xl border p-3.5 hover:shadow-sm transition-shadow", accentBg)}>
      <div className="flex items-center justify-between mb-1.5">
        <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">{label}</span>
        <span className={cn("h-4 w-4", color)}>{icon}</span>
      </div>
      <p className={cn("text-xl font-black font-mono tracking-tight", color || "text-slate-900")}>{value}</p>
      {sub && <p className={cn("text-[10px] font-medium mt-0.5", accentText)}>{sub}</p>}
    </div>
  );
}
