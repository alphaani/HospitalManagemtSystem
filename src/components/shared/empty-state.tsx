import React from "react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { FileX2, Inbox, Search, ShieldOff } from "lucide-react";

interface EmptyStateProps {
  title: string;
  description?: string;
  icon?: "empty" | "search" | "error" | "forbidden";
  action?: {
    label: string;
    onClick: () => void;
  };
  className?: string;
}

export function EmptyState({
  title,
  description,
  icon = "empty",
  action,
  className,
}: EmptyStateProps) {
  const Icon = {
    empty: Inbox,
    search: Search,
    error: FileX2,
    forbidden: ShieldOff,
  }[icon];

  return (
    <div className={cn("flex flex-col items-center justify-center py-16 px-4 text-center", className)}>
      <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-100 mb-4">
        <Icon className="h-7 w-7 text-slate-400" />
      </div>
      <h3 className="text-base font-semibold text-slate-800 mb-1">{title}</h3>
      {description && (
        <p className="text-sm text-slate-500 max-w-xs mb-5">{description}</p>
      )}
      {action && (
        <Button size="sm" onClick={action.onClick}>
          {action.label}
        </Button>
      )}
    </div>
  );
}
