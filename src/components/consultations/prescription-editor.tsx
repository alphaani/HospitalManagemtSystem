"use client";

import React, { useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { Pill, Plus, Trash2, CheckCircle2, AlertCircle } from "lucide-react";

export interface PrescriptionLineItem {
  drugName: string;
  dosage: string;
  route: "ORAL" | "IV" | "IM" | "SC" | "TOPICAL" | "INHALATION" | "SUBLINGUAL" | "RECTAL" | "NASAL" | "OPHTHALMIC" | "OTIC" | "OTHER";
  frequency: string;
  duration: string;
  quantity?: string;
  instructions?: string;
}

const COMMON_FREQUENCIES = [
  { value: "OD", label: "OD — Once daily" },
  { value: "BD", label: "BD — Twice daily (every 12h)" },
  { value: "TID", label: "TID — 3 times daily (every 8h)" },
  { value: "QID", label: "QID — 4 times daily (every 6h)" },
  { value: "PRN", label: "PRN — As needed for symptoms" },
  { value: "STAT", label: "STAT — Give immediately once" },
];

interface PrescriptionEditorProps {
  onSavePrescription: (data: { notes?: string; items: PrescriptionLineItem[] }) => Promise<void>;
  existingPrescriptions?: Array<{
    id: string;
    createdAt: string | Date;
    notes?: string | null;
    items: Array<{
      id: string;
      drugName: string;
      dosage: string;
      route: string;
      frequency: string;
      duration: string;
      instructions?: string | null;
    }>;
  }>;
  readOnly?: boolean;
  isSubmitting?: boolean;
}

export function PrescriptionEditor({
  onSavePrescription,
  existingPrescriptions = [],
  readOnly = false,
  isSubmitting = false,
}: PrescriptionEditorProps) {
  const [items, setItems] = useState<PrescriptionLineItem[]>([
    {
      drugName: "",
      dosage: "",
      route: "ORAL",
      frequency: "BD",
      duration: "7 days",
      quantity: "",
      instructions: "Take after meals",
    },
  ]);
  const [notes, setNotes] = useState("");
  const [error, setError] = useState<string | null>(null);

  function handleAddItem() {
    setItems((prev) => [
      ...prev,
      {
        drugName: "",
        dosage: "",
        route: "ORAL",
        frequency: "BD",
        duration: "7 days",
        quantity: "",
        instructions: "",
      },
    ]);
  }

  function handleRemoveItem(index: number) {
    if (items.length <= 1) {
      setItems([
        {
          drugName: "",
          dosage: "",
          route: "ORAL",
          frequency: "BD",
          duration: "7 days",
          quantity: "",
          instructions: "",
        },
      ]);
      return;
    }
    setItems((prev) => prev.filter((_, i) => i !== index));
  }

  function handleUpdateItem(index: number, field: keyof PrescriptionLineItem, value: string) {
    setItems((prev) =>
      prev.map((item, i) => (i === index ? { ...item, [field]: value } : item))
    );
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    const validItems = items.filter((i) => i.drugName.trim().length > 0 && i.dosage.trim().length > 0);
    if (validItems.length === 0) {
      setError("Please specify drug name and dosage for each medication line.");
      return;
    }
    setError(null);
    await onSavePrescription({ notes: notes.trim() || undefined, items: validItems });
    // Reset form
    setItems([
      {
        drugName: "",
        dosage: "",
        route: "ORAL",
        frequency: "BD",
        duration: "7 days",
        quantity: "",
        instructions: "",
      },
    ]);
    setNotes("");
  }

  return (
    <div className="space-y-4">
      {/* Existing Saved Prescriptions in this consultation */}
      {existingPrescriptions.length > 0 && (
        <Card className="border-teal-200 bg-teal-50/30">
          <CardContent className="p-4 space-y-3">
            <div className="flex items-center gap-2 border-b border-teal-200 pb-2">
              <Pill className="h-4 w-4 text-teal-700" />
              <h4 className="text-xs font-bold text-teal-900 uppercase tracking-wider">
                Active Prescription Orders for this Encounter ({existingPrescriptions.length})
              </h4>
            </div>

            <div className="space-y-3">
              {existingPrescriptions.map((rx) => (
                <div key={rx.id} className="p-3 bg-white rounded-xl border border-teal-200 shadow-xs space-y-2">
                  <div className="flex items-center justify-between text-xs text-slate-500">
                    <span className="font-semibold text-slate-800">Prescription Order #{rx.id.slice(-6)}</span>
                    <span className="font-mono text-[11px]">{new Date(rx.createdAt).toLocaleTimeString()}</span>
                  </div>

                  <div className="divide-y divide-slate-100">
                    {rx.items.map((it) => (
                      <div key={it.id} className="py-1.5 flex items-center justify-between text-xs">
                        <div>
                          <strong className="text-slate-900">{it.drugName}</strong>
                          <span className="text-slate-600 ml-1.5">({it.dosage}, {it.route})</span>
                          <p className="text-[11px] text-slate-500 mt-0.5">
                            {it.frequency} for {it.duration} {it.instructions ? `— ${it.instructions}` : ""}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>

                  {rx.notes && (
                    <p className="text-[11px] text-slate-600 bg-slate-50 p-1.5 rounded border border-slate-100">
                      <strong>Rx Notes:</strong> {rx.notes}
                    </p>
                  )}
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Author New Prescription */}
      {!readOnly && (
        <Card className="border-slate-200 bg-white">
          <CardContent className="p-4 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2">
              <div className="flex items-center gap-2">
                <Pill className="h-4 w-4 text-teal-600" />
                <h3 className="text-sm font-bold text-slate-800">Electronic Prescription (E-Prescribe)</h3>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleAddItem}
                className="h-7 text-xs gap-1 text-teal-700 border-teal-300 bg-teal-50"
              >
                <Plus className="h-3 w-3" />
                Add Medication
              </Button>
            </div>

            {error && (
              <div className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center gap-2">
                <AlertCircle className="h-4 w-4 shrink-0 text-rose-600" />
                {error}
              </div>
            )}

            <form onSubmit={handleSave} className="space-y-3">
              {items.map((item, index) => (
                <div
                  key={index}
                  className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2 text-xs"
                >
                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                    <div className="sm:col-span-4">
                      <Label className="text-[11px] text-slate-500 mb-1 block">Drug / Medication Name *</Label>
                      <Input
                        value={item.drugName}
                        onChange={(e) => handleUpdateItem(index, "drugName", e.target.value)}
                        placeholder="e.g. Amoxicillin, Omeprazole..."
                        className="text-xs h-8 bg-white font-semibold"
                        required
                      />
                    </div>

                    <div className="sm:col-span-2">
                      <Label className="text-[11px] text-slate-500 mb-1 block">Dosage *</Label>
                      <Input
                        value={item.dosage}
                        onChange={(e) => handleUpdateItem(index, "dosage", e.target.value)}
                        placeholder="e.g. 500mg, 20mg"
                        className="text-xs h-8 bg-white"
                        required
                      />
                    </div>

                    <div className="sm:col-span-2">
                      <Label className="text-[11px] text-slate-500 mb-1 block">Route</Label>
                      <Select
                        value={item.route}
                        onValueChange={(v) => handleUpdateItem(index, "route", v)}
                      >
                        <SelectTrigger className="h-8 text-xs bg-white">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="ORAL">Oral (PO)</SelectItem>
                          <SelectItem value="IV">Intravenous (IV)</SelectItem>
                          <SelectItem value="IM">Intramuscular (IM)</SelectItem>
                          <SelectItem value="SC">Subcutaneous (SC)</SelectItem>
                          <SelectItem value="TOPICAL">Topical</SelectItem>
                          <SelectItem value="INHALATION">Inhalation</SelectItem>
                          <SelectItem value="SUBLINGUAL">Sublingual</SelectItem>
                          <SelectItem value="RECTAL">Rectal</SelectItem>
                          <SelectItem value="OPHTHALMIC">Eye Drops</SelectItem>
                          <SelectItem value="OTIC">Ear Drops</SelectItem>
                          <SelectItem value="OTHER">Other</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>

                    <div className="sm:col-span-2">
                      <Label className="text-[11px] text-slate-500 mb-1 block">Frequency</Label>
                      <Select
                        value={item.frequency}
                        onValueChange={(v) => handleUpdateItem(index, "frequency", v)}
                      >
                        <SelectTrigger className="h-8 text-xs bg-white">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {COMMON_FREQUENCIES.map((f) => (
                            <SelectItem key={f.value} value={f.value}>{f.label}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>

                    <div className="sm:col-span-2 flex items-end justify-between gap-2">
                      <div className="w-full">
                        <Label className="text-[11px] text-slate-500 mb-1 block">Duration</Label>
                        <Input
                          value={item.duration}
                          onChange={(e) => handleUpdateItem(index, "duration", e.target.value)}
                          placeholder="e.g. 7 days"
                          className="text-xs h-8 bg-white"
                          required
                        />
                      </div>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => handleRemoveItem(index)}
                        className="h-8 w-8 p-0 shrink-0 text-slate-400 hover:text-rose-600 hover:bg-rose-50"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 pt-1">
                    <div className="sm:col-span-3">
                      <Input
                        value={item.quantity || ""}
                        onChange={(e) => handleUpdateItem(index, "quantity", e.target.value)}
                        placeholder="Quantity (e.g. 21 tabs)"
                        className="text-xs h-7 bg-white text-slate-600"
                      />
                    </div>
                    <div className="sm:col-span-9">
                      <Input
                        value={item.instructions || ""}
                        onChange={(e) => handleUpdateItem(index, "instructions", e.target.value)}
                        placeholder="Patient instructions (e.g. Take 30 mins before breakfast with water)..."
                        className="text-xs h-7 bg-white text-slate-600"
                      />
                    </div>
                  </div>
                </div>
              ))}

              <div className="space-y-1 pt-1">
                <Label className="text-xs font-semibold text-slate-700">Pharmacist Dispensing Instructions (Optional)</Label>
                <Input
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="e.g. Generic substitution permitted; Check patient's penicillin allergy before dispensing."
                  className="text-xs"
                />
              </div>

              <div className="flex justify-end pt-2">
                <Button
                  type="submit"
                  disabled={isSubmitting}
                  className="bg-teal-600 hover:bg-teal-700 text-white gap-1.5 shadow-sm text-xs"
                >
                  <CheckCircle2 className="h-4 w-4" />
                  {isSubmitting ? "Issuing..." : "Issue & Queue for Pharmacy"}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
