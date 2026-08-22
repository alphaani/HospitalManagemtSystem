"use client";

import React from "react";
import Link from "next/link";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { calculateAge, formatDate } from "@/lib/utils";
import {
  FlaskConical, CheckCircle2, TestTube2,
  Clock, Stethoscope, AlertTriangle, XCircle, Play,
  ExternalLink
} from "lucide-react";

export interface LabRequestData {
  id: string;
  testName: string;
  testCode: string | null;
  priority: "ROUTINE" | "URGENT" | "STAT" | string;
  status: "REQUESTED" | "ACCEPTED" | "SAMPLE_COLLECTED" | "PROCESSING" | "COMPLETED" | "CANCELLED" | string;
  clinicalNotes: string | null;
  sampleType: string | null;
  sampleCollectedAt: string | Date | null;
  sampleNotes: string | null;
  result: string | null;
  resultFlag: "NORMAL" | "ABNORMAL" | "CRITICAL" | string | null;
  technicianNotes: string | null;
  acceptedAt: string | Date | null;
  processedAt: string | Date | null;
  completedAt: string | Date | null;
  createdAt: string | Date;
  patient: {
    id: string;
    patientId: string;
    fullName: string;
    gender: string;
    dateOfBirth: string | Date;
    phone?: string;
  };
  requestedBy: {
    id: string;
    staffId: string;
    fullName: string;
    professionalRole: string;
    department?: { id: string; name: string } | null;
  };
  technician?: {
    id: string;
    staffId: string;
    fullName: string;
    professionalRole: string;
  } | null;
  consultation?: {
    id: string;
    visitId: string;
  } | null;
}

interface LabRequestCardProps {
  item: LabRequestData;
  onAccept: (id: string) => void;
  onOpenCollectSample: (item: LabRequestData) => void;
  onStartProcessing: (id: string) => void;
  onOpenEnterResult: (item: LabRequestData) => void;
  onOpenCancel: (item: LabRequestData) => void;
  isProcessing?: boolean;
}

function getPriorityBadge(priority: string) {
  switch (priority) {
    case "STAT":
      return (
        <Badge className="bg-rose-600 text-white font-bold text-[10px] uppercase tracking-wider animate-pulse">
          <AlertTriangle className="h-3 w-3 mr-1" /> STAT (Emergency)
        </Badge>
      );
    case "URGENT":
      return (
        <Badge className="bg-amber-500 text-white font-bold text-[10px] uppercase tracking-wider">
          Urgent
        </Badge>
      );
    case "ROUTINE":
    default:
      return (
        <Badge variant="outline" className="text-[10px] text-slate-500 border-slate-200">
          Routine
        </Badge>
      );
  }
}

function getStatusBadge(status: string) {
  switch (status) {
    case "REQUESTED":
    case "PENDING":
      return <Badge className="bg-amber-100 text-amber-800 border-amber-300">Pending Order</Badge>;
    case "ACCEPTED":
      return <Badge className="bg-blue-100 text-blue-800 border-blue-300">Accepted</Badge>;
    case "SAMPLE_COLLECTED":
    case "COLLECTED":
      return <Badge className="bg-purple-100 text-purple-800 border-purple-300">Specimen Collected</Badge>;
    case "PROCESSING":
    case "IN_PROGRESS":
      return <Badge className="bg-indigo-100 text-indigo-800 border-indigo-300 animate-pulse">Processing Analysis</Badge>;
    case "COMPLETED":
      return <Badge className="bg-emerald-600 text-white">Completed & Result Ready</Badge>;
    case "CANCELLED":
      return <Badge variant="destructive">Cancelled</Badge>;
    default:
      return <Badge variant="outline">{status}</Badge>;
  }
}

export function LabRequestCard({
  item,
  onAccept,
  onOpenCollectSample,
  onStartProcessing,
  onOpenEnterResult,
  onOpenCancel,
  isProcessing = false,
}: LabRequestCardProps) {
  const isRequested = item.status === "REQUESTED" || item.status === "PENDING";
  const isAccepted = item.status === "ACCEPTED";
  const isSampleCollected = item.status === "SAMPLE_COLLECTED" || item.status === "COLLECTED";
  const isProcessingStatus = item.status === "PROCESSING" || item.status === "IN_PROGRESS";
  const isCompleted = item.status === "COMPLETED";

  return (
    <Card
      className={`border transition-all hover:shadow-md ${
        item.priority === "STAT"
          ? "border-rose-300 bg-rose-50/20 shadow-rose-50"
          : isCompleted
          ? "border-emerald-200 bg-white"
          : isProcessingStatus
          ? "border-indigo-300 bg-indigo-50/20"
          : "border-slate-200 bg-white"
      }`}
    >
      <CardContent className="p-4 space-y-3">
        {/* Top bar: Priority, Status, and Timestamp */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
          <div className="flex items-center gap-2">
            {getPriorityBadge(item.priority)}
            {getStatusBadge(item.status)}
          </div>
          <span className="text-[11px] text-slate-400 font-mono flex items-center gap-1">
            <Clock className="h-3 w-3" />
            {formatDate(item.createdAt)}
          </span>
        </div>

        {/* Test Name & Code */}
        <div className="space-y-0.5">
          <div className="flex items-center gap-2">
            <FlaskConical className="h-4 w-4 text-teal-600 shrink-0" />
            <h3 className="font-bold text-sm text-slate-900">{item.testName}</h3>
            {item.testCode && (
              <code className="text-xs font-mono font-bold bg-slate-100 px-1.5 py-0.2 rounded border text-slate-700">
                {item.testCode}
              </code>
            )}
          </div>
        </div>

        {/* Authorized Patient Demographics */}
        <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-100 flex items-center justify-between text-xs">
          <div>
            <div className="flex items-center gap-2">
              <span className="font-bold text-slate-900">{item.patient.fullName}</span>
              <code className="text-[11px] font-mono text-teal-800 bg-white px-1.5 py-0.2 rounded border border-teal-200 font-bold">
                {item.patient.patientId}
              </code>
            </div>
            <p className="text-slate-500 text-[11px] mt-0.5">
              {calculateAge(item.patient.dateOfBirth)} yrs old • <span className="capitalize">{item.patient.gender.toLowerCase()}</span>
            </p>
          </div>

          <Link href={`/patients/${item.patient.id}`} target="_blank">
            <Button size="sm" variant="ghost" className="h-7 text-xs text-slate-500 hover:text-teal-700 gap-1 px-2">
              Profile <ExternalLink className="h-3 w-3" />
            </Button>
          </Link>
        </div>

        {/* Ordering Physician Details */}
        <div className="flex items-center justify-between text-xs text-slate-600">
          <div className="flex items-center gap-1.5">
            <Stethoscope className="h-3.5 w-3.5 text-slate-400" />
            <span>Ordered by Dr. <strong>{item.requestedBy.fullName}</strong></span>
          </div>
          {item.requestedBy.department && (
            <span className="text-[11px] text-slate-400">
              {item.requestedBy.department.name}
            </span>
          )}
        </div>

        {/* Clinical Notes / Indication */}
        {item.clinicalNotes && (
          <p className="text-xs text-slate-600 bg-amber-50/50 p-2 rounded-lg border border-amber-100">
            <strong className="text-amber-900">Clinical Indication: </strong>
            {item.clinicalNotes}
          </p>
        )}

        {/* Specimen Details (if collected) */}
        {item.sampleType && (
          <div className="p-2 rounded-lg bg-purple-50/60 border border-purple-200 text-xs text-purple-900 flex items-center justify-between">
            <div className="flex items-center gap-1.5">
              <TestTube2 className="h-3.5 w-3.5 text-purple-700 shrink-0" />
              <span><strong>Specimen: </strong>{item.sampleType}</span>
            </div>
            {item.sampleCollectedAt && (
              <span className="text-[11px] font-mono text-purple-700">
                {formatDate(item.sampleCollectedAt)}
              </span>
            )}
          </div>
        )}

        {/* Completed Results Display */}
        {isCompleted && item.result && (
          <div className="p-3 rounded-xl bg-emerald-50/70 border border-emerald-200 space-y-2 text-xs">
            <div className="flex items-center justify-between border-b border-emerald-200 pb-1.5">
              <span className="font-bold text-emerald-950 flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-emerald-700" />
                Laboratory Test Results
              </span>
              <Badge
                className={
                  item.resultFlag === "CRITICAL"
                    ? "bg-rose-600 text-white font-bold animate-pulse"
                    : item.resultFlag === "ABNORMAL"
                    ? "bg-amber-500 text-white font-bold"
                    : "bg-emerald-600 text-white font-bold"
                }
              >
                {item.resultFlag === "CRITICAL"
                  ? "CRITICAL PANIC VALUE"
                  : item.resultFlag === "ABNORMAL"
                  ? "ABNORMAL FINDING"
                  : "NORMAL RANGE"}
              </Badge>
            </div>

            <pre className="text-xs font-mono whitespace-pre-wrap text-slate-800 bg-white p-2 rounded border border-emerald-200 leading-relaxed max-h-32 overflow-y-auto">
              {item.result}
            </pre>

            {item.technicianNotes && (
              <p className="text-[11px] text-slate-600">
                <strong>Tech Notes: </strong>{item.technicianNotes}
              </p>
            )}

            {item.technician && (
              <div className="flex items-center justify-between text-[11px] text-slate-500 pt-1 border-t border-emerald-100">
                <span>Verified by: <strong>{item.technician.fullName}</strong></span>
                {item.completedAt && <span className="font-mono">{formatDate(item.completedAt)}</span>}
              </div>
            )}
          </div>
        )}

        {/* Interactive Action Buttons */}
        <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center gap-2">
          {isRequested && (
            <>
              <Button
                size="sm"
                disabled={isProcessing}
                onClick={() => onAccept(item.id)}
                className="flex-1 bg-blue-600 hover:bg-blue-700 text-white text-xs h-8 gap-1.5 shadow-sm"
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                Accept Requisition
              </Button>
              <Button
                size="sm"
                variant="ghost"
                disabled={isProcessing}
                onClick={() => onOpenCancel(item)}
                className="h-8 text-xs text-slate-400 hover:text-rose-600 hover:bg-rose-50"
              >
                <XCircle className="h-3.5 w-3.5" />
              </Button>
            </>
          )}

          {isAccepted && (
            <>
              <Button
                size="sm"
                disabled={isProcessing}
                onClick={() => onOpenCollectSample(item)}
                className="flex-1 bg-purple-600 hover:bg-purple-700 text-white text-xs h-8 gap-1.5 shadow-sm"
              >
                <TestTube2 className="h-3.5 w-3.5" />
                Collect Specimen
              </Button>
              <Button
                size="sm"
                variant="ghost"
                disabled={isProcessing}
                onClick={() => onOpenCancel(item)}
                className="h-8 text-xs text-slate-400 hover:text-rose-600 hover:bg-rose-50"
              >
                <XCircle className="h-3.5 w-3.5" />
              </Button>
            </>
          )}

          {isSampleCollected && (
            <Button
              size="sm"
              disabled={isProcessing}
              onClick={() => onStartProcessing(item.id)}
              className="flex-1 bg-indigo-600 hover:bg-indigo-700 text-white text-xs h-8 gap-1.5 shadow-sm"
            >
              <Play className="h-3.5 w-3.5 fill-white" />
              Start Processing Analysis
            </Button>
          )}

          {isProcessingStatus && (
            <Button
              size="sm"
              disabled={isProcessing}
              onClick={() => onOpenEnterResult(item)}
              className="flex-1 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs h-8 gap-1.5 shadow-sm"
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              Enter Results & Complete
            </Button>
          )}

          {isCompleted && item.consultation && (
            <Link href={`/consultations/${item.consultation.visitId}`} className="w-full">
              <Button variant="outline" size="sm" className="w-full text-xs h-7 text-teal-700 border-teal-200 bg-teal-50 hover:bg-teal-100 gap-1">
                View in Clinical Consultation Encounter <ExternalLink className="h-3 w-3" />
              </Button>
            </Link>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
