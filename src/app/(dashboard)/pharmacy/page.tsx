"use client";

import React, { useState, useEffect, useCallback } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { SearchInput } from "@/components/shared/search-input";
import { Badge } from "@/components/ui/badge";
import { PrescriptionCard, PrescriptionCardData } from "@/components/pharmacy/prescription-card";
import {
  DispensePrescriptionModal,
  CancelPrescriptionModal,
} from "@/components/pharmacy/pharmacy-action-modals";
import {
  Pill, RefreshCw, CheckCircle2, AlertCircle,
  Clock, PackageCheck, AlertTriangle, Activity,
} from "lucide-react";

interface PharmacyStats {
  pending: number;
  processing: number;
  partiallyDispensed: number;
  dispensedToday: number;
  totalActive: number;
}

export default function PharmacyWorkstationPage() {
  const [activeTab, setActiveTab] = useState<string>("PENDING_ACTIVE");
  const [prescriptions, setPrescriptions] = useState<PrescriptionCardData[]>([]);
  const [stats, setStats] = useState<PharmacyStats>({
    pending: 0,
    processing: 0,
    partiallyDispensed: 0,
    dispensedToday: 0,
    totalActive: 0,
  });
  const [search, setSearch] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [isActionProcessing, setIsActionProcessing] = useState(false);
  const [feedback, setFeedback] = useState<{ type: "success" | "error"; message: string } | null>(null);

  // Modal targets
  const [dispensingItem, setDispensingItem] = useState<PrescriptionCardData | null>(null);
  const [cancellingItem, setCancellingItem] = useState<PrescriptionCardData | null>(null);

  function showToast(type: "success" | "error", message: string) {
    setFeedback({ type, message });
    setTimeout(() => setFeedback(null), 4500);
  }

  const fetchData = useCallback(async () => {
    setIsLoading(true);
    try {
      const statusParam =
        activeTab === "PENDING_ACTIVE"
          ? "ACTIVE_OR_PENDING"
          : activeTab === "ALL"
          ? undefined
          : activeTab;

      const query = new URLSearchParams({
        limit: "100",
        ...(statusParam ? { status: statusParam } : {}),
        ...(search ? { search } : {}),
      });

      const [rxRes, statsRes] = await Promise.all([
        fetch(`/api/v1/pharmacy/prescriptions?${query}`),
        fetch("/api/v1/pharmacy/stats"),
      ]);

      const rxJson = await rxRes.json();
      const statsJson = await statsRes.json();

      if (rxJson.success) setPrescriptions(rxJson.data);
      if (statsJson.success) setStats(statsJson.data);
    } catch {
      showToast("error", "Failed to load pharmacy queue");
    } finally {
      setIsLoading(false);
    }
  }, [activeTab, search]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  // ─── Accept ──────────────────────────────────────────────────────────────────
  async function handleAccept(id: string) {
    setIsActionProcessing(true);
    try {
      const res = await fetch(`/api/v1/pharmacy/prescriptions/${id}/accept`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        showToast("error", json.error?.message || "Failed to accept prescription");
        return;
      }
      showToast("success", "Prescription accepted — proceed to dispensing");
      await fetchData();
    } catch {
      showToast("error", "Network error accepting prescription");
    } finally {
      setIsActionProcessing(false);
    }
  }

  // ─── Dispense ─────────────────────────────────────────────────────────────────
  async function handleConfirmDispense(data: {
    items: Array<{
      itemId: string;
      dispensedQuantity: string;
      dispensedDrugName?: string;
      batchNumber?: string;
      itemStatus: "DISPENSED" | "OUT_OF_STOCK";
    }>;
    pharmacistNotes?: string;
  }) {
    if (!dispensingItem) return;
    setIsActionProcessing(true);
    try {
      const res = await fetch(`/api/v1/pharmacy/prescriptions/${dispensingItem.id}/dispense`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        showToast("error", json.error?.message || "Failed to dispense medication");
        return;
      }
      const finalStatus: string = json.data?.status || "DISPENSED";
      showToast(
        "success",
        finalStatus === "PARTIALLY_DISPENSED"
          ? `Partial dispensing recorded — some items marked out of stock`
          : `All medications dispensed successfully. Doctor notified.`
      );
      setDispensingItem(null);
      await fetchData();
    } catch {
      showToast("error", "Network error dispensing medication");
    } finally {
      setIsActionProcessing(false);
    }
  }

  // ─── Cancel ──────────────────────────────────────────────────────────────────
  async function handleConfirmCancel(reason: string) {
    if (!cancellingItem) return;
    setIsActionProcessing(true);
    try {
      const res = await fetch(`/api/v1/pharmacy/prescriptions/${cancellingItem.id}/cancel`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        showToast("error", json.error?.message || "Failed to cancel prescription");
        return;
      }
      showToast("success", `Prescription order cancelled for ${cancellingItem.patient.fullName}`);
      setCancellingItem(null);
      await fetchData();
    } catch {
      showToast("error", "Network error cancelling prescription");
    } finally {
      setIsActionProcessing(false);
    }
  }

  const tabs = [
    {
      key: "PENDING_ACTIVE",
      label: `New Orders (${stats.pending})`,
    },
    {
      key: "PROCESSING",
      label: `Processing (${stats.processing})`,
    },
    {
      key: "PARTIALLY_DISPENSED",
      label: `Partial (${stats.partiallyDispensed})`,
    },
    {
      key: "DISPENSED",
      label: "Completed",
    },
    {
      key: "ALL",
      label: "All",
    },
  ];

  return (
    <div className="space-y-6 max-w-[1400px]">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl font-bold text-slate-900">Hospital Pharmacy</h1>
            <Badge className="bg-indigo-600 text-white font-bold text-xs">
              Dispensing Workstation
            </Badge>
          </div>
          <p className="text-sm text-slate-500 mt-0.5">
            Verify prescriptions, record dispensed medications with lot numbers, and maintain dispensing records
          </p>
        </div>

        <Button
          variant="outline"
          size="sm"
          onClick={fetchData}
          disabled={isLoading}
          className="gap-1.5 text-xs text-slate-600"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${isLoading ? "animate-spin" : ""}`} />
          Refresh Queue
        </Button>
      </div>

      {/* Toast Banner */}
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

      {/* KPI Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        <Card className="border border-amber-200 bg-amber-50/40">
          <CardContent className="pt-3 pb-2.5 px-3">
            <div className="flex items-center gap-1.5 text-amber-800">
              <Clock className="h-3.5 w-3.5" />
              <span className="text-[11px] font-bold uppercase">New Orders</span>
            </div>
            <p className="text-xl font-bold mt-1 text-slate-900">{stats.pending}</p>
          </CardContent>
        </Card>

        <Card className="border border-indigo-200 bg-indigo-50/40">
          <CardContent className="pt-3 pb-2.5 px-3">
            <div className="flex items-center gap-1.5 text-indigo-800">
              <Pill className="h-3.5 w-3.5" />
              <span className="text-[11px] font-bold uppercase">Processing</span>
            </div>
            <p className="text-xl font-bold mt-1 text-slate-900">{stats.processing}</p>
          </CardContent>
        </Card>

        <Card className="border border-orange-200 bg-orange-50/40">
          <CardContent className="pt-3 pb-2.5 px-3">
            <div className="flex items-center gap-1.5 text-orange-800">
              <AlertTriangle className="h-3.5 w-3.5" />
              <span className="text-[11px] font-bold uppercase">Partial</span>
            </div>
            <p className="text-xl font-bold mt-1 text-slate-900">{stats.partiallyDispensed}</p>
          </CardContent>
        </Card>

        <Card className="border border-emerald-200 bg-emerald-50/40">
          <CardContent className="pt-3 pb-2.5 px-3">
            <div className="flex items-center gap-1.5 text-emerald-800">
              <PackageCheck className="h-3.5 w-3.5" />
              <span className="text-[11px] font-bold uppercase">Done Today</span>
            </div>
            <p className="text-xl font-bold mt-1 text-slate-900">{stats.dispensedToday}</p>
          </CardContent>
        </Card>

        <Card className="border border-teal-200 bg-teal-50/40">
          <CardContent className="pt-3 pb-2.5 px-3">
            <div className="flex items-center gap-1.5 text-teal-800">
              <Activity className="h-3.5 w-3.5" />
              <span className="text-[11px] font-bold uppercase">Active Queue</span>
            </div>
            <p className="text-xl font-bold mt-1 text-slate-900">{stats.totalActive}</p>
          </CardContent>
        </Card>
      </div>

      {/* Tabs + Filters */}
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
          placeholder="Search drug, patient, or ID..."
          value={search}
          onChange={setSearch}
          className="max-w-xs"
        />
      </div>

      {/* Prescription Queue */}
      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="h-56 rounded-xl bg-slate-100 animate-pulse" />
          ))}
        </div>
      ) : prescriptions.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 text-center border border-dashed rounded-2xl bg-slate-50/50">
          <Pill className="h-12 w-12 text-slate-200 mb-3" />
          <h3 className="text-base font-bold text-slate-800">No Prescriptions in This Queue</h3>
          <p className="text-xs text-slate-400 max-w-sm mt-1">
            Electronic prescriptions ordered by physicians during clinical consultations will appear here for pharmacist verification and dispensing.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {prescriptions.map((rx) => (
            <PrescriptionCard
              key={rx.id}
              item={rx}
              onAccept={handleAccept}
              onOpenDispense={setDispensingItem}
              onOpenCancel={setCancellingItem}
              isProcessing={isActionProcessing}
            />
          ))}
        </div>
      )}

      {/* ── Modals ── */}
      {dispensingItem && (
        <DispensePrescriptionModal
          open={!!dispensingItem}
          onOpenChange={(open) => !open && setDispensingItem(null)}
          prescriptionId={dispensingItem.id}
          patientName={dispensingItem.patient.fullName}
          patientId={dispensingItem.patient.patientId}
          items={dispensingItem.items}
          onConfirm={handleConfirmDispense}
          isSubmitting={isActionProcessing}
        />
      )}

      {cancellingItem && (
        <CancelPrescriptionModal
          open={!!cancellingItem}
          onOpenChange={(open) => !open && setCancellingItem(null)}
          prescriptionId={cancellingItem.id}
          patientName={cancellingItem.patient.fullName}
          onConfirm={handleConfirmCancel}
          isSubmitting={isActionProcessing}
        />
      )}
    </div>
  );
}
