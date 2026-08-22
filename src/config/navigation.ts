import { NavigationItem } from "@/types";

export interface NavGroup {
  category: string;
  items: NavigationItem[];
}

export const navigationConfig: NavGroup[] = [
  {
    category: "Overview",
    items: [
      {
        title: "Dashboard",
        href: "/dashboard",
        icon: "LayoutDashboard",
        category: "System",
        isImplemented: true,
      },
    ],
  },
  {
    category: "Clinical Care",
    items: [
      {
        title: "Patients",
        href: "/patients",
        icon: "Users",
        badge: "Core",
        category: "Clinical",
        isImplemented: true,
      },
      {
        title: "Visits & Admissions",
        href: "/visits",
        icon: "Stethoscope",
        category: "Clinical",
        isImplemented: true,
      },
      {
        title: "Consultations",
        href: "/consultations",
        icon: "UserCheck",
        category: "Clinical",
        isImplemented: false,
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
        category: "Diagnostics & Pharmacy",
        isImplemented: false,
      },
      {
        title: "Pharmacy",
        href: "/pharmacy",
        icon: "Pill",
        category: "Diagnostics & Pharmacy",
        isImplemented: false,
      },
      {
        title: "Radiology & Imaging",
        href: "/radiology",
        icon: "ScanLine",
        category: "Diagnostics & Pharmacy",
        isImplemented: false,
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
        category: "Administrative",
        isImplemented: true,
      },
      {
        title: "Staff Directory",
        href: "/staff",
        icon: "UserCog",
        category: "Administrative",
        isImplemented: true,
      },
      {
        title: "Hospital Profile",
        href: "/hospital",
        icon: "Hospital",
        category: "Administrative",
        isImplemented: true,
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
        category: "Financial",
        isImplemented: false,
      },
      {
        title: "Payments",
        href: "/payments",
        icon: "CreditCard",
        category: "Financial",
        isImplemented: false,
      },
    ],
  },
  {
    category: "Analytics & System",
    items: [
      {
        title: "Reports & Analytics",
        href: "/reports",
        icon: "BarChart3",
        category: "System",
        isImplemented: false,
      },
      {
        title: "Notifications",
        href: "/notifications",
        icon: "Bell",
        category: "System",
        isImplemented: false,
      },
      {
        title: "Audit Trail",
        href: "/audit-logs",
        icon: "ShieldAlert",
        category: "System",
        isImplemented: true,
      },
      {
        title: "Settings",
        href: "/settings",
        icon: "Settings",
        category: "System",
        isImplemented: false,
      },
    ],
  },
];
