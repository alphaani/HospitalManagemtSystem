"use client";

import React, { useState } from "react";
import { Modal } from "@/components/shared/modal";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  XCircle, AlertCircle, PackageCheck
} from "lucide-react";

export interface PrescriptionLineItemData {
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
}

export interface DispenseItemInput {
  itemId: string;
  dispensedQuantity: string;
  dispensedDrugName?: string;
  batchNumber?: string;
  itemStatus: "DISPENSED" | "OUT_OF_STOCK";
}

// ── 1. Dispense Prescription Modal ──
interface DispensePrescriptionModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  prescriptionId: string;
  patientName: string;
  patientId: string;
  items: PrescriptionLineItemData[];
  onConfirm: (data: {
    items: DispenseItemInput[];
    pharmacistNotes?: string;
  }) => Promise<void>;
  isSubmitting?: boolean;
}

export function DispensePrescriptionModal({
  open,
  onOpenChange,
  prescriptionId,
  patientName,
  patientId,
  items,
  onConfirm,
  isSubmitting = false,
}: DispensePrescriptionModalProps) {
  const [dispenseItems, setDispenseItems] = useState<DispenseItemInput[]>(
    items.map((it) => ({
      itemId: it.id,
      dispensedQuantity: it.quantity || "1 unit",
      dispensedDrugName: it.drugName,
      batchNumber: "",
      itemStatus: "DISPENSED",
    }))
  );
  const [pharmacistNotes, setPharmacistNotes] = useState("");
  const [error, setError] = useState<string | null>(null);

  function handleUpdateItem(index: number, field: keyof DispenseItemInput, value: string) {
    setDispenseItems((prev) =>
      prev.map((item, i) => (i === index ? { ...item, [field]: value } : item))
    );
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const hasInvalid = dispenseItems.some(
      (it) => it.itemStatus === "DISPENSED" && !it.dispensedQuantity.trim()
    );
    if (hasInvalid) {
      setError("Please specify the dispensed quantity for all active medication items.");
      return;
    }
    setError(null);
    await onConfirm({
      items: dispenseItems,
      pharmacistNotes: pharmacistNotes.trim() || undefined,
    });
  }

  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      title={`Dispense Medication — Prescription #${prescriptionId.slice(-6)}`}
      description={`Record quantity dispensed, lot/batch numbers, and substitution brands for ${patientName} (${patientId}).`}
      className="max-w-2xl"
    >
      <form onSubmit={handleSubmit} className="space-y-4 pt-1">
        {error && (
          <div className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0 text-rose-600" />
            {error}
          </div>
        )}

        <div className="space-y-3 max-h-72 overflow-y-auto pr-1">
          {items.map((it, idx) => {
            const current = dispenseItems[idx] || {
              itemId: it.id,
              dispensedQuantity: it.quantity || "1",
              dispensedDrugName: it.drugName,
              batchNumber: "",
              itemStatus: "DISPENSED",
            };

            const isOutOfStock = current.itemStatus === "OUT_OF_STOCK";

            return (
              <div
                key={it.id}
                className={`p-3 rounded-xl border space-y-2 text-xs transition-colors ${
                  isOutOfStock
                    ? "bg-rose-50/40 border-rose-200 opacity-80"
                    : "bg-slate-50 border-slate-200"
                }`}
              >
                <div className="flex items-center justify-between">
                  <div>
                    <strong className="text-sm font-bold text-slate-900">{it.drugName}</strong>
                    <span className="text-slate-600 ml-2">({it.dosage}, {it.route})</span>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      Prescribed: <strong>{it.frequency}</strong> for <strong>{it.duration}</strong>
                      {it.quantity ? ` • Total Qty: ${it.quantity}` : ""}
                    </p>
                  </div>
                  <Select
                    value={current.itemStatus}
                    onValueChange={(v) => handleUpdateItem(idx, "itemStatus", v)}
                  >
                    <SelectTrigger className="w-[130px] h-7 text-xs bg-white">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="DISPENSED">
                        <span className="text-emerald-700 font-bold">✓ Dispense</span>
                      </SelectItem>
                      <SelectItem value="OUT_OF_STOCK">
                        <span className="text-rose-700 font-bold">✗ Out of Stock</span>
                      </SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                {!isOutOfStock && (
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1">
                    <div>
                      <Label className="text-[11px] text-slate-500 mb-1 block">Dispensed Qty *</Label>
                      <Input
                        value={current.dispensedQuantity}
                        onChange={(e) => handleUpdateItem(idx, "dispensedQuantity", e.target.value)}
                        placeholder="e.g. 21 tablets"
                        className="text-xs h-8 bg-white"
                        required
                      />
                    </div>

                    <div>
                      <Label className="text-[11px] text-slate-500 mb-1 block">Brand / Product Given</Label>
                      <Input
                        value={current.dispensedDrugName || ""}
                        onChange={(e) => handleUpdateItem(idx, "dispensedDrugName", e.target.value)}
                        placeholder="e.g. Augmentin (GSK)"
                        className="text-xs h-8 bg-white text-slate-700"
                      />
                    </div>

                    <div>
                      <Label className="text-[11px] text-slate-500 mb-1 block">Lot / Batch # (Inventory Prep)</Label>
                      <Input
                        value={current.batchNumber || ""}
                        onChange={(e) => handleUpdateItem(idx, "batchNumber", e.target.value)}
                        placeholder="e.g. LOT-44921"
                        className="text-xs h-8 bg-white font-mono"
                      />
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        <div className="space-y-1 pt-1">
          <Label className="text-xs font-semibold text-slate-700">Pharmacist Counseling Notes (Optional)</Label>
          <Input
            value={pharmacistNotes}
            onChange={(e) => setPharmacistNotes(e.target.value)}
            placeholder="e.g. Patient counseled on finishing complete antibiotic course with food."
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
            className="bg-emerald-600 hover:bg-emerald-700 text-white gap-1.5 shadow-sm text-xs font-bold"
          >
            <PackageCheck className="h-4 w-4" />
            {isSubmitting ? "Dispensing..." : "Complete & Finalize Dispensing"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

// ── 2. Cancel Prescription Modal ──
interface CancelPrescriptionModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  prescriptionId: string;
  patientName: string;
  onConfirm: (reason: string) => Promise<void>;
  isSubmitting?: boolean;
}

export function CancelPrescriptionModal({
  open,
  onOpenChange,
  prescriptionId,
  patientName,
  onConfirm,
  isSubmitting = false,
}: CancelPrescriptionModalProps) {
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!reason.trim()) {
      setError("Please specify the clinical reason for cancelling this prescription.");
      return;
    }
    setError(null);
    await onConfirm(reason.trim());
  }

  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      title={`Cancel Prescription #${prescriptionId.slice(-6)}`}
      description={`Cancel medication order for ${patientName}. Audit logs will record the cancellation reason.`}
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
            placeholder="e.g. Known patient allergy to prescribed drug; Superseded by updated order"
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
            className="gap-1.5 text-xs font-bold"
          >
            <XCircle className="h-4 w-4" />
            {isSubmitting ? "Cancelling..." : "Confirm Cancellation"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
