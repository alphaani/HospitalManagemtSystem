"use client";

import React from "react";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { calculateAge, formatDate } from "@/lib/utils";
import {
  User, Phone, MapPin, ArrowLeft,
  Clock, Stethoscope, ShieldAlert, History
} from "lucide-react";

interface PatientInfo {
  id: string;
  patientId: string;
  fullName: string;
  gender: string;
  dateOfBirth: string | Date;
  phone: string;
  address: string | null;
  emergencyContact: string | null;
  medicalHistory: string | null;
}

interface VisitInfo {
  id: string;
  queueNumber: string | null;
  visitDate: string | Date;
  status: string;
  priority: string;
  department: { id: string; name: string } | null;
}

interface ConsultationHeaderProps {
  patient: PatientInfo;
  visit: VisitInfo;
  status: "DRAFT" | "SIGNED_OFF";
  signedAt?: string | Date | null;
  isAutosaving?: boolean;
  lastSavedAt?: Date | null;
  onOpenHistory?: () => void;
}

export function ConsultationHeader({
  patient,
  visit,
  status,
  signedAt,
  isAutosaving,
  lastSavedAt,
  onOpenHistory,
}: ConsultationHeaderProps) {
  // Extract allergies or alert terms from medical history if any
  const historyText = patient.medicalHistory || "";
  const hasAllergy = /allergy|allergies|allergic|penicillin|latex|asthma|diabetes|hypertension/i.test(historyText);

  return (
    <div className="rounded-2xl bg-white border border-slate-200 shadow-sm p-4 space-y-3">
      {/* Top action row */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
        <div className="flex items-center gap-3">
          <Link href="/consultations">
            <Button variant="ghost" size="sm" className="h-8 gap-1 text-slate-500 hover:text-slate-900 text-xs">
              <ArrowLeft className="h-4 w-4" />
              Doctor Workstation
            </Button>
          </Link>
          <div className="h-4 w-px bg-slate-200" />
          <div className="flex items-center gap-2">
            <span className="text-xs font-mono font-black px-2.5 py-0.5 rounded-lg bg-slate-900 text-white shadow-xs">
              {visit.queueNumber || "Q-000"}
            </span>
            <Badge
              variant={visit.priority === "EMERGENCY" ? "destructive" : "outline"}
              className={`text-[10px] font-bold uppercase ${
                visit.priority === "EMERGENCY"
                  ? "animate-pulse"
                  : visit.priority === "URGENT"
                  ? "bg-amber-50 text-amber-800 border-amber-300"
                  : "bg-slate-50 text-slate-600"
              }`}
            >
              {visit.priority}
            </Badge>
            <Badge
              className={
                status === "SIGNED_OFF"
                  ? "bg-emerald-600 text-white"
                  : "bg-blue-600 text-white"
              }
            >
              {status === "SIGNED_OFF" ? "SIGNED OFF & PERMANENT" : "ACTIVE DRAFT"}
            </Badge>
          </div>
        </div>

        <div className="flex items-center gap-3 text-xs">
          {status === "DRAFT" ? (
            <div className="flex items-center gap-1.5 text-slate-500 font-mono">
              <Clock className="h-3.5 w-3.5 text-slate-400" />
              {isAutosaving ? (
                <span className="text-teal-600 animate-pulse font-medium">Autosaving...</span>
              ) : lastSavedAt ? (
                <span>Saved draft {lastSavedAt.toLocaleTimeString()}</span>
              ) : (
                <span>Autosave active</span>
              )}
            </div>
          ) : (
            <span className="text-emerald-700 font-medium flex items-center gap-1">
              Signed on {signedAt ? formatDate(signedAt) : ""}
            </span>
          )}

          {onOpenHistory && (
            <Button
              variant="outline"
              size="sm"
              onClick={onOpenHistory}
              className="h-8 text-xs gap-1.5 text-slate-700 border-slate-300"
            >
              <History className="h-3.5 w-3.5 text-teal-600" />
              Prior History
            </Button>
          )}

          <Link href={`/patients/${patient.id}`} target="_blank">
            <Button variant="outline" size="sm" className="h-8 text-xs gap-1.5 text-slate-700 border-slate-300">
              <User className="h-3.5 w-3.5 text-slate-500" />
              Full Profile
            </Button>
          </Link>
        </div>
      </div>

      {/* Patient demographic bar */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="h-11 w-11 rounded-full bg-teal-600 text-white flex items-center justify-center font-bold text-sm shadow-sm">
            {patient.fullName.substring(0, 2).toUpperCase()}
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-lg font-bold text-slate-900">{patient.fullName}</h2>
              <code className="text-xs font-mono font-bold bg-teal-50 text-teal-800 px-2 py-0.5 rounded border border-teal-200">
                {patient.patientId}
              </code>
            </div>
            <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500 mt-0.5">
              <span>{calculateAge(patient.dateOfBirth)} yrs old</span>
              <span>•</span>
              <span className="capitalize">{patient.gender.toLowerCase()}</span>
              <span>•</span>
              <span className="flex items-center gap-1">
                <Phone className="h-3 w-3 text-slate-400" />
                {patient.phone}
              </span>
              {patient.address && (
                <>
                  <span>•</span>
                  <span className="flex items-center gap-1">
                    <MapPin className="h-3 w-3 text-slate-400" />
                    {patient.address}
                  </span>
                </>
              )}
            </div>
          </div>
        </div>

        {/* Clinical department tag */}
        {visit.department && (
          <div className="text-right">
            <span className="text-[11px] uppercase tracking-wider text-slate-400 font-semibold block">Encounter Clinic</span>
            <span className="text-xs font-bold text-slate-800 flex items-center gap-1 justify-end">
              <Stethoscope className="h-3.5 w-3.5 text-teal-600" />
              {visit.department.name}
            </span>
          </div>
        )}
      </div>

      {/* Allergy & Pre-existing condition alert banner */}
      {hasAllergy && (
        <div className="flex items-center gap-2 p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs">
          <ShieldAlert className="h-4 w-4 text-amber-600 shrink-0" />
          <div>
            <strong className="font-semibold text-amber-950">Patient Medical History Alert: </strong>
            <span>{historyText}</span>
          </div>
        </div>
      )}
    </div>
  );
}
