import React from "react";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

export type StatusBadgeType =
  | "ACTIVE"
  | "INACTIVE"
  | "SUSPENDED"
  | "ON_LEAVE"
  | "TERMINATED"
  | "ARCHIVED"
  | "REGISTERED"
  | "TRIAGE"
  | "IN_CONSULTATION"
  | "ADMITTED"
  | "LAB_PENDING"
  | "PHARMACY_PENDING"
  | "DISCHARGED"
  | "CANCELLED"
  | "UNDER_MAINTENANCE"
  | string;

interface StatusBadgeProps {
  status: StatusBadgeType;
  className?: string;
}

export function StatusBadge({ status, className }: StatusBadgeProps) {
  const normalized = (status || "").toUpperCase();

  const getStatusVariant = () => {
    switch (normalized) {
      case "ACTIVE":
      case "DISCHARGED":
        return {
          variant: "success" as const,
          label: normalized === "ACTIVE" ? "Active" : "Discharged",
          dotColor: "bg-emerald-500",
        };
      case "ADMITTED":
      case "IN_CONSULTATION":
        return {
          variant: "info" as const,
          label: normalized === "ADMITTED" ? "Admitted" : "In Consultation",
          dotColor: "bg-sky-500",
        };
      case "TRIAGE":
      case "LAB_PENDING":
      case "PHARMACY_PENDING":
      case "ON_LEAVE":
        return {
          variant: "warning" as const,
          label:
            normalized === "TRIAGE"
              ? "Triage"
              : normalized === "LAB_PENDING"
              ? "Lab Pending"
              : normalized === "PHARMACY_PENDING"
              ? "Pharmacy Pending"
              : "On Leave",
          dotColor: "bg-amber-500",
        };
      case "INACTIVE":
      case "ARCHIVED":
      case "UNDER_MAINTENANCE":
        return {
          variant: "secondary" as const,
          label:
            normalized === "UNDER_MAINTENANCE"
              ? "Maintenance"
              : normalized === "ARCHIVED"
              ? "Archived"
              : "Inactive",
          dotColor: "bg-slate-400",
        };
      case "SUSPENDED":
      case "CANCELLED":
      case "TERMINATED":
        return {
          variant: "destructive" as const,
          label:
            normalized === "CANCELLED"
              ? "Cancelled"
              : normalized === "TERMINATED"
              ? "Terminated"
              : "Suspended",
          dotColor: "bg-rose-500",
        };
      case "REGISTERED":
      default:
        return {
          variant: "outline" as const,
          label: status ? status.replace(/_/g, " ") : "Unknown",
          dotColor: "bg-teal-500",
        };
    }
  };

  const config = getStatusVariant();

  return (
    <Badge
      variant={config.variant}
      className={cn(
        "inline-flex items-center gap-1.5 font-medium px-2.5 py-0.5 capitalize shadow-none border",
        className
      )}
    >
      <span className={cn("h-1.5 w-1.5 rounded-full", config.dotColor)} />
      {config.label}
    </Badge>
  );
}
