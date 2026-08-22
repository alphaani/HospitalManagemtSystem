"use client";

import React, { useState } from "react";
import { Modal } from "@/components/shared/modal";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { CheckCircle2, ArrowRight, XCircle, Stethoscope, AlertCircle } from "lucide-react";

interface Department {
  id: string;
  name: string;
}

interface Doctor {
  id: string;
  fullName: string;
  professionalRole: string;
}

// ── Complete Visit Modal ──
interface CompleteModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  patientName: string;
  queueNumber: string;
  onConfirm: (data: { diagnosis: string; treatment: string; prescription: string; notes: string }) => Promise<void>;
  isSubmitting?: boolean;
}

export function CompleteVisitModal({
  open,
  onOpenChange,
  patientName,
  queueNumber,
  onConfirm,
  isSubmitting = false,
}: CompleteModalProps) {
  const [diagnosis, setDiagnosis] = useState("");
  const [treatment, setTreatment] = useState("");
  const [prescription, setPrescription] = useState("");
  const [notes, setNotes] = useState("");
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!diagnosis.trim()) {
      setError("Clinical diagnosis is required before completing encounter.");
      return;
    }
    setError(null);
    await onConfirm({
      diagnosis: diagnosis.trim(),
      treatment: treatment.trim(),
      prescription: prescription.trim(),
      notes: notes.trim(),
    });
  }

  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      title={`Complete Clinical Encounter — ${patientName} (${queueNumber})`}
      description="Record doctor's diagnosis, prescribed treatment, prescription orders, and discharge notes."
      className="max-w-xl"
    >
      <form onSubmit={handleSubmit} className="space-y-4 pt-1">
        {error && (
          <div className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0 text-rose-600" />
            {error}
          </div>
        )}

        <div className="space-y-1">
          <Label className="text-xs font-semibold text-slate-700">Primary Clinical Diagnosis *</Label>
          <Input
            value={diagnosis}
            onChange={(e) => setDiagnosis(e.target.value)}
            placeholder="e.g. Acute Viral Bronchitis / Essential Hypertension"
            required
          />
        </div>

        <div className="space-y-1">
          <Label className="text-xs font-semibold text-slate-700">Treatment Given / Care Plan</Label>
          <Textarea
            value={treatment}
            onChange={(e) => setTreatment(e.target.value)}
            placeholder="Describe clinical procedures, fluid administration, wound care, or care instructions..."
            rows={2}
          />
        </div>

        <div className="space-y-1">
          <Label className="text-xs font-semibold text-slate-700 flex items-center gap-1">
            <Stethoscope className="h-3.5 w-3.5 text-teal-600" />
            Prescriptions / Medication Orders (Placeholder)
          </Label>
          <Textarea
            value={prescription}
            onChange={(e) => setPrescription(e.target.value)}
            placeholder="e.g. Amoxicillin 500mg PO TID x 7 days; Paracetamol 1g PRN"
            rows={2}
          />
        </div>

        <div className="space-y-1">
          <Label className="text-xs font-semibold text-slate-700">Clinical Follow-up & Discharge Notes</Label>
          <Input
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Review in 5 days if fever persists; Refer to OPD if needed"
          />
        </div>

        <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
          <Button type="button" variant="outline" size="sm" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            type="submit"
            disabled={isSubmitting}
            className="bg-emerald-600 hover:bg-emerald-700 text-white gap-1.5 shadow-sm"
          >
            <CheckCircle2 className="h-4 w-4" />
            {isSubmitting ? "Completing..." : "Complete & Sign Off"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

// ── Refer Patient Modal ──
interface ReferModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  patientName: string;
  queueNumber: string;
  departments: Department[];
  doctors: Doctor[];
  currentDepartmentId?: string | null;
  onConfirm: (data: { referredDepartmentId: string; referralNotes: string; doctorId?: string }) => Promise<void>;
  isSubmitting?: boolean;
}

export function ReferVisitModal({
  open,
  onOpenChange,
  patientName,
  queueNumber,
  departments,
  doctors,
  currentDepartmentId,
  onConfirm,
  isSubmitting = false,
}: ReferModalProps) {
  const [targetDeptId, setTargetDeptId] = useState("");
  const [targetDoctorId, setTargetDoctorId] = useState("");
  const [referralNotes, setReferralNotes] = useState("");
  const [error, setError] = useState<string | null>(null);

  const eligibleDepartments = departments.filter((d) => d.id !== currentDepartmentId);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!targetDeptId) {
      setError("Please select a destination department for this referral.");
      return;
    }
    if (!referralNotes.trim()) {
      setError("Please enter a brief clinical reason for this referral.");
      return;
    }
    setError(null);
    await onConfirm({
      referredDepartmentId: targetDeptId,
      referralNotes: referralNotes.trim(),
      doctorId: targetDoctorId || undefined,
    });
  }

  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      title={`Refer Patient — ${patientName} (${queueNumber})`}
      description="Transfer patient to another clinical department queue. A new sequential queue ticket will be automatically issued."
      className="max-w-lg"
    >
      <form onSubmit={handleSubmit} className="space-y-4 pt-1">
        {error && (
          <div className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0 text-rose-600" />
            {error}
          </div>
        )}

        <div className="space-y-1">
          <Label className="text-xs font-semibold text-slate-700">Destination Department *</Label>
          <Select value={targetDeptId} onValueChange={setTargetDeptId}>
            <SelectTrigger><SelectValue placeholder="Select target department..." /></SelectTrigger>
            <SelectContent>
              {eligibleDepartments.map((d) => (
                <SelectItem key={d.id} value={d.id}>{d.name}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-1">
          <Label className="text-xs font-semibold text-slate-700">Specific Attending Doctor (Optional)</Label>
          <Select value={targetDoctorId} onValueChange={setTargetDoctorId}>
            <SelectTrigger><SelectValue placeholder="Assign next available or choose doctor..." /></SelectTrigger>
            <SelectContent>
              <SelectItem value="none">Any available physician</SelectItem>
              {doctors.map((doc) => (
                <SelectItem key={doc.id} value={doc.id}>
                  {doc.fullName} ({doc.professionalRole})
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-1">
          <Label className="text-xs font-semibold text-slate-700">Clinical Reason for Referral *</Label>
          <Textarea
            value={referralNotes}
            onChange={(e) => setReferralNotes(e.target.value)}
            placeholder="e.g. Requires specialist cardiology consultation and ECG; Suspected appendicitis for surgical review"
            rows={3}
            required
          />
        </div>

        <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
          <Button type="button" variant="outline" size="sm" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            type="submit"
            disabled={isSubmitting || !targetDeptId}
            className="bg-indigo-600 hover:bg-indigo-700 text-white gap-1.5 shadow-sm"
          >
            <ArrowRight className="h-4 w-4" />
            {isSubmitting ? "Routing..." : "Send to Department Queue"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

// ── Cancel Visit Modal ──
interface CancelModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  patientName: string;
  queueNumber: string;
  onConfirm: (reason: string) => Promise<void>;
  isSubmitting?: boolean;
}

export function CancelVisitModal({
  open,
  onOpenChange,
  patientName,
  queueNumber,
  onConfirm,
  isSubmitting = false,
}: CancelModalProps) {
  const [reason, setReason] = useState("");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    await onConfirm(reason.trim());
  }

  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      title={`Cancel Visit — ${patientName} (${queueNumber})`}
      description="Remove patient from active queue. Historical audit logs will record the cancellation reason."
      className="max-w-md"
    >
      <form onSubmit={handleSubmit} className="space-y-4 pt-1">
        <div className="space-y-1">
          <Label className="text-xs font-semibold text-slate-700">Reason for Cancellation</Label>
          <Input
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="e.g. Patient left without being seen; Registered in error"
          />
        </div>

        <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
          <Button type="button" variant="outline" size="sm" onClick={() => onOpenChange(false)}>
            Back
          </Button>
          <Button
            type="submit"
            disabled={isSubmitting}
            variant="destructive"
            className="gap-1.5"
          >
            <XCircle className="h-4 w-4" />
            {isSubmitting ? "Cancelling..." : "Confirm Cancellation"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
