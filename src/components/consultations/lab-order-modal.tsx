"use client";

import React, { useState } from "react";
import { Modal } from "@/components/shared/modal";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { Plus, Trash2, FlaskConical, AlertCircle, CheckCircle2 } from "lucide-react";

const COMMON_LAB_TESTS = [
  { name: "Full Blood Count (FBC/CBC)", code: "FBC" },
  { name: "Comprehensive Metabolic Panel (CMP)", code: "CMP" },
  { name: "Liver Function Tests (LFT)", code: "LFT" },
  { name: "Renal Function Tests / U&E", code: "RFT" },
  { name: "Lipid Profile (Cholesterol, HDL, LDL, Trig)", code: "LIPID" },
  { name: "Fasting Blood Glucose / HbA1c", code: "GLU_A1C" },
  { name: "Urinalysis with Microscopic Exam", code: "URINE" },
  { name: "C-Reactive Protein (CRP)", code: "CRP" },
  { name: "Thyroid Stimulating Hormone (TSH)", code: "TSH" },
  { name: "H. Pylori Stool Antigen", code: "HPYL" },
  { name: "Blood Culture & Sensitivity", code: "BCX" },
  { name: "Coagulation Profile (PT/INR, aPTT)", code: "COAG" },
];

export interface LabOrderItem {
  testName: string;
  testCode?: string;
  priority: "ROUTINE" | "URGENT" | "STAT";
  clinicalNotes?: string;
}

interface LabOrderModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSubmit: (items: LabOrderItem[]) => Promise<void>;
  isSubmitting?: boolean;
}

export function LabOrderModal({
  open,
  onOpenChange,
  onSubmit,
  isSubmitting = false,
}: LabOrderModalProps) {
  const [items, setItems] = useState<LabOrderItem[]>([
    { testName: "", testCode: "", priority: "ROUTINE", clinicalNotes: "" },
  ]);
  const [error, setError] = useState<string | null>(null);

  function handleAddQuickTest(test: { name: string; code: string }) {
    // Avoid duplicate in form
    if (items.some((i) => i.testName === test.name)) return;
    setItems((prev) => {
      // If the first row is empty, replace it
      if (prev.length === 1 && !prev[0].testName) {
        return [{ testName: test.name, testCode: test.code, priority: "ROUTINE", clinicalNotes: "" }];
      }
      return [...prev, { testName: test.name, testCode: test.code, priority: "ROUTINE", clinicalNotes: "" }];
    });
  }

  function handleAddItem() {
    setItems((prev) => [
      ...prev,
      { testName: "", testCode: "", priority: "ROUTINE", clinicalNotes: "" },
    ]);
  }

  function handleRemoveItem(index: number) {
    if (items.length <= 1) {
      setItems([{ testName: "", testCode: "", priority: "ROUTINE", clinicalNotes: "" }]);
      return;
    }
    setItems((prev) => prev.filter((_, i) => i !== index));
  }

  function handleUpdateItem(index: number, field: keyof LabOrderItem, value: string) {
    setItems((prev) =>
      prev.map((item, i) => (i === index ? { ...item, [field]: value } : item))
    );
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const validItems = items.filter((i) => i.testName.trim().length > 0);
    if (validItems.length === 0) {
      setError("Please select or enter at least one laboratory test.");
      return;
    }
    setError(null);
    await onSubmit(validItems);
    setItems([{ testName: "", testCode: "", priority: "ROUTINE", clinicalNotes: "" }]);
  }

  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      title="Order Laboratory Diagnostics (Phase 7 Ready)"
      description="Select standard diagnostic panels or input custom pathology investigations. Requisitions are queued for laboratory processing."
      className="max-w-2xl"
    >
      <form onSubmit={handleSubmit} className="space-y-4 pt-1">
        {error && (
          <div className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0 text-rose-600" />
            {error}
          </div>
        )}

        {/* Quick Test Pickers */}
        <div className="space-y-1.5">
          <Label className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
            Quick Diagnostic Panels
          </Label>
          <div className="flex flex-wrap gap-1.5">
            {COMMON_LAB_TESTS.map((test) => {
              const isSelected = items.some((i) => i.testName === test.name);
              return (
                <button
                  key={test.code}
                  type="button"
                  onClick={() => handleAddQuickTest(test)}
                  className={`text-xs px-2.5 py-1 rounded-lg border transition-all ${
                    isSelected
                      ? "bg-teal-600 text-white border-teal-600 font-bold"
                      : "bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100"
                  }`}
                >
                  {test.name}
                </button>
              );
            })}
          </div>
        </div>

        {/* Test Items Table */}
        <div className="space-y-3 pt-2">
          <div className="flex items-center justify-between">
            <Label className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
              <FlaskConical className="h-4 w-4 text-teal-600" />
              Requisition Item List ({items.filter((i) => i.testName).length})
            </Label>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleAddItem}
              className="h-7 text-xs gap-1 text-teal-700 border-teal-300 bg-teal-50"
            >
              <Plus className="h-3 w-3" />
              Add Custom Test
            </Button>
          </div>

          <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
            {items.map((item, index) => (
              <div
                key={index}
                className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2 text-xs"
              >
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
                  <div className="sm:col-span-7">
                    <Input
                      value={item.testName}
                      onChange={(e) => handleUpdateItem(index, "testName", e.target.value)}
                      placeholder="e.g. Serum Electrolytes, Dengue NS1..."
                      className="text-xs h-8 bg-white"
                      required
                    />
                  </div>
                  <div className="sm:col-span-4">
                    <Select
                      value={item.priority}
                      onValueChange={(v) => handleUpdateItem(index, "priority", v)}
                    >
                      <SelectTrigger className="h-8 text-xs bg-white">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="ROUTINE">Routine</SelectItem>
                        <SelectItem value="URGENT">Urgent (Priority)</SelectItem>
                        <SelectItem value="STAT">STAT (Immediate Emergency)</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="sm:col-span-1 flex justify-end">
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
                  value={item.clinicalNotes || ""}
                  onChange={(e) => handleUpdateItem(index, "clinicalNotes", e.target.value)}
                  placeholder="Clinical indication / specimen notes (e.g. Fasting sample, suspect infection)..."
                  className="text-xs h-7 bg-white text-slate-600"
                />
              </div>
            ))}
          </div>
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
            <CheckCircle2 className="h-4 w-4" />
            {isSubmitting ? "Submitting Orders..." : "Submit Lab Orders"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
