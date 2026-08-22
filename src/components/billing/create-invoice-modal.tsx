"use client";

import React, { useState, useEffect } from "react";
import { Modal } from "@/components/shared/modal";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import {
  Plus, Trash2, Calculator, AlertCircle, Receipt
} from "lucide-react";

interface BillingItemInput {
  serviceName: string;
  serviceCode?: string;
  quantity: number;
  unitPrice: number;
  departmentId?: string;
  notes?: string;
}

interface DepartmentOption {
  id: string;
  name: string;
}

interface CreateInvoiceModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initialPatientId?: string;
  initialPatientName?: string;
  initialVisitId?: string;
  onSuccess: (invoice: unknown) => void;
}

export function CreateInvoiceModal({
  open,
  onOpenChange,
  initialPatientId,
  initialPatientName,
  initialVisitId,
  onSuccess,
}: CreateInvoiceModalProps) {
  const [patientId, setPatientId] = useState(initialPatientId || "");
  const [patientSearch, setPatientSearch] = useState(initialPatientName || "");
  const [patientResults, setPatientResults] = useState<Array<{ id: string; fullName: string; patientId: string }>>([]);
  const [selectedPatient, setSelectedPatient] = useState<{ id: string; fullName: string; patientId: string } | null>(
    initialPatientId && initialPatientName
      ? { id: initialPatientId, fullName: initialPatientName, patientId: "" }
      : null
  );

  const [departments, setDepartments] = useState<DepartmentOption[]>([]);
  const [departmentId, setDepartmentId] = useState<string>("ALL");

  const [items, setItems] = useState<BillingItemInput[]>([
    { serviceName: "Clinical Consultation Fee", serviceCode: "SRV-CONS", quantity: 1, unitPrice: 50 },
  ]);

  const [tax, setTax] = useState<number>(0);
  const [discount, setDiscount] = useState<number>(0);
  const [notes, setNotes] = useState("");
  const [dueDate, setDueDate] = useState("");

  const [isSearchingPatients, setIsSearchingPatients] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Load departments
  useEffect(() => {
    async function loadDepts() {
      try {
        const res = await fetch("/api/v1/departments");
        const json = await res.json();
        if (json.success) setDepartments(json.data);
      } catch {
        // Fallback
      }
    }
    loadDepts();
  }, []);

  // Search patients
  useEffect(() => {
    if (!patientSearch || selectedPatient?.fullName === patientSearch) {
      setPatientResults([]);
      return;
    }
    const timer = setTimeout(async () => {
      setIsSearchingPatients(true);
      try {
        const res = await fetch(`/api/v1/patients?search=${encodeURIComponent(patientSearch)}&limit=5`);
        const json = await res.json();
        if (json.success) setPatientResults(json.data);
      } catch {
        // Ignored
      } finally {
        setIsSearchingPatients(false);
      }
    }, 300);
    return () => clearTimeout(timer);
  }, [patientSearch, selectedPatient]);

  // Calculations
  const subtotal = items.reduce((sum, it) => sum + (it.quantity || 0) * (it.unitPrice || 0), 0);
  const totalAmount = Math.max(0, subtotal + (Number(tax) || 0) - (Number(discount) || 0));

  function handleAddItem() {
    setItems((prev) => [
      ...prev,
      { serviceName: "", quantity: 1, unitPrice: 0 },
    ]);
  }

  function handleRemoveItem(index: number) {
    if (items.length <= 1) return;
    setItems((prev) => prev.filter((_, i) => i !== index));
  }

  function handleUpdateItem(index: number, field: keyof BillingItemInput, value: unknown) {
    setItems((prev) =>
      prev.map((it, i) => (i === index ? { ...it, [field]: value } : it))
    );
  }

  // Quick preset items
  function handleAddPreset(name: string, code: string, price: number) {
    setItems((prev) => [
      ...prev,
      { serviceName: name, serviceCode: code, quantity: 1, unitPrice: price },
    ]);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!patientId) {
      setError("Please search and select a patient for this bill.");
      return;
    }

    const hasInvalidItem = items.some((it) => !it.serviceName.trim() || it.unitPrice < 0);
    if (hasInvalidItem) {
      setError("All bill items must have a valid description and non-negative unit price.");
      return;
    }

    setError(null);
    setIsSubmitting(true);

    try {
      const payload = {
        patientId,
        visitId: initialVisitId || null,
        departmentId: departmentId !== "ALL" ? departmentId : null,
        tax: Number(tax) || 0,
        discount: Number(discount) || 0,
        notes: notes.trim() || null,
        dueDate: dueDate || null,
        items: items.map((it) => ({
          serviceName: it.serviceName.trim(),
          serviceCode: it.serviceCode?.trim() || null,
          quantity: Number(it.quantity) || 1,
          unitPrice: Number(it.unitPrice) || 0,
          departmentId: it.departmentId || (departmentId !== "ALL" ? departmentId : null),
        })),
      };

      const res = await fetch("/api/v1/billing/invoices", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const json = await res.json();
      if (!res.ok || !json.success) {
        setError(json.error?.message || "Failed to create invoice");
        return;
      }

      onSuccess(json.data);
      onOpenChange(false);
    } catch {
      setError("Network error while creating invoice");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      title="Create New Patient Bill / Invoice"
      description="Itemize clinical consultation, laboratory, pharmacy, and bed charges with automatic financial calculations."
      className="max-w-3xl"
    >
      <form onSubmit={handleSubmit} className="space-y-4 pt-1">
        {error && (
          <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0 text-rose-600" />
            {error}
          </div>
        )}

        {/* Patient Selection & Department */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <div className="space-y-1 relative">
            <Label className="text-xs font-semibold text-slate-700">Patient *</Label>
            {selectedPatient ? (
              <div className="flex items-center justify-between p-2 rounded-lg bg-teal-50 border border-teal-200 text-xs text-teal-900 font-medium">
                <div>
                  <strong>{selectedPatient.fullName}</strong>
                  {selectedPatient.patientId && (
                    <span className="text-teal-700 ml-1.5 font-mono">({selectedPatient.patientId})</span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedPatient(null);
                    setPatientId("");
                    setPatientSearch("");
                  }}
                  className="text-xs text-teal-700 hover:text-teal-900 underline font-bold"
                >
                  Change
                </button>
              </div>
            ) : (
              <div>
                <Input
                  value={patientSearch}
                  onChange={(e) => setPatientSearch(e.target.value)}
                  placeholder="Type patient name or ID to search..."
                  className="text-xs"
                  required
                />
                {isSearchingPatients && (
                  <p className="text-[11px] text-slate-400 mt-0.5">Searching patients...</p>
                )}
                {patientResults.length > 0 && (
                  <div className="absolute z-20 left-0 right-0 mt-1 bg-white border border-slate-200 rounded-lg shadow-lg overflow-hidden divide-y text-xs">
                    {patientResults.map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => {
                          setSelectedPatient(p);
                          setPatientId(p.id);
                          setPatientSearch(p.fullName);
                          setPatientResults([]);
                        }}
                        className="w-full text-left p-2 hover:bg-slate-50 flex items-center justify-between"
                      >
                        <span className="font-bold text-slate-900">{p.fullName}</span>
                        <span className="font-mono text-slate-500">{p.patientId}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="space-y-1">
            <Label className="text-xs font-semibold text-slate-700">Primary Billing Department</Label>
            <Select value={departmentId} onValueChange={setDepartmentId}>
              <SelectTrigger className="h-9 text-xs">
                <SelectValue placeholder="Select department..." />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">General Hospital Bill</SelectItem>
                {departments.map((d) => (
                  <SelectItem key={d.id} value={d.id}>
                    {d.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        {/* Quick Item Presets */}
        <div className="flex flex-wrap items-center gap-1.5 pt-1">
          <span className="text-[11px] font-bold text-slate-500 uppercase">Quick Add:</span>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-6 text-[11px] px-2"
            onClick={() => handleAddPreset("Full Blood Count (FBC)", "LAB-FBC", 35)}
          >
            + Lab FBC ($35)
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-6 text-[11px] px-2"
            onClick={() => handleAddPreset("Chest X-Ray (PA)", "RAD-CXR", 60)}
          >
            + Chest X-Ray ($60)
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-6 text-[11px] px-2"
            onClick={() => handleAddPreset("Antibiotics & Pharmacy Dispense", "MED-RX", 45)}
          >
            + Medications ($45)
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-6 text-[11px] px-2"
            onClick={() => handleAddPreset("Emergency Triage & Bed Charge", "EMERG-BED", 120)}
          >
            + Emergency Bed ($120)
          </Button>
        </div>

        {/* Multiple Bill Items Table */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <Label className="text-xs font-bold text-slate-800 uppercase tracking-wide">
              Bill Items ({items.length})
            </Label>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleAddItem}
              className="h-7 text-xs gap-1 text-teal-700 border-teal-200 hover:bg-teal-50"
            >
              <Plus className="h-3.5 w-3.5" /> Add Service / Item
            </Button>
          </div>

          <div className="border border-slate-200 rounded-xl overflow-hidden divide-y divide-slate-100 max-h-60 overflow-y-auto">
            {items.map((it, idx) => (
              <div key={idx} className="p-2.5 bg-slate-50/50 flex flex-wrap sm:flex-nowrap items-center gap-2 text-xs">
                <div className="flex-1 min-w-[180px]">
                  <Input
                    value={it.serviceName}
                    onChange={(e) => handleUpdateItem(idx, "serviceName", e.target.value)}
                    placeholder="Service / Item Description (e.g. Doctor Consultation)"
                    className="text-xs h-8 bg-white"
                    required
                  />
                </div>

                <div className="w-20">
                  <Input
                    type="number"
                    min="1"
                    value={it.quantity}
                    onChange={(e) => handleUpdateItem(idx, "quantity", parseInt(e.target.value, 10) || 1)}
                    placeholder="Qty"
                    className="text-xs h-8 bg-white text-center font-mono"
                    required
                  />
                </div>

                <div className="w-24 relative">
                  <span className="absolute left-2 top-2 text-slate-400 font-mono text-xs">$</span>
                  <Input
                    type="number"
                    step="0.01"
                    min="0"
                    value={it.unitPrice}
                    onChange={(e) => handleUpdateItem(idx, "unitPrice", parseFloat(e.target.value) || 0)}
                    placeholder="Unit Price"
                    className="text-xs h-8 bg-white pl-5 font-mono"
                    required
                  />
                </div>

                <div className="w-24 text-right font-mono font-bold text-slate-800 pr-1">
                  ${((it.quantity || 0) * (it.unitPrice || 0)).toFixed(2)}
                </div>

                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  disabled={items.length <= 1}
                  onClick={() => handleRemoveItem(idx)}
                  className="h-8 w-8 p-0 text-slate-400 hover:text-rose-600 shrink-0"
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            ))}
          </div>
        </div>

        {/* Financial Calculation Summary Strip */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 bg-slate-50 p-3.5 rounded-xl border border-slate-200">
          <div>
            <Label className="text-[11px] text-slate-500 mb-1 block">Subtotal</Label>
            <p className="text-base font-bold font-mono text-slate-900">${subtotal.toFixed(2)}</p>
          </div>

          <div>
            <Label className="text-[11px] text-slate-500 mb-1 block">Tax / Surcharge ($)</Label>
            <Input
              type="number"
              step="0.01"
              min="0"
              value={tax}
              onChange={(e) => setTax(parseFloat(e.target.value) || 0)}
              className="text-xs h-8 bg-white font-mono"
            />
          </div>

          <div>
            <Label className="text-[11px] text-slate-500 mb-1 block">Discount / Waiver ($)</Label>
            <Input
              type="number"
              step="0.01"
              min="0"
              value={discount}
              onChange={(e) => setDiscount(parseFloat(e.target.value) || 0)}
              className="text-xs h-8 bg-white font-mono"
            />
          </div>
        </div>

        {/* Total Payable Box */}
        <div className="flex items-center justify-between p-3.5 rounded-xl bg-teal-50 border border-teal-200">
          <div className="flex items-center gap-2">
            <Calculator className="h-5 w-5 text-teal-700" />
            <div>
              <p className="text-xs font-bold text-teal-900 uppercase">Total Payable Balance</p>
              <p className="text-[11px] text-teal-700">Subtotal + Tax - Discount</p>
            </div>
          </div>
          <div className="text-right">
            <span className="text-2xl font-bold font-mono text-teal-950">${totalAmount.toFixed(2)}</span>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1">
            <Label className="text-xs font-semibold text-slate-700">Invoice Notes / Payment Instructions</Label>
            <Input
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g. Co-pay settled; insurance claim pending"
              className="text-xs"
            />
          </div>
          <div className="space-y-1">
            <Label className="text-xs font-semibold text-slate-700">Due Date (Optional)</Label>
            <Input
              type="date"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              className="text-xs"
            />
          </div>
        </div>

        <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
          <Button type="button" variant="outline" size="sm" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            type="submit"
            disabled={isSubmitting}
            className="bg-teal-600 hover:bg-teal-700 text-white gap-1.5 shadow-sm text-xs font-bold"
          >
            <Receipt className="h-4 w-4" />
            {isSubmitting ? "Generating Bill..." : "Create & Issue Invoice"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
