"use client";

import React, { useState } from "react";
import { Modal } from "@/components/shared/modal";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ClinicalNotesState } from "./clinical-notes-editor";
import {
  Lock, AlertTriangle, Stethoscope,
  Pill, FlaskConical, Radiation
} from "lucide-react";

interface SignOffDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  patientName: string;
  notes: ClinicalNotesState;
  labCount: number;
  radiologyCount: number;
  prescriptionCount: number;
  onConfirmSignOff: () => Promise<void>;
  isSubmitting?: boolean;
}

export function SignOffDialog({
  open,
  onOpenChange,
  patientName,
  notes,
  labCount,
  radiologyCount,
  prescriptionCount,
  onConfirmSignOff,
  isSubmitting = false,
}: SignOffDialogProps) {
  const [understood, setUnderstood] = useState(false);

  const missingChiefComplaint = !notes.chiefComplaint?.trim();
  const missingDiagnosis = !notes.diagnosis?.trim();
  const hasValidationErrors = missingChiefComplaint || missingDiagnosis;

  async function handleSignOff() {
    if (hasValidationErrors) return;
    await onConfirmSignOff();
  }

  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      title={`Finalize & Sign Off Clinical Encounter — ${patientName}`}
      description="Signing off locks this consultation permanently as an immutable part of the patient's medical record. The hospital visit status will transition to COMPLETED."
      className="max-w-xl"
    >
      <div className="space-y-4 pt-1">
        {/* Validation error alerts */}
        {hasValidationErrors && (
          <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs space-y-1">
            <div className="flex items-center gap-1.5 font-bold">
              <AlertTriangle className="h-4 w-4 text-rose-600 shrink-0" />
              Incomplete Clinical Documentation
            </div>
            <ul className="list-disc list-inside space-y-0.5 pl-1 text-rose-700">
              {missingChiefComplaint && <li>Chief complaint cannot be blank.</li>}
              {missingDiagnosis && <li>Primary clinical diagnosis is required to finalize encounter.</li>}
            </ul>
          </div>
        )}

        {/* Clinical Summary */}
        <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2 text-xs">
          <div className="flex items-center justify-between border-b border-slate-200 pb-2">
            <span className="font-bold text-slate-800 flex items-center gap-1.5">
              <Stethoscope className="h-4 w-4 text-teal-600" />
              Primary Diagnosis:
            </span>
            <span className="font-bold text-slate-900">{notes.diagnosis || <span className="text-rose-500 italic">Missing</span>}</span>
          </div>

          <div className="space-y-1 pt-1 text-slate-600">
            <p><strong>Chief Complaint: </strong>{notes.chiefComplaint || <span className="text-rose-500 italic">Missing</span>}</p>
            {notes.treatmentPlan && <p className="line-clamp-2"><strong>Treatment Plan: </strong>{notes.treatmentPlan}</p>}
          </div>

          {/* Orders summary */}
          <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-200">
            <Badge variant="outline" className="text-[11px] gap-1 bg-white border-teal-200 text-teal-800">
              <FlaskConical className="h-3 w-3" />
              {labCount} Lab Request(s)
            </Badge>
            <Badge variant="outline" className="text-[11px] gap-1 bg-white border-indigo-200 text-indigo-800">
              <Radiation className="h-3 w-3" />
              {radiologyCount} Radiology Order(s)
            </Badge>
            <Badge variant="outline" className="text-[11px] gap-1 bg-white border-emerald-200 text-emerald-800">
              <Pill className="h-3 w-3" />
              {prescriptionCount} Prescription Order(s)
            </Badge>
          </div>
        </div>

        {/* Legal & Medical Record Acknowledgment */}
        <label className="flex items-start gap-2.5 p-3 rounded-xl bg-blue-50/60 border border-blue-200 text-xs text-blue-900 cursor-pointer">
          <input
            type="checkbox"
            checked={understood}
            onChange={(e) => setUnderstood(e.target.checked)}
            className="rounded text-teal-600 focus:ring-teal-500 mt-0.5"
          />
          <span>
            I certify that the clinical findings, diagnoses, and orders recorded here represent my authentic medical evaluation. I acknowledge that signing off will <strong>permanently lock</strong> these records against future modifications.
          </span>
        </label>

        <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
          <Button type="button" variant="outline" size="sm" onClick={() => onOpenChange(false)}>
            Back to Editor
          </Button>
          <Button
            type="button"
            disabled={isSubmitting || hasValidationErrors || !understood}
            onClick={handleSignOff}
            className="bg-emerald-600 hover:bg-emerald-700 text-white gap-1.5 shadow-sm text-xs font-bold"
          >
            <Lock className="h-4 w-4" />
            {isSubmitting ? "Signing Off Record..." : "Lock & Permanently Sign Off"}
          </Button>
        </div>
      </div>
    </Modal>
  );
}
