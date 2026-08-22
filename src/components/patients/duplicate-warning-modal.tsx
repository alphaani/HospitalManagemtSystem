"use client";

import React from "react";
import { Modal } from "@/components/shared/modal";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { calculateAge, formatDate } from "@/lib/utils";
import {
  AlertTriangle, Phone, Calendar, ArrowRight, UserCheck, CheckCircle2
} from "lucide-react";

export interface DuplicatePatientMatch {
  id: string;
  patientId: string;
  fullName: string;
  phone: string;
  dateOfBirth: Date | string;
  gender: string;
  address: string | null;
  registrationDate: Date | string;
  matchReasons: string[];
  matchScore: number;
}

interface DuplicateWarningModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  duplicates: DuplicatePatientMatch[];
  onProceedAnyway: () => void;
  onSelectExisting: (patientId: string) => void;
  isSubmitting?: boolean;
}

export function DuplicateWarningModal({
  open,
  onOpenChange,
  duplicates,
  onProceedAnyway,
  onSelectExisting,
  isSubmitting = false,
}: DuplicateWarningModalProps) {
  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      title="Potential Duplicate Patients Detected"
      description="We found existing patient records matching the information provided. Please review before proceeding."
      className="max-w-xl"
    >
      <div className="space-y-4 pt-1">
        {/* Warning Banner */}
        <div className="flex items-start gap-3 p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs leading-relaxed">
          <AlertTriangle className="h-5 w-5 text-amber-600 shrink-0 mt-0.5" />
          <div>
            <p className="font-semibold text-amber-950">Duplicate Prevention Alert</p>
            <p className="mt-0.5 text-amber-800">
              To maintain accurate medical histories, check whether the patient already exists in the system instead of creating a duplicate file.
            </p>
          </div>
        </div>

        {/* Duplicate Matches List */}
        <div className="space-y-2.5 max-h-72 overflow-y-auto pr-1">
          {duplicates.map((dup) => (
            <div
              key={dup.id}
              className="rounded-xl border border-slate-200 bg-slate-50/50 p-3.5 hover:bg-slate-50 transition-colors"
            >
              <div className="flex items-start justify-between gap-2 mb-2">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-sm text-slate-800">{dup.fullName}</span>
                    <code className="text-xs font-mono bg-white px-1.5 py-0.5 rounded border border-slate-200 text-slate-600">
                      {dup.patientId}
                    </code>
                  </div>
                  <div className="flex items-center gap-3 text-xs text-slate-500 mt-1">
                    <span className="flex items-center gap-1">
                      <Phone className="h-3 w-3 text-slate-400" />
                      {dup.phone}
                    </span>
                    <span className="flex items-center gap-1">
                      <Calendar className="h-3 w-3 text-slate-400" />
                      {calculateAge(dup.dateOfBirth)} yrs ({formatDate(dup.dateOfBirth)})
                    </span>
                    <span className="capitalize">{dup.gender.toLowerCase()}</span>
                  </div>
                </div>

                <Badge
                  variant="outline"
                  className={`text-xs font-semibold shrink-0 ${
                    dup.matchScore >= 70
                      ? "bg-rose-50 text-rose-700 border-rose-200"
                      : "bg-amber-50 text-amber-700 border-amber-200"
                  }`}
                >
                  {dup.matchScore}% Match
                </Badge>
              </div>

              {/* Match Reasons */}
              <div className="flex flex-wrap gap-1.5 mb-3">
                {dup.matchReasons.map((reason, idx) => (
                  <span
                    key={idx}
                    className="inline-flex items-center gap-1 text-[11px] font-medium bg-white text-slate-700 px-2 py-0.5 rounded border border-slate-200"
                  >
                    <CheckCircle2 className="h-3 w-3 text-amber-500" />
                    {reason}
                  </span>
                ))}
              </div>

              <div className="flex justify-end">
                <Button
                  size="sm"
                  variant="outline"
                  className="h-7 text-xs gap-1 text-teal-700 border-teal-200 bg-white hover:bg-teal-50"
                  onClick={() => onSelectExisting(dup.id)}
                >
                  <UserCheck className="h-3.5 w-3.5" />
                  View & Select This Patient
                </Button>
              </div>
            </div>
          ))}
        </div>

        {/* Footer Actions */}
        <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-2 pt-3 border-t border-slate-100">
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={isSubmitting}
          >
            Cancel & Review Info
          </Button>

          <Button
            type="button"
            onClick={onProceedAnyway}
            disabled={isSubmitting}
            className="bg-amber-600 hover:bg-amber-700 text-white gap-1.5 shadow-sm"
          >
            {isSubmitting ? "Creating..." : "Confirm & Register Anyway"}
            <ArrowRight className="h-3.5 w-3.5" />
          </Button>
        </div>
      </div>
    </Modal>
  );
}
