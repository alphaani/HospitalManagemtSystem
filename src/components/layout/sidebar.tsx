"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard, Users, Stethoscope, UserCheck, FlaskConical, Pill,
  ScanLine, Building2, UserCog, Hospital, Receipt, CreditCard, BarChart3,
  Bell, ShieldAlert, Settings, ChevronLeft, ChevronRight, Activity,
  FileText, ClipboardList,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

// ─── Icon Map ─────────────────────────────────────────────────────────────────

const iconMap: Record<string, React.ComponentType<{ className?: string }>> = {
  LayoutDashboard, Users, Stethoscope, UserCheck, FlaskConical, Pill,
  ScanLine, Building2, UserCog, Hospital, Receipt, CreditCard, BarChart3,
  Bell, ShieldAlert, Settings, Activity, FileText, ClipboardList,
};

// ─── Navigation Structure ─────────────────────────────────────────────────────

interface NavItem {
  title: string;
  href: string;
  icon: string;
  /** Roles that can see this item. Undefined = visible to all. */
  roles?: string[];
}

interface NavGroup {
  category: string;
  items: NavItem[];
}

const navGroups: NavGroup[] = [
  {
    category: "Overview",
    items: [
      { title: "Dashboard", href: "/dashboard", icon: "LayoutDashboard" },
    ],
  },
  {
    category: "Clinical Care",
    items: [
      {
        title: "Patients",
        href: "/patients",
        icon: "Users",
        roles: ["HOSPITAL_ADMIN", "DOCTOR", "NURSE", "RECEPTIONIST", "LAB_TECHNICIAN", "PHARMACIST", "ACCOUNTANT", "CASHIER", "DEPARTMENT_MANAGER"],
      },
      {
        title: "Visits & Queue",
        href: "/visits",
        icon: "Stethoscope",
        roles: ["HOSPITAL_ADMIN", "DOCTOR", "NURSE", "RECEPTIONIST", "DEPARTMENT_MANAGER"],
      },
      {
        title: "Consultations",
        href: "/consultations",
        icon: "UserCheck",
        roles: ["HOSPITAL_ADMIN", "DOCTOR", "NURSE", "DEPARTMENT_MANAGER"],
      },
    ],
  },
  {
    category: "Diagnostics & Pharmacy",
    items: [
      {
        title: "Laboratory",
        href: "/laboratory",
        icon: "FlaskConical",
        roles: ["HOSPITAL_ADMIN", "DOCTOR", "NURSE", "LAB_TECHNICIAN", "DEPARTMENT_MANAGER"],
      },
      {
        title: "Pharmacy",
        href: "/pharmacy",
        icon: "Pill",
        roles: ["HOSPITAL_ADMIN", "DOCTOR", "PHARMACIST", "DEPARTMENT_MANAGER"],
      },
    ],
  },
  {
    category: "Financials",
    items: [
      {
        title: "Billing & Invoices",
        href: "/billing",
        icon: "Receipt",
        roles: ["HOSPITAL_ADMIN", "ACCOUNTANT", "CASHIER"],
      },
      {
        title: "Payments",
        href: "/payments",
        icon: "CreditCard",
        roles: ["HOSPITAL_ADMIN", "ACCOUNTANT", "CASHIER"],
      },
    ],
  },
  {
    category: "Administration",
    items: [
      {
        title: "Departments",
        href: "/departments",
        icon: "Building2",
        roles: ["HOSPITAL_ADMIN", "DEPARTMENT_MANAGER"],
      },
      {
        title: "Staff Directory",
        href: "/staff",
        icon: "UserCog",
        roles: ["HOSPITAL_ADMIN", "DEPARTMENT_MANAGER"],
      },
      {
        title: "Hospital Profile",
        href: "/hospital",
        icon: "Hospital",
        roles: ["HOSPITAL_ADMIN"],
      },
    ],
  },
  {
    category: "Analytics & System",
    items: [
      {
        title: "Reports",
        href: "/reports",
        icon: "BarChart3",
        roles: ["HOSPITAL_ADMIN", "ACCOUNTANT", "DEPARTMENT_MANAGER"],
      },
      {
        title: "Documents",
        href: "/documents/report/all",
        icon: "FileText",
        roles: ["HOSPITAL_ADMIN", "ACCOUNTANT", "CASHIER"],
      },
      {
        title: "Notifications",
        href: "/notifications",
        icon: "Bell",
      },
      {
        title: "Audit Trail",
        href: "/audit-logs",
        icon: "ShieldAlert",
        roles: ["HOSPITAL_ADMIN"],
      },
    ],
  },
];

// ─── Component ────────────────────────────────────────────────────────────────

export function Sidebar() {
  const [collapsed, setCollapsed] = useState(false);
  const [userRole, setUserRole] = useState<string | null>(null);
  const pathname = usePathname();

  // Fetch current user role for role-based nav filtering
  useEffect(() => {
    fetch("/api/auth/me")
      .then((r) => r.json())
      .then((json) => {
        if (json.success) setUserRole(json.data.role);
      })
      .catch(() => null);
  }, []);

  const isVisible = (item: NavItem) => {
    if (!item.roles || !userRole) return true;
    return item.roles.includes(userRole);
  };

  const isActive = (href: string) =>
    pathname === href || pathname.startsWith(href + "/");

  return (
    <aside
      className={cn(
        "relative flex flex-col border-r border-slate-200 bg-white transition-all duration-300 ease-in-out flex-shrink-0 print:hidden",
        collapsed ? "w-[64px]" : "w-[240px]"
      )}
    >
      {/* ── Logo / Branding ── */}
      <div
        className={cn(
          "flex items-center border-b border-slate-100 px-4 h-[60px] gap-3",
          collapsed && "justify-center px-0"
        )}
      >
        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-teal-500 to-teal-700 shadow-sm">
          <Activity className="h-[18px] w-[18px] text-white" strokeWidth={2.5} />
        </div>
        {!collapsed && (
          <div className="min-w-0">
            <p className="text-[13px] font-bold text-slate-900 truncate leading-tight tracking-tight">
              HMS Platform
            </p>
            <p className="text-[10px] text-teal-600 font-medium truncate leading-tight">
              Healthcare Management
            </p>
          </div>
        )}
      </div>

      {/* ── Navigation ── */}
      <nav className="flex-1 overflow-y-auto py-3 px-2 space-y-0.5 scrollbar-thin">
        {navGroups.map((group) => {
          const visibleItems = group.items.filter(isVisible);
          if (visibleItems.length === 0) return null;

          return (
            <div key={group.category} className="mb-1">
              {!collapsed && (
                <p className="px-3 pt-2 pb-1 text-[9.5px] font-bold uppercase tracking-[0.08em] text-slate-400">
                  {group.category}
                </p>
              )}
              {collapsed && <div className="my-1.5 mx-2 border-t border-slate-100" />}

              <div className="space-y-0.5">
                {visibleItems.map((item) => {
                  const Icon = iconMap[item.icon];
                  const active = isActive(item.href);

                  const linkContent = (
                    <Link
                      href={item.href}
                      className={cn(
                        "group flex items-center gap-2.5 rounded-lg px-3 py-2 text-[13px] font-medium transition-all duration-100 outline-none focus-visible:ring-2 focus-visible:ring-teal-400",
                        active
                          ? "bg-teal-50 text-teal-700 shadow-sm"
                          : "text-slate-600 hover:bg-slate-50 hover:text-slate-900",
                        collapsed && "justify-center px-2"
                      )}
                    >
                      {Icon && (
                        <Icon
                          className={cn(
                            "h-4 w-4 shrink-0 transition-colors",
                            active
                              ? "text-teal-600"
                              : "text-slate-400 group-hover:text-slate-600"
                          )}
                        />
                      )}
                      {!collapsed && (
                        <span className="flex-1 truncate">{item.title}</span>
                      )}
                      {active && !collapsed && (
                        <span className="h-1.5 w-1.5 rounded-full bg-teal-500 shrink-0" />
                      )}
                    </Link>
                  );

                  return collapsed ? (
                    <Tooltip key={item.href}>
                      <TooltipTrigger asChild>{linkContent}</TooltipTrigger>
                      <TooltipContent side="right" className="text-xs font-medium">
                        {item.title}
                      </TooltipContent>
                    </Tooltip>
                  ) : (
                    <div key={item.href}>{linkContent}</div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </nav>

      {/* ── Collapse Toggle ── */}
      <button
        onClick={() => setCollapsed(!collapsed)}
        className="absolute -right-3 top-[72px] flex h-6 w-6 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-500 shadow-sm hover:bg-slate-50 hover:text-slate-800 hover:shadow-md transition-all z-10 focus-visible:ring-2 focus-visible:ring-teal-400 focus-visible:outline-none"
        aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
      >
        {collapsed ? (
          <ChevronRight className="h-3 w-3" />
        ) : (
          <ChevronLeft className="h-3 w-3" />
        )}
      </button>
    </aside>
  );
}
