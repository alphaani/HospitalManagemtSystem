"use client";

import React from "react";
import { Badge } from "@/components/ui/badge";
import { StatusBadge } from "@/components/shared/status-badge";
import { formatDate } from "@/lib/utils";
import {
  UserPlus, Stethoscope, Activity, FileText, BedDouble,
  FlaskConical, Pill, Clock, Calendar
} from "lucide-react";

export interface TimelineEvent {
  id: string;
  type: "REGISTRATION" | "VISIT" | "TRIAGE" | "CONSULTATION" | "ADMISSION" | "LAB" | "PRESCRIPTION";
  title: string;
  description: string;
  date: Date | string;
  status?: string;
  authorName?: string;
  authorRole?: string;
  departmentName?: string;
  metadata?: Record<string, unknown>;
}

interface PatientTimelineProps {
  events: TimelineEvent[];
  className?: string;
}

function getEventIcon(type: TimelineEvent["type"]) {
  switch (type) {
    case "REGISTRATION":
      return <UserPlus className="h-4 w-4 text-teal-600" />;
    case "TRIAGE":
      return <Activity className="h-4 w-4 text-amber-600" />;
    case "CONSULTATION":
      return <Stethoscope className="h-4 w-4 text-blue-600" />;
    case "ADMISSION":
      return <BedDouble className="h-4 w-4 text-purple-600" />;
    case "LAB":
      return <FlaskConical className="h-4 w-4 text-rose-600" />;
    case "PRESCRIPTION":
      return <Pill className="h-4 w-4 text-emerald-600" />;
    case "VISIT":
    default:
      return <FileText className="h-4 w-4 text-slate-600" />;
  }
}

function getEventBg(type: TimelineEvent["type"]) {
  switch (type) {
    case "REGISTRATION":
      return "bg-teal-50 border-teal-200 text-teal-700";
    case "TRIAGE":
      return "bg-amber-50 border-amber-200 text-amber-700";
    case "CONSULTATION":
      return "bg-blue-50 border-blue-200 text-blue-700";
    case "ADMISSION":
      return "bg-purple-50 border-purple-200 text-purple-700";
    case "LAB":
      return "bg-rose-50 border-rose-200 text-rose-700";
    case "PRESCRIPTION":
      return "bg-emerald-50 border-emerald-200 text-emerald-700";
    case "VISIT":
    default:
      return "bg-slate-50 border-slate-200 text-slate-700";
  }
}

export function PatientTimeline({ events, className = "" }: PatientTimelineProps) {
  if (!events || events.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-12 text-center">
        <Clock className="h-10 w-10 text-slate-200 mb-2" />
        <p className="text-sm font-medium text-slate-600">No timeline events recorded</p>
        <p className="text-xs text-slate-400">Medical encounters will appear here in chronological order.</p>
      </div>
    );
  }

  return (
    <div className={`relative pl-6 space-y-6 before:absolute before:left-2.5 before:top-2 before:bottom-2 before:w-0.5 before:bg-slate-200 ${className}`}>
      {events.map((event, index) => (
        <div key={event.id || index} className="relative group">
          {/* Timeline Node Point */}
          <div
            className={`absolute -left-6 top-1 flex h-6 w-6 items-center justify-center rounded-full border bg-white shadow-sm transition-transform group-hover:scale-110 ${getEventBg(
              event.type
            )}`}
          >
            {getEventIcon(event.type)}
          </div>

          {/* Timeline Event Content */}
          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm transition-all hover:border-slate-300 hover:shadow-md">
            <div className="flex flex-wrap items-start justify-between gap-2 mb-1.5">
              <div className="flex items-center gap-2">
                <h4 className="text-sm font-semibold text-slate-900">{event.title}</h4>
                <Badge variant="outline" className={`text-[10px] font-medium uppercase tracking-wider ${getEventBg(event.type)}`}>
                  {event.type}
                </Badge>
              </div>
              <span className="text-xs text-slate-400 flex items-center gap-1 font-mono">
                <Calendar className="h-3 w-3" />
                {formatDate(event.date)}
              </span>
            </div>

            <p className="text-xs text-slate-600 leading-relaxed mb-3">
              {event.description}
            </p>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 text-xs">
              <div className="flex items-center gap-3 text-slate-500">
                {event.authorName && (
                  <span className="flex items-center gap-1 font-medium text-slate-700">
                    <Stethoscope className="h-3 w-3 text-teal-600" />
                    {event.authorName} {event.authorRole ? `(${event.authorRole})` : ""}
                  </span>
                )}
                {event.departmentName && (
                  <span className="text-slate-400">
                    Dept: <strong className="text-slate-600">{event.departmentName}</strong>
                  </span>
                )}
              </div>

              {event.status && (
                <StatusBadge status={event.status} />
              )}
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
