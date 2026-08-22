import React from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { LucideIcon, ArrowLeft, Clock, ShieldCheck, Sparkles } from "lucide-react";
import Link from "next/link";

interface ModulePlaceholderProps {
  title: string;
  moduleCode: string;
  category: string;
  description: string;
  plannedFeatures: string[];
  icon: LucideIcon;
}

export function ModulePlaceholder({
  title,
  moduleCode,
  category,
  description,
  plannedFeatures,
  icon: Icon,
}: ModulePlaceholderProps) {
  return (
    <div className="space-y-6 max-w-4xl">
      <div className="flex items-center gap-2 text-sm text-slate-500">
        <Link
          href="/dashboard"
          className="inline-flex items-center gap-1 text-slate-600 hover:text-teal-600 font-medium transition-colors"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Dashboard
        </Link>
      </div>

      <Card className="border-dashed border-2 border-slate-200 bg-gradient-to-b from-white to-slate-50/50">
        <CardContent className="p-8">
          <div className="flex items-start gap-5">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-teal-50 border border-teal-100 shrink-0">
              <Icon className="h-7 w-7 text-teal-600" />
            </div>
            <div className="space-y-2 flex-1">
              <div className="flex items-center gap-3 flex-wrap">
                <h1 className="text-2xl font-bold text-slate-900">{title}</h1>
                <Badge variant="outline" className="text-teal-700 bg-teal-50 border-teal-200">
                  {category}
                </Badge>
                <Badge variant="secondary" className="gap-1">
                  <Clock className="h-3 w-3" />
                  Phase 2 / Phase 3 Module
                </Badge>
              </div>
              <p className="text-sm text-slate-600 leading-relaxed max-w-2xl">
                {description}
              </p>
            </div>
          </div>

          <div className="mt-8 pt-6 border-t border-slate-200 grid sm:grid-cols-2 gap-6">
            <div>
              <h3 className="text-sm font-semibold text-slate-800 flex items-center gap-1.5 mb-3">
                <Sparkles className="h-4 w-4 text-amber-500" />
                Architecture & Security Ready
              </h3>
              <p className="text-xs text-slate-500 leading-relaxed">
                Database schema, multi-tenant isolation boundaries, role-based access permissions (<code className="bg-slate-100 px-1 py-0.5 rounded text-slate-700 font-mono text-[11px]">{moduleCode}.*</code>), and server-side data access layer are configured for this module.
              </p>
            </div>

            <div>
              <h3 className="text-sm font-semibold text-slate-800 flex items-center gap-1.5 mb-3">
                <ShieldCheck className="h-4 w-4 text-teal-600" />
                Planned Capabilities
              </h3>
              <ul className="space-y-1.5 text-xs text-slate-600">
                {plannedFeatures.map((feat, i) => (
                  <li key={i} className="flex items-center gap-2">
                    <span className="h-1.5 w-1.5 rounded-full bg-teal-500 shrink-0" />
                    {feat}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
