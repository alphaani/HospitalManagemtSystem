"use client";

import React from "react";
import Link from "next/link";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { StatusBadge } from "@/components/shared/status-badge";
import { calculateAge, formatDate } from "@/lib/utils";
import {
  Play, CheckCircle2, ArrowRight, XCircle,
  Phone, Stethoscope, Clock, AlertTriangle, Eye
} from "lucide-react";

export interface QueueItemData {
  id: string;
  queueNumber: string;
  visitDate: Date | string;
  status: "WAITING" | "IN_PROGRESS" | "COMPLETED" | "REFERRED" | "CANCELLED" | string;
  priority: "NORMAL" | "URGENT" | "EMERGENCY" | string;
  complaint: string | null;
  symptoms: string | null;
  diagnosis: string | null;
  treatment: string | null;
  prescription: string | null;
  notes: string | null;
  startedAt: Date | string | null;
  completedAt: Date | string | null;
  patient: {
    id: string;
    patientId: string;
    fullName: string;
    gender: string;
    dateOfBirth: Date | string;
    phone: string;
  };
  doctor: {
    id: string;
    staffId: string;
    fullName: string;
    professionalRole: string;
  } | null;
  department: {
    id: string;
    name: string;
  } | null;
}

interface DepartmentQueueCardProps {
  item: QueueItemData;
  onStart: (visitId: string) => void;
  onOpenComplete: (item: QueueItemData) => void;
  onOpenRefer: (item: QueueItemData) => void;
  onOpenCancel: (item: QueueItemData) => void;
  isProcessing?: boolean;
}

function getPriorityBadge(priority: string) {
  switch (priority) {
    case "EMERGENCY":
      return (
        <Badge className="bg-rose-600 text-white hover:bg-rose-700 text-[10px] uppercase tracking-wider font-bold animate-pulse">
          <AlertTriangle className="h-3 w-3 mr-1" /> Emergency
        </Badge>
      );
    case "URGENT":
      return (
        <Badge className="bg-amber-500 text-white hover:bg-amber-600 text-[10px] uppercase tracking-wider font-bold">
          Urgent
        </Badge>
      );
    case "NORMAL":
    default:
      return (
        <Badge variant="outline" className="text-[10px] text-slate-500 border-slate-200">
          Standard
        </Badge>
      );
  }
}

export function DepartmentQueueCard({
  item,
  onStart,
  onOpenComplete,
  onOpenRefer,
  onOpenCancel,
  isProcessing = false,
}: DepartmentQueueCardProps) {
  const isWaiting = item.status === "WAITING";
  const isInProgress = item.status === "IN_PROGRESS";

  return (
    <Card
      className={`border transition-all hover:shadow-md ${
        item.priority === "EMERGENCY"
          ? "border-rose-300 bg-rose-50/20 shadow-rose-100"
          : isInProgress
          ? "border-blue-300 bg-blue-50/20 shadow-blue-100"
          : "border-slate-200 bg-white"
      }`}
    >
      <CardContent className="pt-4 pb-4">
        {/* Top Queue Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <div className="flex items-center gap-2">
            <span className="font-mono text-base font-black px-2.5 py-0.5 rounded-lg bg-slate-900 text-white shadow-sm">
              {item.queueNumber}
            </span>
            {getPriorityBadge(item.priority)}
            <StatusBadge status={item.status} />
          </div>

          <div className="flex items-center gap-1.5 text-xs text-slate-400 font-mono">
            <Clock className="h-3.5 w-3.5" />
            {formatDate(item.visitDate)}
          </div>
        </div>

        {/* Patient Demographic Details */}
        <div className="flex items-start justify-between gap-4 mb-3">
          <div className="space-y-0.5 min-w-0">
            <div className="flex items-center gap-2">
              <Link
                href={`/patients/${item.patient.id}`}
                className="text-sm font-bold text-slate-900 hover:text-teal-700 hover:underline truncate"
              >
                {item.patient.fullName}
              </Link>
              <code className="text-xs font-mono font-bold bg-slate-100 text-slate-700 px-1.5 py-0.5 rounded border">
                {item.patient.patientId}
              </code>
            </div>

            <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500 pt-0.5">
              <span>{calculateAge(item.patient.dateOfBirth)} yrs · <span className="capitalize">{item.patient.gender.toLowerCase()}</span></span>
              <span className="flex items-center gap-1">
                <Phone className="h-3 w-3 text-slate-400" />
                {item.patient.phone}
              </span>
            </div>
          </div>
        </div>

        {/* Clinical Presentation Strip */}
        {(item.complaint || item.symptoms) && (
          <div className="mb-3 p-2.5 rounded-lg bg-slate-50 border border-slate-100 text-xs space-y-1">
            {item.complaint && (
              <p className="text-slate-700">
                <strong className="text-slate-900">Complaint: </strong>
                {item.complaint}
              </p>
            )}
            {item.symptoms && (
              <p className="text-slate-600">
                <strong className="text-slate-700">Symptoms/Vitals: </strong>
                {item.symptoms}
              </p>
            )}
          </div>
        )}

        {/* Doctor Assignment Strip */}
        <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100 text-xs text-slate-500 mb-3">
          <div className="flex items-center gap-1.5">
            <Stethoscope className="h-3.5 w-3.5 text-teal-600" />
            <span>
              {item.doctor ? (
                <>Dr. <strong className="text-slate-700">{item.doctor.fullName}</strong></>
              ) : (
                <span className="text-slate-400 italic">Next available physician</span>
              )}
            </span>
          </div>

          {item.department && (
            <span className="text-[11px] font-medium text-slate-600 bg-slate-100 px-2 py-0.5 rounded">
              {item.department.name}
            </span>
          )}
        </div>

        {/* Action Buttons */}
        <div className="flex flex-wrap items-center gap-2 pt-1">
          {isWaiting && (
            <Button
              size="sm"
              disabled={isProcessing}
              className="flex-1 bg-teal-600 hover:bg-teal-700 text-white text-xs h-8 gap-1.5 shadow-sm"
              onClick={() => onStart(item.id)}
            >
              <Play className="h-3.5 w-3.5 fill-white" />
              Start Consultation
            </Button>
          )}

          {isInProgress && (
            <>
              <Button
                size="sm"
                disabled={isProcessing}
                className="flex-1 bg-emerald-600 hover:bg-emerald-700 text-white text-xs h-8 gap-1.5 shadow-sm"
                onClick={() => onOpenComplete(item)}
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                Complete & Discharge
              </Button>
              <Button
                size="sm"
                variant="outline"
                disabled={isProcessing}
                className="text-xs h-8 gap-1 border-indigo-200 text-indigo-700 bg-indigo-50 hover:bg-indigo-100"
                onClick={() => onOpenRefer(item)}
              >
                <ArrowRight className="h-3.5 w-3.5" />
                Refer
              </Button>
            </>
          )}

          <Link href={`/patients/${item.patient.id}`}>
            <Button size="sm" variant="ghost" className="h-8 text-xs text-slate-500 hover:text-teal-700">
              <Eye className="h-3.5 w-3.5" />
            </Button>
          </Link>

          {(isWaiting || isInProgress) && (
            <Button
              size="sm"
              variant="ghost"
              disabled={isProcessing}
              className="h-8 text-xs text-slate-400 hover:text-rose-600 hover:bg-rose-50"
              onClick={() => onOpenCancel(item)}
              title="Cancel visit"
            >
              <XCircle className="h-3.5 w-3.5" />
            </Button>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
