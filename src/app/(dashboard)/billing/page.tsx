"use client";

import React, { useState, useEffect, useCallback } from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { SearchInput } from "@/components/shared/search-input";
import { InvoiceCard, InvoiceCardData } from "@/components/billing/invoice-card";
import { CreateInvoiceModal } from "@/components/billing/create-invoice-modal";
import { RecordPaymentModal } from "@/components/billing/record-payment-modal";
import { ReceiptModal, ReceiptData } from "@/components/billing/receipt-modal";
import {
  Receipt, DollarSign, Plus, RefreshCw, CheckCircle2, AlertCircle,
  AlertTriangle, ShieldCheck
} from "lucide-react";

interface BillingStats {
  totalInvoices: number;
  pendingInvoices: number;
  paidInvoices: number;
  totalInvoiced: number;
  totalCollected: number;
  totalOutstanding: number;
  methodBreakdown: Record<string, { amount: number; count: number }>;
}

export default function BillingWorkstationPage() {
  const [activeTab, setActiveTab] = useState<string>("PENDING_OR_PARTIAL");
  const [search, setSearch] = useState("");
  const [invoices, setInvoices] = useState<InvoiceCardData[]>([]);
  const [stats, setStats] = useState<BillingStats>({
    totalInvoices: 0,
    pendingInvoices: 0,
    paidInvoices: 0,
    totalInvoiced: 0,
    totalCollected: 0,
    totalOutstanding: 0,
    methodBreakdown: {},
  });

  const [isLoading, setIsLoading] = useState(true);
  const [isActionProcessing, setIsActionProcessing] = useState(false);
  const [feedback, setFeedback] = useState<{ type: "success" | "error"; message: string } | null>(null);

  // Modals state
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [paymentTarget, setPaymentTarget] = useState<InvoiceCardData | null>(null);
  const [activeReceipt, setActiveReceipt] = useState<ReceiptData | null>(null);

  function showToast(type: "success" | "error", message: string) {
    setFeedback({ type, message });
    setTimeout(() => setFeedback(null), 4500);
  }

  const fetchData = useCallback(async () => {
    setIsLoading(true);
    try {
      const statusParam =
        activeTab === "PENDING_OR_PARTIAL"
          ? undefined // handled via separate logic or query
          : activeTab === "ALL"
          ? undefined
          : activeTab;

      const query = new URLSearchParams({
        limit: "100",
        ...(statusParam ? { status: statusParam } : {}),
        ...(search ? { search } : {}),
      });

      const [invRes, statsRes] = await Promise.all([
        fetch(`/api/v1/billing/invoices?${query}`),
        fetch("/api/v1/billing/stats"),
      ]);

      const invJson = await invRes.json();
      const statsJson = await statsRes.json();

      if (invJson.success) {
        let loaded = invJson.data as InvoiceCardData[];
        if (activeTab === "PENDING_OR_PARTIAL") {
          loaded = loaded.filter(
            (i) => i.status === "PENDING" || i.status === "PARTIALLY_PAID"
          );
        }
        setInvoices(loaded);
      }

      if (statsJson.success) setStats(statsJson.data);
    } catch {
      showToast("error", "Failed to load billing records");
    } finally {
      setIsLoading(false);
    }
  }, [activeTab, search]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  // Cancel invoice action
  async function handleCancelInvoice(invoice: InvoiceCardData) {
    const reason = window.prompt(`Enter clinical/accounting reason for cancelling invoice ${invoice.invoiceNumber}:`);
    if (!reason?.trim()) return;

    setIsActionProcessing(true);
    try {
      const res = await fetch(`/api/v1/billing/invoices/${invoice.id}/cancel`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason: reason.trim() }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        showToast("error", json.error?.message || "Failed to cancel invoice");
        return;
      }
      showToast("success", `Invoice ${invoice.invoiceNumber} cancelled`);
      await fetchData();
    } catch {
      showToast("error", "Network error cancelling invoice");
    } finally {
      setIsActionProcessing(false);
    }
  }

  // Handle payment success
  function handlePaymentSuccess(data: { payment: unknown; invoice: unknown }) {
    const payment = data.payment as ReceiptData;
    const inv = data.invoice as InvoiceCardData;
    showToast("success", `Payment recorded! Receipt #${payment.receiptNumber} issued.`);
    fetchData();
    // Open receipt modal automatically
    setActiveReceipt({
      ...payment,
      patient: inv.patient,
      invoice: inv,
    });
  }

  const tabs = [
    { key: "PENDING_OR_PARTIAL", label: `Unsettled (${stats.pendingInvoices})` },
    { key: "PAID", label: `Paid in Full (${stats.paidInvoices})` },
    { key: "ALL", label: `All Invoices (${stats.totalInvoices})` },
    { key: "CANCELLED", label: "Cancelled" },
  ];

  return (
    <div className="space-y-6 max-w-[1400px]">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl font-bold text-slate-900">Hospital Billing & Invoicing</h1>
            <Badge className="bg-teal-600 text-white font-bold text-xs">
              Cashier & Accounts
            </Badge>
          </div>
          <p className="text-sm text-slate-500 mt-0.5">
            Create multi-service patient bills, record payments with receipt generation, and manage outstanding patient balances
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={fetchData}
            disabled={isLoading}
            className="gap-1.5 text-xs text-slate-600"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${isLoading ? "animate-spin" : ""}`} />
            Refresh
          </Button>

          <Button
            size="sm"
            onClick={() => setShowCreateModal(true)}
            className="bg-teal-600 hover:bg-teal-700 text-white font-bold gap-1.5 shadow-sm text-xs"
          >
            <Plus className="h-4 w-4" />
            Create Bill / Invoice
          </Button>
        </div>
      </div>

      {/* Toast Feedback */}
      {feedback && (
        <div
          className={`flex items-center gap-2.5 p-3 rounded-xl border text-xs font-semibold animate-in fade-in-50 ${
            feedback.type === "success"
              ? "bg-emerald-50 border-emerald-200 text-emerald-800"
              : "bg-rose-50 border-rose-200 text-rose-800"
          }`}
        >
          {feedback.type === "success" ? (
            <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
          ) : (
            <AlertCircle className="h-4 w-4 text-rose-600 shrink-0" />
          )}
          {feedback.message}
        </div>
      )}

      {/* Financial KPI Summary Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <Card className="border border-slate-200 bg-white">
          <CardContent className="pt-3.5 pb-3 px-3.5">
            <div className="flex items-center justify-between text-slate-500">
              <span className="text-[11px] font-bold uppercase">Total Invoiced</span>
              <DollarSign className="h-4 w-4 text-slate-400" />
            </div>
            <p className="text-2xl font-bold font-mono text-slate-900 mt-1">
              ${stats.totalInvoiced.toFixed(2)}
            </p>
            <p className="text-[11px] text-slate-400 mt-1">{stats.totalInvoices} total bills generated</p>
          </CardContent>
        </Card>

        <Card className="border border-emerald-200 bg-emerald-50/40">
          <CardContent className="pt-3.5 pb-3 px-3.5">
            <div className="flex items-center justify-between text-emerald-800">
              <span className="text-[11px] font-bold uppercase">Total Collected</span>
              <CheckCircle2 className="h-4 w-4 text-emerald-600" />
            </div>
            <p className="text-2xl font-bold font-mono text-emerald-950 mt-1">
              ${stats.totalCollected.toFixed(2)}
            </p>
            <p className="text-[11px] text-emerald-700 font-medium mt-1">
              {stats.totalInvoiced > 0
                ? `${Math.round((stats.totalCollected / stats.totalInvoiced) * 100)}% collection rate`
                : "All balances settled"}
            </p>
          </CardContent>
        </Card>

        <Card className="border border-rose-200 bg-rose-50/40">
          <CardContent className="pt-3.5 pb-3 px-3.5">
            <div className="flex items-center justify-between text-rose-800">
              <span className="text-[11px] font-bold uppercase">Outstanding Balance</span>
              <AlertTriangle className="h-4 w-4 text-rose-600" />
            </div>
            <p className="text-2xl font-bold font-mono text-rose-950 mt-1">
              ${stats.totalOutstanding.toFixed(2)}
            </p>
            <p className="text-[11px] text-rose-700 font-medium mt-1">
              {stats.pendingInvoices} invoices awaiting payment
            </p>
          </CardContent>
        </Card>

        <Card className="border border-blue-200 bg-blue-50/40">
          <CardContent className="pt-3.5 pb-3 px-3.5">
            <div className="flex items-center justify-between text-blue-800">
              <span className="text-[11px] font-bold uppercase">Settled Invoices</span>
              <ShieldCheck className="h-4 w-4 text-blue-600" />
            </div>
            <p className="text-2xl font-bold font-mono text-blue-950 mt-1">
              {stats.paidInvoices}
            </p>
            <p className="text-[11px] text-blue-700 font-medium mt-1">Fully reconciled patient accounts</p>
          </CardContent>
        </Card>
      </div>

      {/* Tabs & Search */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-2">
        <div className="flex items-center gap-1.5 flex-wrap">
          {tabs.map((tab) => (
            <button
              key={tab.key}
              onClick={() => setActiveTab(tab.key)}
              className={`px-3 py-1.5 text-xs font-bold rounded-lg transition-all whitespace-nowrap ${
                activeTab === tab.key
                  ? "bg-slate-900 text-white shadow-xs"
                  : "text-slate-500 hover:text-slate-900 bg-slate-100"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <SearchInput
          placeholder="Search invoice #, patient, or service..."
          value={search}
          onChange={setSearch}
          className="max-w-xs"
        />
      </div>

      {/* Invoice List Grid */}
      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="h-56 rounded-xl bg-slate-100 animate-pulse" />
          ))}
        </div>
      ) : invoices.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 text-center border border-dashed rounded-2xl bg-slate-50/50">
          <Receipt className="h-12 w-12 text-slate-200 mb-3" />
          <h3 className="text-base font-bold text-slate-800">No Invoices Found</h3>
          <p className="text-xs text-slate-400 max-w-sm mt-1">
            Patient bills and clinical encounter invoices will be listed here. Click &quot;Create Bill / Invoice&quot; to issue a new bill.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {invoices.map((inv) => (
            <InvoiceCard
              key={inv.id}
              invoice={inv}
              onOpenPayment={setPaymentTarget}
              onOpenReceipt={setActiveReceipt}
              onCancelInvoice={handleCancelInvoice}
              isProcessing={isActionProcessing}
            />
          ))}
        </div>
      )}

      {/* ── Dialog Modals ── */}
      {showCreateModal && (
        <CreateInvoiceModal
          open={showCreateModal}
          onOpenChange={setShowCreateModal}
          onSuccess={() => {
            showToast("success", "Invoice generated successfully!");
            fetchData();
          }}
        />
      )}

      {paymentTarget && (
        <RecordPaymentModal
          open={!!paymentTarget}
          onOpenChange={(open) => !open && setPaymentTarget(null)}
          invoice={paymentTarget}
          onSuccess={handlePaymentSuccess}
        />
      )}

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
