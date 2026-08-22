"use client";

import React from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { formatDate, calculateAge } from "@/lib/utils";
import {
  Pill, Clock, CheckCircle2, XCircle, PackageCheck,
  Stethoscope, AlertCircle, ChevronDown, ChevronUp,
  TestTube2, FileText,
} from "lucide-react";

export interface PrescriptionCardData {
  id: string;
  status: string;
  notes: string | null;
  pharmacistNotes: string | null;
  createdAt: string;
  acceptedAt: string | null;
  dispensedAt: string | null;
  patient: {
    id: string;
    patientId: string;
    fullName: string;
    gender: string;
    dateOfBirth: string;
    phone: string;
    medicalHistory?: string | null;
  };
  prescribedBy: {
    id: string;
    fullName: string;
    professionalRole: string;
    department?: { name: string } | null;
  };
  dispensedBy?: {
    id: string;
    fullName: string;
    professionalRole: string;
  } | null;
  consultation?: {
    id: string;
    visitId: string;
    diagnosis: string | null;
  } | null;
  items: Array<{
    id: string;
    drugName: string;
    dosage: string;
    route: string;
    frequency: string;
    duration: string;
    quantity: string | null;
    instructions: string | null;
    dispensedQuantity?: string | null;
    dispensedDrugName?: string | null;
    batchNumber?: string | null;
    itemStatus?: string | null;
  }>;
}

const STATUS_STYLES: Record<string, { bg: string; text: string; border: string; label: string }> = {
  PENDING: {
    bg: "bg-amber-50",
    text: "text-amber-800",
    border: "border-amber-200",
    label: "Pending",
  },
  ACTIVE: {
    bg: "bg-blue-50",
    text: "text-blue-800",
    border: "border-blue-200",
    label: "Active",
  },
  PROCESSING: {
    bg: "bg-indigo-50",
    text: "text-indigo-800",
    border: "border-indigo-200",
    label: "Processing",
  },
  PARTIALLY_DISPENSED: {
    bg: "bg-orange-50",
    text: "text-orange-800",
    border: "border-orange-200",
    label: "Partial",
  },
  DISPENSED: {
    bg: "bg-emerald-50",
    text: "text-emerald-800",
    border: "border-emerald-200",
    label: "Dispensed",
  },
  CANCELLED: {
    bg: "bg-slate-50",
    text: "text-slate-500",
    border: "border-slate-200",
    label: "Cancelled",
  },
};

const ROUTE_LABELS: Record<string, string> = {
  ORAL: "Oral (PO)",
  IV: "IV",
  IM: "IM (Intramuscular)",
  SC: "SC (Subcutaneous)",
  TOPICAL: "Topical",
  INHALATION: "Inhaled",
  SUBLINGUAL: "Sublingual (SL)",
  RECTAL: "Rectal (PR)",
  NASAL: "Intranasal",
  OPHTHALMIC: "Ophthalmic",
  OTIC: "Otic",
  OTHER: "Other",
};

interface PrescriptionCardProps {
  item: PrescriptionCardData;
  onAccept?: (id: string) => void;
  onOpenDispense?: (item: PrescriptionCardData) => void;
  onOpenCancel?: (item: PrescriptionCardData) => void;
  isProcessing?: boolean;
}

export function PrescriptionCard({
  item,
  onAccept,
  onOpenDispense,
  onOpenCancel,
  isProcessing = false,
}: PrescriptionCardProps) {
  const [expanded, setExpanded] = React.useState(false);

  const style = STATUS_STYLES[item.status] || STATUS_STYLES.PENDING;
  const age = calculateAge(item.patient.dateOfBirth);
  const isPending = item.status === "PENDING" || item.status === "ACTIVE";
  const isProcessingStatus = item.status === "PROCESSING";
  const isPartial = item.status === "PARTIALLY_DISPENSED";
  const isCompleted = item.status === "DISPENSED";
  const isCancelled = item.status === "CANCELLED";

  // Extract allergy warning from medical history
  const allergyMatch = item.patient.medicalHistory?.match(/ALLERGIES:\s*(.*?)(?=\n\n|$)/s);
  const allergies = allergyMatch?.[1]?.trim();

  return (
    <Card className={`border ${style.border} bg-white hover:shadow-sm transition-shadow`}>
      <CardContent className="p-4 space-y-3">
        {/* Header Row */}
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className={`h-9 w-9 rounded-xl ${style.bg} border ${style.border} flex items-center justify-center shrink-0`}>
              <Pill className={`h-4.5 w-4.5 ${style.text}`} />
            </div>
            <div>
              <p className="font-bold text-sm text-slate-900">{item.patient.fullName}</p>
              <p className="text-[11px] text-slate-500 flex items-center gap-1">
                <span className="font-mono">{item.patient.patientId}</span>
                <span>•</span>
                <span>{age} yrs, {item.patient.gender}</span>
                <span>•</span>
                <Clock className="h-3 w-3" />
                <span>{formatDate(item.createdAt)}</span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <Badge
              className={`${style.bg} ${style.text} border ${style.border} text-[11px] font-bold px-2 py-0.5`}
            >
              {style.label}
            </Badge>
            <span className="text-[11px] text-slate-500 font-mono bg-slate-100 px-1.5 py-0.5 rounded border">
              #{item.id.slice(-6).toUpperCase()}
            </span>
          </div>
        </div>

        {/* Allergy Alert */}
        {allergies && allergies.toLowerCase() !== "none" && (
          <div className="flex items-center gap-1.5 p-2 bg-rose-50 border border-rose-200 rounded-lg text-[11px] text-rose-800 font-semibold">
            <AlertCircle className="h-3.5 w-3.5 text-rose-600 shrink-0" />
            ALLERGY ALERT: {allergies}
          </div>
        )}

        {/* Ordering Physician */}
        <div className="flex items-center gap-1.5 text-[11px] text-slate-600">
          <Stethoscope className="h-3.5 w-3.5 text-teal-600 shrink-0" />
          <span>Ordered by <strong>Dr. {item.prescribedBy.fullName}</strong>
          {item.prescribedBy.department ? ` · ${item.prescribedBy.department.name}` : ""}</span>
          {item.consultation?.diagnosis && (
            <>
              <span className="text-slate-300">|</span>
              <span className="text-slate-500">Dx: <em>{item.consultation.diagnosis}</em></span>
            </>
          )}
        </div>

        {/* Medication Summary Strip */}
        <div className={`p-2.5 rounded-lg border text-xs ${style.bg} ${style.border}`}>
          <p className="text-[11px] font-bold text-slate-700 mb-1.5 uppercase tracking-wide">
            {item.items.length} Medication{item.items.length > 1 ? "s" : ""} Prescribed
          </p>
          <div className="space-y-1">
            {item.items.slice(0, expanded ? undefined : 2).map((med, idx) => {
              const itemDispensed = med.itemStatus === "DISPENSED";
              const itemOutOfStock = med.itemStatus === "OUT_OF_STOCK";

              return (
                <div key={med.id} className="flex items-start gap-1.5">
                  <span className={`text-[10px] font-bold mt-0.5 w-4 shrink-0 ${style.text}`}>
                    {idx + 1}.
                  </span>
                  <div className="flex-1 min-w-0">
                    <span className="font-semibold text-slate-900">{med.drugName}</span>
                    <span className="text-slate-600 ml-1">
                      {med.dosage} — {ROUTE_LABELS[med.route] || med.route} — {med.frequency} × {med.duration}
                    </span>
                    {med.quantity && (
                      <span className="text-slate-500 ml-1">({med.quantity})</span>
                    )}
                    {/* Dispensed info */}
                    {isCompleted || isPartial ? (
                      <div className="text-[10px] mt-0.5">
                        {itemDispensed ? (
                          <span className="text-emerald-700 font-medium">
                            ✓ Dispensed: {med.dispensedQuantity}
                            {med.dispensedDrugName && med.dispensedDrugName !== med.drugName
                              ? ` (${med.dispensedDrugName})`
                              : ""}
                            {med.batchNumber ? ` · Lot: ${med.batchNumber}` : ""}
                          </span>
                        ) : itemOutOfStock ? (
                          <span className="text-rose-600 font-semibold">✗ Out of Stock</span>
                        ) : null}
                      </div>
                    ) : null}
                    {med.instructions && (
                      <p className="text-[10px] text-slate-500 italic mt-0.5">{med.instructions}</p>
                    )}
                  </div>
                </div>
              );
            })}

            {item.items.length > 2 && (
              <button
                onClick={() => setExpanded((v) => !v)}
                className="text-[11px] text-teal-700 font-semibold flex items-center gap-0.5 mt-1 hover:text-teal-900"
              >
                {expanded ? (
                  <>
                    <ChevronUp className="h-3 w-3" /> Hide medications
                  </>
                ) : (
                  <>
                    <ChevronDown className="h-3 w-3" /> +{item.items.length - 2} more medications
                  </>
                )}
              </button>
            )}
          </div>
        </div>

        {/* Prescriber Notes */}
        {item.notes && (
          <div className="flex items-start gap-1.5 text-[11px] text-slate-600 bg-slate-50 p-2 rounded-lg border border-slate-100">
            <FileText className="h-3.5 w-3.5 text-slate-400 mt-0.5 shrink-0" />
            <span><strong>Prescriber note:</strong> {item.notes}</span>
          </div>
        )}

        {/* Pharmacist Notes */}
        {item.pharmacistNotes && (
          <div className="flex items-start gap-1.5 text-[11px] text-indigo-800 bg-indigo-50 p-2 rounded-lg border border-indigo-100">
            <TestTube2 className="h-3.5 w-3.5 text-indigo-600 mt-0.5 shrink-0" />
            <span><strong>Pharmacist note:</strong> {item.pharmacistNotes}</span>
          </div>
        )}

        {/* Dispensed By */}
        {item.dispensedBy && (isCompleted || isPartial) && (
          <p className="text-[11px] text-slate-400 font-mono text-right">
            Dispensed by: {item.dispensedBy.fullName} • {formatDate(item.dispensedAt || "")}
          </p>
        )}

        {/* Action Buttons */}
        {!isCompleted && !isCancelled && (
          <div className="flex gap-2 pt-1 border-t border-slate-100">
            {isPending && onAccept && (
              <Button
                size="sm"
                className="flex-1 bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold gap-1.5 shadow-sm"
                onClick={() => onAccept(item.id)}
                disabled={isProcessing}
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                Accept Prescription
              </Button>
            )}

            {(isProcessingStatus || isPartial) && onOpenDispense && (
              <Button
                size="sm"
                className="flex-1 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold gap-1.5 shadow-sm"
                onClick={() => onOpenDispense(item)}
                disabled={isProcessing}
              >
                <PackageCheck className="h-3.5 w-3.5" />
                {isPartial ? "Dispense Remaining" : "Dispense Medication"}
              </Button>
            )}

            {onOpenCancel && !isCancelled && (
              <Button
                size="sm"
                variant="outline"
                className="text-rose-600 border-rose-200 hover:bg-rose-50 text-xs font-bold gap-1"
                onClick={() => onOpenCancel(item)}
                disabled={isProcessing}
              >
                <XCircle className="h-3.5 w-3.5" />
                Cancel
              </Button>
            )}
          </div>
        )}

        {isCancelled && (
          <div className="flex items-center gap-1.5 text-[11px] text-slate-500 bg-slate-50 p-2 rounded-lg border border-slate-200">
            <XCircle className="h-3.5 w-3.5 text-slate-400" />
            <span>This prescription order was cancelled and is no longer active.</span>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
