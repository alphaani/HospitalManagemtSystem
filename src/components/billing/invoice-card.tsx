"use client";

import React, { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { formatDate } from "@/lib/utils";
import {
  Receipt, Clock,
  ChevronDown, ChevronUp, XCircle,
  CreditCard
} from "lucide-react";
import { ReceiptData } from "./receipt-modal";

export interface InvoiceCardData {
  id: string;
  invoiceNumber: string;
  status: "PENDING" | "PARTIALLY_PAID" | "PAID" | "CANCELLED" | "REFUNDED";
  subtotal: number;
  tax: number;
  discount: number;
  totalAmount: number;
  paidAmount: number;
  outstandingBalance: number;
  notes: string | null;
  dueDate: string | null;
  createdAt: string;
  patient: {
    id: string;
    patientId: string;
    fullName: string;
    phone: string;
    gender: string;
    dateOfBirth: string;
  };
  department?: { id: string; name: string } | null;
  createdBy: {
    id: string;
    staffId: string;
    fullName: string;
    professionalRole: string;
  };
  items: Array<{
    id: string;
    serviceName: string;
    quantity: number;
    unitPrice: number;
    totalPrice: number;
    department?: { name: string } | null;
  }>;
  payments: Array<{
    id: string;
    receiptNumber: string;
    amount: number;
    paymentMethod: string;
    transactionReference: string | null;
    paymentDate: string;
    receivedBy: { id: string; fullName: string; staffId: string };
  }>;
}

const STATUS_CONFIG: Record<
  string,
  { label: string; bg: string; text: string; border: string }
> = {
  PENDING: {
    label: "Pending Payment",
    bg: "bg-amber-50",
    text: "text-amber-800",
    border: "border-amber-200",
  },
  PARTIALLY_PAID: {
    label: "Partially Paid",
    bg: "bg-blue-50",
    text: "text-blue-800",
    border: "border-blue-200",
  },
  PAID: {
    label: "Paid in Full",
    bg: "bg-emerald-50",
    text: "text-emerald-800",
    border: "border-emerald-200",
  },
  CANCELLED: {
    label: "Cancelled",
    bg: "bg-slate-50",
    text: "text-slate-500",
    border: "border-slate-200",
  },
  REFUNDED: {
    label: "Refunded",
    bg: "bg-purple-50",
    text: "text-purple-800",
    border: "border-purple-200",
  },
};

interface InvoiceCardProps {
  invoice: InvoiceCardData;
  onOpenPayment?: (invoice: InvoiceCardData) => void;
  onOpenReceipt?: (receipt: ReceiptData) => void;
  onCancelInvoice?: (invoice: InvoiceCardData) => void;
  isProcessing?: boolean;
}

export function InvoiceCard({
  invoice,
  onOpenPayment,
  onOpenReceipt,
  onCancelInvoice,
  isProcessing = false,
}: InvoiceCardProps) {
  const [expanded, setExpanded] = useState(false);

  const statusStyle = STATUS_CONFIG[invoice.status] || STATUS_CONFIG.PENDING;
  const isPaid = invoice.status === "PAID";
  const isCancelled = invoice.status === "CANCELLED";
  const percentPaid = invoice.totalAmount > 0
    ? Math.min(100, Math.round((invoice.paidAmount / invoice.totalAmount) * 100))
    : 0;

  return (
    <Card className={`border ${statusStyle.border} bg-white hover:shadow-sm transition-shadow`}>
      <CardContent className="p-4 space-y-3">
        {/* Top Header */}
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className={`h-9 w-9 rounded-xl ${statusStyle.bg} border ${statusStyle.border} flex items-center justify-center shrink-0`}>
              <Receipt className={`h-4.5 w-4.5 ${statusStyle.text}`} />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-bold text-sm text-slate-900">{invoice.invoiceNumber}</span>
                <Badge className={`${statusStyle.bg} ${statusStyle.text} border ${statusStyle.border} text-[11px] font-bold px-2 py-0.5`}>
                  {statusStyle.label}
                </Badge>
              </div>
              <p className="text-[11px] text-slate-500 flex items-center gap-1 mt-0.5">
                <Clock className="h-3 w-3" />
                <span>{formatDate(invoice.createdAt)}</span>
                {invoice.department && (
                  <>
                    <span>•</span>
                    <span>{invoice.department.name}</span>
                  </>
                )}
              </p>
            </div>
          </div>

          <div className="text-right">
            <span className="text-lg font-bold font-mono text-slate-900">
              ${invoice.totalAmount.toFixed(2)}
            </span>
            {invoice.outstandingBalance > 0 && !isCancelled && (
              <p className="text-[11px] font-mono text-rose-600 font-bold">
                Due: ${invoice.outstandingBalance.toFixed(2)}
              </p>
            )}
          </div>
        </div>

        {/* Patient Demographic Banner */}
        <div className="flex items-center justify-between p-2.5 rounded-lg bg-slate-50 border border-slate-100 text-xs">
          <div>
            <span className="text-slate-500">Patient: </span>
            <strong className="text-slate-800">{invoice.patient.fullName}</strong>
            <span className="font-mono text-slate-500 ml-1.5">({invoice.patient.patientId})</span>
          </div>
          {invoice.patient.phone && (
            <span className="text-slate-500 font-mono text-[11px]">{invoice.patient.phone}</span>
          )}
        </div>

        {/* Payment Progress Bar */}
        {!isCancelled && (
          <div className="space-y-1">
            <div className="flex items-center justify-between text-[11px] font-mono">
              <span className="text-emerald-700 font-bold">Paid: ${invoice.paidAmount.toFixed(2)} ({percentPaid}%)</span>
              <span className="text-slate-500">Balance: ${invoice.outstandingBalance.toFixed(2)}</span>
            </div>
            <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
              <div
                className={`h-full transition-all duration-300 ${
                  isPaid ? "bg-emerald-500" : percentPaid > 0 ? "bg-blue-500" : "bg-slate-200"
                }`}
                style={{ width: `${percentPaid}%` }}
              />
            </div>
          </div>
        )}

        {/* Itemized Services Preview */}
        <div className="p-2.5 rounded-lg border border-slate-200 bg-slate-50/50 text-xs space-y-1">
          <div className="flex items-center justify-between font-bold text-[11px] text-slate-600 uppercase">
            <span>Billed Items ({invoice.items.length})</span>
            <span>Total: ${invoice.subtotal.toFixed(2)}</span>
          </div>

          <div className="space-y-1 pt-1">
            {invoice.items.slice(0, expanded ? undefined : 2).map((it) => (
              <div key={it.id} className="flex items-center justify-between text-xs">
                <span className="text-slate-700 font-medium">
                  {it.serviceName} <span className="text-slate-400 font-mono text-[11px]">({it.quantity}x)</span>
                </span>
                <span className="font-mono font-semibold text-slate-800">${it.totalPrice.toFixed(2)}</span>
              </div>
            ))}

            {invoice.items.length > 2 && (
              <button
                type="button"
                onClick={() => setExpanded((v) => !v)}
                className="text-[11px] text-teal-700 font-bold flex items-center gap-0.5 pt-1 hover:text-teal-900"
              >
                {expanded ? (
                  <>
                    <ChevronUp className="h-3 w-3" /> Hide line items
                  </>
                ) : (
                  <>
                    <ChevronDown className="h-3 w-3" /> +{invoice.items.length - 2} more items
                  </>
                )}
              </button>
            )}
          </div>
        </div>

        {/* Payment Receipts Strip (if any payments recorded) */}
        {invoice.payments.length > 0 && onOpenReceipt && (
          <div className="space-y-1.5 pt-1">
            <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wide">
              Payment Receipts ({invoice.payments.length})
            </span>
            <div className="flex flex-wrap gap-1.5">
              {invoice.payments.map((p) => (
                <Button
                  key={p.id}
                  variant="outline"
                  size="sm"
                  onClick={() =>
                    onOpenReceipt({
                      id: p.id,
                      receiptNumber: p.receiptNumber,
                      amount: p.amount,
                      paymentMethod: p.paymentMethod,
                      transactionReference: p.transactionReference,
                      paymentDate: p.paymentDate,
                      patient: invoice.patient,
                      invoice: {
                        id: invoice.id,
                        invoiceNumber: invoice.invoiceNumber,
                        totalAmount: invoice.totalAmount,
                        paidAmount: invoice.paidAmount,
                        outstandingBalance: invoice.outstandingBalance,
                        status: invoice.status,
                        items: invoice.items,
                      },
                      receivedBy: p.receivedBy,
                    })
                  }
                  className="h-7 text-xs font-mono gap-1 text-emerald-800 border-emerald-200 bg-emerald-50/50 hover:bg-emerald-100"
                >
                  <Receipt className="h-3 w-3" />
                  {p.receiptNumber} (${p.amount.toFixed(2)})
                </Button>
              ))}
            </div>
          </div>
        )}

        {/* Invoice Notes */}
        {invoice.notes && (
          <p className="text-[11px] text-slate-500 bg-slate-50 p-2 rounded-lg border border-slate-100">
            <strong>Notes: </strong>{invoice.notes}
          </p>
        )}

        {/* Action Controls */}
        <div className="flex items-center justify-between pt-1 border-t border-slate-100 gap-2">
          <span className="text-[11px] text-slate-400 font-mono">
            Billed by: {invoice.createdBy.fullName}
          </span>

          <div className="flex items-center gap-1.5">
            {!isPaid && !isCancelled && onOpenPayment && (
              <Button
                size="sm"
                onClick={() => onOpenPayment(invoice)}
                disabled={isProcessing}
                className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold gap-1 shadow-sm h-8"
              >
                <CreditCard className="h-3.5 w-3.5" />
                Record Payment
              </Button>
            )}

            {!isPaid && !isCancelled && invoice.payments.length === 0 && onCancelInvoice && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => onCancelInvoice(invoice)}
                disabled={isProcessing}
                className="text-rose-600 border-rose-200 hover:bg-rose-50 text-xs font-bold h-8"
              >
                <XCircle className="h-3.5 w-3.5" />
                Cancel
              </Button>
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
