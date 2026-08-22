"use client";

import React, { useState } from "react";
import { Modal } from "@/components/shared/modal";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { Plus, Trash2, Radiation, AlertCircle, CheckCircle2 } from "lucide-react";

const STUDY_TYPES = [
  "X-RAY",
  "CT SCAN (Computed Tomography)",
  "MRI (Magnetic Resonance)",
  "ULTRASOUND (USG)",
  "ECHOCARDIOGRAM (ECHO)",
  "MAMMOGRAM",
  "DOPPLER VASCULAR",
];

export interface RadiologyOrderItem {
  studyType: string;
  bodyPart: string;
  clinicalInfo?: string;
  priority: "ROUTINE" | "URGENT" | "STAT";
}

interface RadiologyOrderModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSubmit: (items: RadiologyOrderItem[]) => Promise<void>;
  isSubmitting?: boolean;
}

export function RadiologyOrderModal({
  open,
  onOpenChange,
  onSubmit,
  isSubmitting = false,
}: RadiologyOrderModalProps) {
  const [items, setItems] = useState<RadiologyOrderItem[]>([
    { studyType: "X-RAY", bodyPart: "Chest (PA & Lateral)", clinicalInfo: "", priority: "ROUTINE" },
  ]);
  const [error, setError] = useState<string | null>(null);

  function handleAddItem() {
    setItems((prev) => [
      ...prev,
      { studyType: "X-RAY", bodyPart: "", clinicalInfo: "", priority: "ROUTINE" },
    ]);
  }

  function handleRemoveItem(index: number) {
    if (items.length <= 1) {
      setItems([{ studyType: "X-RAY", bodyPart: "", clinicalInfo: "", priority: "ROUTINE" }]);
      return;
    }
    setItems((prev) => prev.filter((_, i) => i !== index));
  }

  function handleUpdateItem(index: number, field: keyof RadiologyOrderItem, value: string) {
    setItems((prev) =>
      prev.map((item, i) => (i === index ? { ...item, [field]: value } : item))
    );
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const validItems = items.filter((i) => i.bodyPart.trim().length > 0);
    if (validItems.length === 0) {
      setError("Please specify the anatomical body part for each imaging request.");
      return;
    }
    setError(null);
    await onSubmit(validItems);
    setItems([{ studyType: "X-RAY", bodyPart: "Chest (PA & Lateral)", clinicalInfo: "", priority: "ROUTINE" }]);
  }

  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      title="Order Radiology & Diagnostic Imaging (Phase 7 Ready)"
      description="Request X-Rays, Ultrasound, CT, or MRI studies. Requests are logged for the radiology department queue."
      className="max-w-2xl"
    >
      <form onSubmit={handleSubmit} className="space-y-4 pt-1">
        {error && (
          <div className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0 text-rose-600" />
            {error}
          </div>
        )}

        <div className="flex items-center justify-between">
          <Label className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
            <Radiation className="h-4 w-4 text-indigo-600" />
            Imaging Study Requests ({items.length})
          </Label>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleAddItem}
            className="h-7 text-xs gap-1 text-indigo-700 border-indigo-300 bg-indigo-50"
          >
            <Plus className="h-3 w-3" />
            Add Another Study
          </Button>
        </div>

        <div className="space-y-2.5 max-h-64 overflow-y-auto pr-1">
          {items.map((item, index) => (
            <div
              key={index}
              className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2 text-xs"
            >
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
                <div className="sm:col-span-5">
                  <Label className="text-[11px] text-slate-500 mb-1 block">Modality / Study</Label>
                  <Select
                    value={item.studyType}
                    onValueChange={(v) => handleUpdateItem(index, "studyType", v)}
                  >
                    <SelectTrigger className="h-8 text-xs bg-white">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {STUDY_TYPES.map((st) => (
                        <SelectItem key={st} value={st.split(" ")[0]}>{st}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="sm:col-span-4">
                  <Label className="text-[11px] text-slate-500 mb-1 block">Body Part / Region *</Label>
                  <Input
                    value={item.bodyPart}
                    onChange={(e) => handleUpdateItem(index, "bodyPart", e.target.value)}
                    placeholder="e.g. Chest, Abdomen, Left Knee..."
                    className="text-xs h-8 bg-white"
                    required
                  />
                </div>

                <div className="sm:col-span-2">
                  <Label className="text-[11px] text-slate-500 mb-1 block">Priority</Label>
                  <Select
                    value={item.priority}
                    onValueChange={(v) => handleUpdateItem(index, "priority", v)}
                  >
                    <SelectTrigger className="h-8 text-xs bg-white">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="ROUTINE">Routine</SelectItem>
                      <SelectItem value="URGENT">Urgent</SelectItem>
                      <SelectItem value="STAT">STAT (Emerg)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="sm:col-span-1 flex justify-end pt-4 sm:pt-0">
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => handleRemoveItem(index)}
                    className="h-8 w-8 p-0 text-slate-400 hover:text-rose-600 hover:bg-rose-50"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </div>

              <Input
                value={item.clinicalInfo || ""}
                onChange={(e) => handleUpdateItem(index, "clinicalInfo", e.target.value)}
                placeholder="Clinical indication / rule out (e.g. Suspected fracture after fall, evaluate consolidation)..."
                className="text-xs h-7 bg-white text-slate-600"
              />
            </div>
          ))}
        </div>

        <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
          <Button type="button" variant="outline" size="sm" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            type="submit"
            disabled={isSubmitting}
            className="bg-indigo-600 hover:bg-indigo-700 text-white gap-1.5 shadow-sm text-xs"
          >
            <CheckCircle2 className="h-4 w-4" />
            {isSubmitting ? "Ordering..." : "Submit Radiology Orders"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
