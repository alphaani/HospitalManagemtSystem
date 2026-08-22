"use client";

import React, { useState, useEffect, useCallback } from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { SearchInput } from "@/components/shared/search-input";
import { ReceiptModal, ReceiptData } from "@/components/billing/receipt-modal";
import { formatDate } from "@/lib/utils";
import {
  Receipt, DollarSign, RefreshCw, CreditCard, Landmark,
  Smartphone, ShieldCheck, Printer
} from "lucide-react";

interface PaymentRecord {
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
    phone: string;
  };
  invoice: {
    id: string;
    invoiceNumber: string;
    totalAmount: number;
    status: string;
  };
  receivedBy: {
    id: string;
    fullName: string;
    staffId: string;
  };
}

export default function PaymentsLedgerPage() {
  const [payments, setPayments] = useState<PaymentRecord[]>([]);
  const [methodFilter, setMethodFilter] = useState<string>("ALL");
  const [search, setSearch] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [activeReceipt, setActiveReceipt] = useState<ReceiptData | null>(null);

  const fetchPayments = useCallback(async () => {
    setIsLoading(true);
    try {
      const query = new URLSearchParams({
        limit: "100",
        ...(methodFilter !== "ALL" ? { paymentMethod: methodFilter } : {}),
        ...(search ? { search } : {}),
      });

      const res = await fetch(`/api/v1/billing/payments?${query}`);
      const json = await res.json();
      if (json.success) {
        setPayments(json.data);
      }
    } catch {
      // Ignored
    } finally {
      setIsLoading(false);
    }
  }, [methodFilter, search]);

  useEffect(() => {
    fetchPayments();
  }, [fetchPayments]);

  const totalCollected = payments.reduce((sum, p) => sum + p.amount, 0);

  function getMethodIcon(method: string) {
    switch (method) {
      case "CARD":
        return <CreditCard className="h-3.5 w-3.5 text-blue-600" />;
      case "BANK":
        return <Landmark className="h-3.5 w-3.5 text-indigo-600" />;
      case "MOBILE_MONEY":
        return <Smartphone className="h-3.5 w-3.5 text-purple-600" />;
      default:
        return <DollarSign className="h-3.5 w-3.5 text-emerald-600" />;
    }
  }

  return (
    <div className="space-y-6 max-w-[1400px]">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl font-bold text-slate-900">Payments & Receipts Ledger</h1>
            <Badge className="bg-emerald-600 text-white font-bold text-xs">
              Cashier Journal
            </Badge>
          </div>
          <p className="text-sm text-slate-500 mt-0.5">
            Audit-safe journal of all patient payments, POS transaction slips, and digital receipts
          </p>
        </div>

        <Button
          variant="outline"
          size="sm"
          onClick={fetchPayments}
          disabled={isLoading}
          className="gap-1.5 text-xs text-slate-600"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${isLoading ? "animate-spin" : ""}`} />
          Refresh Journal
        </Button>
      </div>

      {/* KPI Stats Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <Card className="border border-emerald-200 bg-emerald-50/40">
          <CardContent className="pt-3.5 pb-3 px-3.5">
            <span className="text-[11px] font-bold text-emerald-800 uppercase">Filtered Revenue</span>
            <p className="text-2xl font-bold font-mono text-emerald-950 mt-1">
              ${totalCollected.toFixed(2)}
            </p>
            <p className="text-[11px] text-emerald-700 font-medium mt-1">Total across {payments.length} receipts</p>
          </CardContent>
        </Card>

        <Card className="border border-slate-200 bg-white">
          <CardContent className="pt-3.5 pb-3 px-3.5">
            <span className="text-[11px] font-bold text-slate-500 uppercase">Receipts Issued</span>
            <p className="text-2xl font-bold font-mono text-slate-900 mt-1">
              {payments.length}
            </p>
            <p className="text-[11px] text-slate-400 mt-1">Verified cashier transactions</p>
          </CardContent>
        </Card>

        <Card className="border border-teal-200 bg-teal-50/40">
          <CardContent className="pt-3.5 pb-3 px-3.5">
            <span className="text-[11px] font-bold text-teal-800 uppercase">Audit Trail Security</span>
            <div className="flex items-center gap-1 text-sm font-bold text-teal-900 mt-1.5">
              <ShieldCheck className="h-4 w-4 text-teal-600" />
              <span>Immutable Ledger</span>
            </div>
            <p className="text-[11px] text-teal-700 mt-1">All entries verified by staff signature</p>
          </CardContent>
        </Card>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-2">
        <div className="flex items-center gap-2">
          <Select value={methodFilter} onValueChange={setMethodFilter}>
            <SelectTrigger className="w-[180px] h-8 text-xs">
              <SelectValue placeholder="Payment Method" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">All Payment Methods</SelectItem>
              <SelectItem value="CASH">Cash</SelectItem>
              <SelectItem value="CARD">Card / POS</SelectItem>
              <SelectItem value="MOBILE_MONEY">Mobile Money</SelectItem>
              <SelectItem value="BANK">Bank Transfer</SelectItem>
              <SelectItem value="OTHER">Other</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <SearchInput
          placeholder="Search receipt #, slip ref, patient, or invoice..."
          value={search}
          onChange={setSearch}
          className="max-w-xs"
        />
      </div>

      {/* Payments Table */}
      {isLoading ? (
        <div className="space-y-2">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="h-16 rounded-xl bg-slate-100 animate-pulse" />
          ))}
        </div>
      ) : payments.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 text-center border border-dashed rounded-2xl bg-slate-50/50">
          <Receipt className="h-12 w-12 text-slate-200 mb-3" />
          <h3 className="text-base font-bold text-slate-800">No Payment Receipts Found</h3>
          <p className="text-xs text-slate-400 max-w-sm mt-1">
            Recorded patient payment transactions and POS receipts will appear in this journal.
          </p>
        </div>
      ) : (
        <div className="border border-slate-200 rounded-2xl overflow-hidden bg-white shadow-xs">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-50 text-slate-500 font-bold border-b border-slate-200 uppercase text-[11px]">
              <tr>
                <th className="p-3">Receipt #</th>
                <th className="p-3">Patient</th>
                <th className="p-3">Invoice Ref</th>
                <th className="p-3">Method & Ref</th>
                <th className="p-3">Cashier</th>
                <th className="p-3">Date</th>
                <th className="p-3 text-right">Amount</th>
                <th className="p-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-medium">
              {payments.map((p) => (
                <tr key={p.id} className="hover:bg-slate-50/70 transition-colors">
                  <td className="p-3 font-mono font-bold text-emerald-800">
                    {p.receiptNumber}
                  </td>
                  <td className="p-3">
                    <p className="font-bold text-slate-900">{p.patient.fullName}</p>
                    <p className="text-[11px] text-slate-400 font-mono">{p.patient.patientId}</p>
                  </td>
                  <td className="p-3 font-mono text-slate-600">
                    {p.invoice.invoiceNumber}
                  </td>
                  <td className="p-3">
                    <div className="flex items-center gap-1.5 font-semibold text-slate-800">
                      {getMethodIcon(p.paymentMethod)}
                      <span>{p.paymentMethod.replace("_", " ")}</span>
                    </div>
                    {p.transactionReference && (
                      <p className="text-[11px] text-slate-400 font-mono mt-0.5">{p.transactionReference}</p>
                    )}
                  </td>
                  <td className="p-3 text-slate-600">
                    {p.receivedBy.fullName}
                  </td>
                  <td className="p-3 text-slate-500 font-mono">
                    {formatDate(p.paymentDate)}
                  </td>
                  <td className="p-3 text-right font-mono font-bold text-emerald-700 text-sm">
                    ${p.amount.toFixed(2)}
                  </td>
                  <td className="p-3 text-right">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() =>
                        setActiveReceipt({
                          id: p.id,
                          receiptNumber: p.receiptNumber,
                          amount: p.amount,
                          paymentMethod: p.paymentMethod,
                          transactionReference: p.transactionReference,
                          paymentDate: p.paymentDate,
                          patient: p.patient,
                          invoice: {
                            id: p.invoice.id,
                            invoiceNumber: p.invoice.invoiceNumber,
                            totalAmount: p.invoice.totalAmount,
                            paidAmount: p.amount,
                            outstandingBalance: 0,
                            status: p.invoice.status,
                          },
                          receivedBy: p.receivedBy,
                        })
                      }
                      className="h-7 text-xs font-bold text-teal-700 hover:text-teal-900 gap-1"
                    >
                      <Printer className="h-3 w-3" /> Print
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Printable Receipt Modal */}
      {activeReceipt && (
        <ReceiptModal
          open={!!activeReceipt}
          onOpenChange={(open) => !open && setActiveReceipt(null)}
          receipt={activeReceipt}
        />
      )}
    </div>
  );
}
