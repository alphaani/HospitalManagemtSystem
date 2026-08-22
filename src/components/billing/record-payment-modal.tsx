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
  DollarSign, CreditCard, Landmark, Smartphone, MoreHorizontal,
  AlertCircle, ShieldCheck
} from "lucide-react";

export interface InvoicePaymentTarget {
  id: string;
  invoiceNumber: string;
  patient: {
    id: string;
    fullName: string;
    patientId: string;
  };
  totalAmount: number;
  paidAmount: number;
  outstandingBalance: number;
}

interface RecordPaymentModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  invoice: InvoicePaymentTarget | null;
  onSuccess: (result: { payment: unknown; invoice: unknown }) => void;
}

export function RecordPaymentModal({
  open,
  onOpenChange,
  invoice,
  onSuccess,
}: RecordPaymentModalProps) {
  const [amount, setAmount] = useState<number>(0);
  const [paymentMethod, setPaymentMethod] = useState<"CASH" | "CARD" | "BANK" | "MOBILE_MONEY" | "OTHER">("CASH");
  const [transactionReference, setTransactionReference] = useState("");
  const [notes, setNotes] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (invoice) {
      setAmount(invoice.outstandingBalance);
      setError(null);
    }
  }, [invoice]);

  if (!invoice) return null;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!amount || amount <= 0) {
      setError("Payment amount must be greater than zero.");
      return;
    }

    if (amount > (invoice?.outstandingBalance || 0) + 0.001) {
      setError(
        `Payment amount ($${amount.toFixed(2)}) cannot exceed outstanding balance ($${invoice?.outstandingBalance.toFixed(2)}).`
      );
      return;
    }

    setError(null);
    setIsSubmitting(true);

    try {
      const res = await fetch("/api/v1/billing/payments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          invoiceId: invoice?.id,
          amount: Number(amount),
          paymentMethod,
          transactionReference: transactionReference.trim() || null,
          notes: notes.trim() || null,
        }),
      });

      const json = await res.json();
      if (!res.ok || !json.success) {
        setError(json.error?.message || "Failed to record payment");
        return;
      }

      onSuccess(json.data);
      onOpenChange(false);
    } catch {
      setError("Network error recording payment");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      title={`Record Payment — ${invoice.invoiceNumber}`}
      description={`Accept payment for ${invoice.patient.fullName} (${invoice.patient.patientId}).`}
      className="max-w-lg"
    >
      <form onSubmit={handleSubmit} className="space-y-4 pt-1">
        {error && (
          <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0 text-rose-600" />
            {error}
          </div>
        )}

        {/* Invoice Summary Card */}
        <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 grid grid-cols-3 gap-2 text-center text-xs">
          <div>
            <span className="text-[11px] text-slate-500 block">Total Bill</span>
            <span className="text-sm font-bold font-mono text-slate-900">${invoice.totalAmount.toFixed(2)}</span>
          </div>
          <div>
            <span className="text-[11px] text-slate-500 block">Already Paid</span>
            <span className="text-sm font-bold font-mono text-emerald-700">${invoice.paidAmount.toFixed(2)}</span>
          </div>
          <div className="border-l border-slate-200 pl-2">
            <span className="text-[11px] text-rose-600 font-bold block">Outstanding</span>
            <span className="text-base font-bold font-mono text-rose-700">${invoice.outstandingBalance.toFixed(2)}</span>
          </div>
        </div>

        {/* Payment Amount */}
        <div className="space-y-1">
          <div className="flex items-center justify-between">
            <Label className="text-xs font-semibold text-slate-700">Payment Amount ($) *</Label>
            <button
              type="button"
              onClick={() => setAmount(invoice.outstandingBalance)}
              className="text-[11px] text-teal-700 hover:text-teal-900 font-bold underline"
            >
              Pay Full (${invoice.outstandingBalance.toFixed(2)})
            </button>
          </div>
          <div className="relative">
            <span className="absolute left-3 top-2.5 text-slate-400 font-mono text-sm">$</span>
            <Input
              type="number"
              step="0.01"
              min="0.01"
              max={invoice.outstandingBalance}
              value={amount}
              onChange={(e) => setAmount(parseFloat(e.target.value) || 0)}
              className="pl-7 text-sm font-mono font-bold text-slate-900"
              required
            />
          </div>
        </div>

        {/* Payment Method Selector */}
        <div className="space-y-1">
          <Label className="text-xs font-semibold text-slate-700">Payment Method *</Label>
          <Select
            value={paymentMethod}
            onValueChange={(v) => setPaymentMethod(v as typeof paymentMethod)}
          >
            <SelectTrigger className="h-9 text-xs">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="CASH">
                <div className="flex items-center gap-2">
                  <DollarSign className="h-3.5 w-3.5 text-emerald-600" /> Cash (Counter POS)
                </div>
              </SelectItem>
              <SelectItem value="CARD">
                <div className="flex items-center gap-2">
                  <CreditCard className="h-3.5 w-3.5 text-blue-600" /> Debit / Credit Card (POS Terminal)
                </div>
              </SelectItem>
              <SelectItem value="MOBILE_MONEY">
                <div className="flex items-center gap-2">
                  <Smartphone className="h-3.5 w-3.5 text-purple-600" /> Mobile Money (M-Pesa / Airtel / Tigo)
                </div>
              </SelectItem>
              <SelectItem value="BANK">
                <div className="flex items-center gap-2">
                  <Landmark className="h-3.5 w-3.5 text-indigo-600" /> Bank Transfer / Wire / Cheque
                </div>
              </SelectItem>
              <SelectItem value="OTHER">
                <div className="flex items-center gap-2">
                  <MoreHorizontal className="h-3.5 w-3.5 text-slate-600" /> Other Payment Method
                </div>
              </SelectItem>
            </SelectContent>
          </Select>
        </div>

        {/* Transaction Reference */}
        <div className="space-y-1">
          <Label className="text-xs font-semibold text-slate-700">
            Transaction Reference / Approval Code / Slip #
          </Label>
          <Input
            value={transactionReference}
            onChange={(e) => setTransactionReference(e.target.value)}
            placeholder="e.g. MPESA-QW99124, POS-AUTH-44129, CHK-8812"
            className="text-xs font-mono"
          />
        </div>

        {/* Notes */}
        <div className="space-y-1">
          <Label className="text-xs font-semibold text-slate-700">Cashier Notes (Optional)</Label>
          <Input
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="e.g. Paid in cash at reception cashier counter 1"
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
            <ShieldCheck className="h-4 w-4" />
            {isSubmitting ? "Recording..." : `Confirm Payment ($${(amount || 0).toFixed(2)})`}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
