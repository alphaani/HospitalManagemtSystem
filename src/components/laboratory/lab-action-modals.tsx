"use client";

import React, { useState } from "react";
import { Modal } from "@/components/shared/modal";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import {
  CheckCircle2, TestTube2, AlertTriangle, XCircle, AlertCircle
} from "lucide-react";

const SAMPLE_TYPES = [
  "Whole Blood (EDTA / Lavender Top)",
  "Serum (SST / Gold / Red Top)",
  "Plasma (Sodium Citrate / Light Blue)",
  "Fluoride Blood (Grey Top - Glucose)",
  "Midstream Clean Catch Urine",
  "24-Hour Urine Collection",
  "Stool Sample (Sterile Container)",
  "Sputum Sample",
  "Nasopharyngeal / Throat Swab",
  "Wound / Pus Swab",
  "Cerebrospinal Fluid (CSF)",
  "Body Fluid (Pleural / Peritoneal / Synovial)",
];

// ── 1. Record Sample Collection Modal ──
interface CollectSampleModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  testName: string;
  patientName: string;
  patientId: string;
  onConfirm: (data: { sampleType: string; sampleNotes?: string }) => Promise<void>;
  isSubmitting?: boolean;
}

export function CollectSampleModal({
  open,
  onOpenChange,
  testName,
  patientName,
  patientId,
  onConfirm,
  isSubmitting = false,
}: CollectSampleModalProps) {
  const [sampleType, setSampleType] = useState(SAMPLE_TYPES[0]);
  const [customSample, setCustomSample] = useState("");
  const [sampleNotes, setSampleNotes] = useState("");
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const finalSampleType = sampleType === "OTHER" ? customSample.trim() : sampleType;
    if (!finalSampleType) {
      setError("Please select or specify the specimen type collected.");
      return;
    }
    setError(null);
    await onConfirm({
      sampleType: finalSampleType,
      sampleNotes: sampleNotes.trim() || undefined,
    });
  }

  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      title={`Record Specimen Collection — ${testName}`}
      description={`Log biological sample phlebotomy / collection for ${patientName} (${patientId}).`}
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
          <Label className="text-xs font-semibold text-slate-700">Specimen / Sample Type *</Label>
          <Select value={sampleType} onValueChange={setSampleType}>
            <SelectTrigger className="text-xs"><SelectValue /></SelectTrigger>
            <SelectContent>
              {SAMPLE_TYPES.map((t) => (
                <SelectItem key={t} value={t}>{t}</SelectItem>
              ))}
              <SelectItem value="OTHER">Other / Custom Specimen</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {sampleType === "OTHER" && (
          <div className="space-y-1">
            <Label className="text-xs font-semibold text-slate-700">Specify Custom Specimen *</Label>
            <Input
              value={customSample}
              onChange={(e) => setCustomSample(e.target.value)}
              placeholder="e.g. Synovial Fluid aspirate"
              className="text-xs"
              required
            />
          </div>
        )}

        <div className="space-y-1">
          <Label className="text-xs font-semibold text-slate-700">Specimen Collection Notes (Optional)</Label>
          <Input
            value={sampleNotes}
            onChange={(e) => setSampleNotes(e.target.value)}
            placeholder="e.g. Fasting sample verified; Collected from left cubital fossa without hemolysis."
            className="text-xs"
          />
        </div>

        <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
          <Button type="button" variant="outline" size="sm" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            type="submit"
            disabled={isSubmitting}
            className="bg-teal-600 hover:bg-teal-700 text-white gap-1.5 shadow-sm text-xs"
          >
            <TestTube2 className="h-4 w-4" />
            {isSubmitting ? "Logging Collection..." : "Confirm Sample Collected"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

// ── 2. Enter Diagnostic Result & Complete Modal ──
interface EnterResultModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  testName: string;
  patientName: string;
  patientId: string;
  onConfirm: (data: {
    result: string;
    resultFlag: "NORMAL" | "ABNORMAL" | "CRITICAL";
    technicianNotes?: string;
  }) => Promise<void>;
  isSubmitting?: boolean;
}

export function EnterResultModal({
  open,
  onOpenChange,
  testName,
  patientName,
  patientId,
  onConfirm,
  isSubmitting = false,
}: EnterResultModalProps) {
  const [result, setResult] = useState("");
  const [resultFlag, setResultFlag] = useState<"NORMAL" | "ABNORMAL" | "CRITICAL">("NORMAL");
  const [technicianNotes, setTechnicianNotes] = useState("");
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!result.trim()) {
      setError("Please enter diagnostic test findings or numerical values.");
      return;
    }
    setError(null);
    await onConfirm({
      result: result.trim(),
      resultFlag,
      technicianNotes: technicianNotes.trim() || undefined,
    });
  }

  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      title={`Enter Laboratory Results — ${testName}`}
      description={`Record final diagnostic values and clinical interpretation for ${patientName} (${patientId}). The ordering physician will be notified immediately.`}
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
          <div className="flex items-center justify-between">
            <Label className="text-xs font-semibold text-slate-700">Diagnostic Findings & Values *</Label>
            <span className="text-[11px] text-slate-400 font-mono">Include units & reference ranges</span>
          </div>
          <Textarea
            value={result}
            onChange={(e) => setResult(e.target.value)}
            placeholder="e.g. Hemoglobin: 14.2 g/dL (Ref: 13.5-17.5)&#10;WBC Count: 11.8 x10^9/L [HIGH] (Ref: 4.0-11.0)&#10;Platelets: 280 x10^9/L (Ref: 150-450)&#10;Neutrophils: 78% (Ref: 40-75%)"
            rows={5}
            className="text-xs font-mono leading-relaxed"
            required
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1">
            <Label className="text-xs font-semibold text-slate-700">Clinical Result Flag *</Label>
            <Select
              value={resultFlag}
              onValueChange={(v) => setResultFlag(v as "NORMAL" | "ABNORMAL" | "CRITICAL")}
            >
              <SelectTrigger className="text-xs font-semibold">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="NORMAL">
                  <span className="text-emerald-700 font-bold">🟢 Normal (Within Reference Range)</span>
                </SelectItem>
                <SelectItem value="ABNORMAL">
                  <span className="text-amber-700 font-bold">🟡 Abnormal (Out of Range)</span>
                </SelectItem>
                <SelectItem value="CRITICAL">
                  <span className="text-rose-700 font-bold">🔴 Critical Panic Value (Urgent Alert)</span>
                </SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1">
            <Label className="text-xs font-semibold text-slate-700">Technician Comments (Optional)</Label>
            <Input
              value={technicianNotes}
              onChange={(e) => setTechnicianNotes(e.target.value)}
              placeholder="e.g. Sample verified; repeated for precision."
              className="text-xs"
            />
          </div>
        </div>

        {resultFlag === "CRITICAL" && (
          <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-900 text-xs flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 text-rose-600 shrink-0 animate-bounce" />
            <span>
              <strong>Critical Panic Value Flagged: </strong> An immediate high-priority notification will be transmitted to the attending doctor.
            </span>
          </div>
        )}

        <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
          <Button type="button" variant="outline" size="sm" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            type="submit"
            disabled={isSubmitting}
            className="bg-emerald-600 hover:bg-emerald-700 text-white gap-1.5 shadow-sm text-xs font-bold"
          >
            <CheckCircle2 className="h-4 w-4" />
            {isSubmitting ? "Signing & Completing..." : "Complete & Transmit Result"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

// ── 3. Cancel Lab Request Modal ──
interface CancelLabModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  testName: string;
  patientName: string;
  onConfirm: (reason: string) => Promise<void>;
  isSubmitting?: boolean;
}

export function CancelLabModal({
  open,
  onOpenChange,
  testName,
  patientName,
  onConfirm,
  isSubmitting = false,
}: CancelLabModalProps) {
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!reason.trim()) {
      setError("Please specify the clinical reason for cancelling this laboratory requisition.");
      return;
    }
    setError(null);
    await onConfirm(reason.trim());
  }

  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      title={`Cancel Laboratory Order — ${testName}`}
      description={`Cancel requisition for ${patientName}. Audit logs will record the cancellation reason.`}
      className="max-w-md"
    >
      <form onSubmit={handleSubmit} className="space-y-4 pt-1">
        {error && (
          <div className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0 text-rose-600" />
            {error}
          </div>
        )}

        <div className="space-y-1">
          <Label className="text-xs font-semibold text-slate-700">Reason for Cancellation *</Label>
          <Input
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="e.g. Hemolyzed specimen; Order duplicated; Patient refused draw"
            className="text-xs"
            required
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
            className="gap-1.5 text-xs"
          >
            <XCircle className="h-4 w-4" />
            {isSubmitting ? "Cancelling..." : "Confirm Cancellation"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
