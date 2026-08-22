"use client";

import React, { useRef } from "react";
import { Modal } from "@/components/shared/modal";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { formatDate } from "@/lib/utils";
import {
  Printer, Building2
} from "lucide-react";

export interface ReceiptData {
  id: string;
  receiptNumber: string;
  amount: number;
  paymentMethod: string;
  transactionReference: string | null;
  paymentDate: string;
  patient: {
    id: string;
    patientId: string;
    fullName: string;
    phone?: string;
  };
  invoice: {
    id: string;
    invoiceNumber: string;
    totalAmount: number;
    paidAmount: number;
    outstandingBalance: number;
    status: string;
    items?: Array<{
      id: string;
      serviceName: string;
      quantity: number;
      unitPrice: number;
      totalPrice: number;
    }>;
  };
  receivedBy: {
    id: string;
    fullName: string;
    staffId: string;
  };
}

interface ReceiptModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  receipt: ReceiptData | null;
}

export function ReceiptModal({ open, onOpenChange, receipt }: ReceiptModalProps) {
  const printRef = useRef<HTMLDivElement>(null);

  if (!receipt) return null;

  function handlePrint() {
    window.print();
  }

  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      title={`Payment Receipt — #${receipt.receiptNumber}`}
      description="Official digital receipt for healthcare services rendered."
      className="max-w-xl print:m-0 print:p-0 print:border-none print:shadow-none"
    >
      <div className="space-y-4 pt-1">
        {/* Printable Receipt Canvas */}
        <div
          ref={printRef}
          className="p-5 rounded-2xl bg-slate-50 border border-slate-200 text-slate-800 space-y-4 font-sans print:bg-white print:p-0 print:border-none"
        >
          {/* Header */}
          <div className="flex items-start justify-between border-b border-slate-200 pb-3">
            <div>
              <div className="flex items-center gap-1.5 text-teal-800 font-bold text-base">
                <Building2 className="h-5 w-5" />
                <span>Metro General Hospital</span>
              </div>
              <p className="text-[11px] text-slate-500 mt-0.5">
                Central Healthcare & Diagnostics • Cashier Counter
              </p>
            </div>
            <div className="text-right">
              <Badge className="bg-emerald-600 text-white font-bold text-[11px]">
                PAYMENT CONFIRMED
              </Badge>
              <p className="text-xs font-mono font-bold text-slate-700 mt-1">
                {receipt.receiptNumber}
              </p>
            </div>
          </div>

          {/* Details Grid */}
          <div className="grid grid-cols-2 gap-3 text-xs bg-white p-3 rounded-xl border border-slate-100">
            <div>
              <span className="text-[11px] text-slate-400 block font-medium">Billed To (Patient):</span>
              <p className="font-bold text-slate-900 mt-0.5">{receipt.patient.fullName}</p>
              <p className="text-[11px] text-slate-500 font-mono">
                Patient ID: {receipt.patient.patientId}
                {receipt.patient.phone ? ` • ${receipt.patient.phone}` : ""}
              </p>
            </div>

            <div className="text-right">
              <span className="text-[11px] text-slate-400 block font-medium">Receipt Details:</span>
              <p className="font-mono font-semibold text-slate-700 mt-0.5">
                {formatDate(receipt.paymentDate)}
              </p>
              <p className="text-[11px] text-slate-500">
                Invoice Ref: <strong className="font-mono text-slate-700">{receipt.invoice.invoiceNumber}</strong>
              </p>
            </div>
          </div>

          {/* Line items if present */}
          {receipt.invoice.items && receipt.invoice.items.length > 0 && (
            <div className="space-y-1.5">
              <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wide">
                Services & Medical Items Billed
              </span>
              <div className="bg-white rounded-xl border border-slate-100 divide-y divide-slate-100 text-xs overflow-hidden">
                {receipt.invoice.items.map((it) => (
                  <div key={it.id} className="p-2 flex items-center justify-between">
                    <div>
                      <span className="font-semibold text-slate-800">{it.serviceName}</span>
                      <span className="text-slate-400 ml-1.5 font-mono">
                        ({it.quantity} × ${it.unitPrice.toFixed(2)})
                      </span>
                    </div>
                    <span className="font-mono font-bold text-slate-800">
                      ${it.totalPrice.toFixed(2)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Payment Breakdown Strip */}
          <div className="bg-emerald-50/70 border border-emerald-200 p-3.5 rounded-xl space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="text-emerald-900 font-medium">Payment Method:</span>
              <span className="font-bold text-emerald-950 uppercase">{receipt.paymentMethod.replace("_", " ")}</span>
            </div>
            {receipt.transactionReference && (
              <div className="flex items-center justify-between text-xs">
                <span className="text-emerald-900 font-medium">Transaction Reference / Slip:</span>
                <span className="font-mono font-bold text-emerald-950">{receipt.transactionReference}</span>
              </div>
            )}
            <div className="flex items-center justify-between text-sm pt-1 border-t border-emerald-200">
              <span className="font-bold text-emerald-950">Amount Paid This Receipt:</span>
              <span className="text-xl font-bold font-mono text-emerald-900">${receipt.amount.toFixed(2)}</span>
            </div>
          </div>

          {/* Invoice Balances Summary */}
          <div className="flex items-center justify-between text-xs p-2.5 rounded-lg bg-white border border-slate-100">
            <div>
              <span className="text-slate-500">Invoice Total: </span>
              <strong className="font-mono text-slate-800">${receipt.invoice.totalAmount.toFixed(2)}</strong>
            </div>
            <div>
              <span className="text-slate-500">Remaining Balance: </span>
              <strong
                className={`font-mono ${
                  receipt.invoice.outstandingBalance > 0 ? "text-rose-600 font-bold" : "text-emerald-700 font-bold"
                }`}
              >
                ${receipt.invoice.outstandingBalance.toFixed(2)}
              </strong>
            </div>
          </div>

          {/* Cashier Footer */}
          <div className="flex items-center justify-between text-[11px] text-slate-400 font-mono pt-2 border-t border-slate-200">
            <span>Cashier: {receipt.receivedBy.fullName} ({receipt.receivedBy.staffId})</span>
            <span>Thank you for choosing Metro General Hospital</span>
          </div>
        </div>

        {/* Modal Action Controls */}
        <div className="flex justify-end gap-2 pt-2 border-t border-slate-100 print:hidden">
          <Button variant="outline" size="sm" onClick={() => onOpenChange(false)}>
            Close
          </Button>
          <Button
            size="sm"
            onClick={handlePrint}
            className="bg-teal-600 hover:bg-teal-700 text-white gap-1.5 shadow-sm text-xs font-bold"
          >
            <Printer className="h-4 w-4" />
            Print Receipt
          </Button>
        </div>
      </div>
    </Modal>
  );
}
