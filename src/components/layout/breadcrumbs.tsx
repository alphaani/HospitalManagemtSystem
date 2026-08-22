"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronRight, Home } from "lucide-react";

const PATH_LABELS: Record<string, string> = {
  dashboard: "Dashboard",
  patients: "Patients",
  visits: "Visits & Admissions",
  consultations: "Consultations",
  laboratory: "Laboratory",
  pharmacy: "Pharmacy",
  radiology: "Radiology & Imaging",
  departments: "Departments",
  staff: "Staff Directory",
  hospital: "Hospital Profile",
  billing: "Billing & Invoices",
  payments: "Payments",
  reports: "Reports & Analytics",
  notifications: "Notifications",
  "audit-logs": "Audit Trail",
  settings: "Settings",
  new: "New",
  edit: "Edit",
};

export function Breadcrumbs() {
  const pathname = usePathname();
  const segments = pathname.split("/").filter(Boolean);

  if (segments.length === 0) return null;

  return (
    <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-sm">
      <Link
        href="/dashboard"
        className="text-slate-400 hover:text-slate-600 transition-colors"
      >
        <Home className="h-3.5 w-3.5" />
      </Link>
      {segments.map((segment, idx) => {
        const href = "/" + segments.slice(0, idx + 1).join("/");
        const isLast = idx === segments.length - 1;
        const label = PATH_LABELS[segment] || segment.charAt(0).toUpperCase() + segment.slice(1);

        return (
          <span key={href} className="flex items-center gap-1.5">
            <ChevronRight className="h-3.5 w-3.5 text-slate-300" />
            {isLast ? (
              <span className="font-medium text-slate-700">{label}</span>
            ) : (
              <Link
                href={href}
                className="text-slate-400 hover:text-slate-600 transition-colors"
              >
                {label}
              </Link>
            )}
          </span>
        );
      })}
    </nav>
  );
}
