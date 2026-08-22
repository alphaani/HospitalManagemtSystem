"use client";

import React, { useState, useEffect, useCallback } from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { SearchInput } from "@/components/shared/search-input";
import { LabRequestCard, LabRequestData } from "@/components/laboratory/lab-request-card";
import {
  CollectSampleModal,
  EnterResultModal,
  CancelLabModal,
} from "@/components/laboratory/lab-action-modals";
import {
  FlaskConical, CheckCircle2, AlertCircle, RefreshCw,
  Clock, TestTube2, Activity, AlertTriangle, Play
} from "lucide-react";

interface LabStats {
  requested: number;
  accepted: number;
  sampleCollected: number;
  processing: number;
  completedToday: number;
  criticalCount: number;
  totalActive: number;
}

export default function LaboratoryWorkstationPage() {
  const [activeTab, setActiveTab] = useState<string>("PENDING_OR_REQUESTED");
  const [priorityFilter, setPriorityFilter] = useState<string>("ALL");
  const [search, setSearch] = useState("");
  const [requests, setRequests] = useState<LabRequestData[]>([]);
  const [stats, setStats] = useState<LabStats>({
    requested: 0,
    accepted: 0,
    sampleCollected: 0,
    processing: 0,
    completedToday: 0,
    criticalCount: 0,
    totalActive: 0,
  });

  const [isLoading, setIsLoading] = useState(true);
  const [isActionProcessing, setIsActionProcessing] = useState(false);
  const [feedback, setFeedback] = useState<{ type: "success" | "error"; message: string } | null>(null);

  // Modals state
  const [collectingItem, setCollectingItem] = useState<LabRequestData | null>(null);
  const [completingItem, setCompletingItem] = useState<LabRequestData | null>(null);
  const [cancellingItem, setCancellingItem] = useState<LabRequestData | null>(null);

  function showToast(type: "success" | "error", message: string) {
    setFeedback({ type, message });
    setTimeout(() => setFeedback(null), 4000);
  }

  // Fetch Requests & Stats
  const fetchData = useCallback(async () => {
    setIsLoading(true);
    try {
      const queryParams = new URLSearchParams({
        limit: "100",
        ...(activeTab !== "ALL" ? { status: activeTab } : {}),
        ...(priorityFilter !== "ALL" ? { priority: priorityFilter } : {}),
        ...(search ? { search } : {}),
      });

      const [reqRes, statsRes] = await Promise.all([
        fetch(`/api/v1/laboratory/requests?${queryParams}`),
        fetch("/api/v1/laboratory/stats"),
      ]);

      const reqJson = await reqRes.json();
      const statsJson = await statsRes.json();

      if (reqJson.success) setRequests(reqJson.data);
      if (statsJson.success) setStats(statsJson.data);
    } catch {
      showToast("error", "Failed to load laboratory queue");
    } finally {
      setIsLoading(false);
    }
  }, [activeTab, priorityFilter, search]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  // 1. Accept Requisition
  async function handleAccept(id: string) {
    setIsActionProcessing(true);
    try {
      const res = await fetch(`/api/v1/laboratory/requests/${id}/accept`, {
        method: "POST",
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        showToast("error", json.error?.message || "Failed to accept requisition");
        return;
      }
      showToast("success", "Laboratory requisition accepted");
      await fetchData();
    } catch {
      showToast("error", "Network error accepting requisition");
    } finally {
      setIsActionProcessing(false);
    }
  }

  // 2. Collect Specimen
  async function handleConfirmCollectSample(sampleData: { sampleType: string; sampleNotes?: string }) {
    if (!collectingItem) return;
    setIsActionProcessing(true);
    try {
      const res = await fetch(`/api/v1/laboratory/requests/${collectingItem.id}/collect-sample`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(sampleData),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        showToast("error", json.error?.message || "Failed to log specimen collection");
        return;
      }
      showToast("success", `Specimen collected for ${collectingItem.testName}`);
      setCollectingItem(null);
      await fetchData();
    } catch {
      showToast("error", "Network error logging specimen collection");
    } finally {
      setIsActionProcessing(false);
    }
  }

  // 3. Start Processing
  async function handleStartProcessing(id: string) {
    setIsActionProcessing(true);
    try {
      const res = await fetch(`/api/v1/laboratory/requests/${id}/process`, {
        method: "POST",
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        showToast("error", json.error?.message || "Failed to start processing");
        return;
      }
      showToast("success", "Analysis processing started");
      await fetchData();
    } catch {
      showToast("error", "Network error starting processing");
    } finally {
      setIsActionProcessing(false);
    }
  }

  // 4. Enter Results & Complete
  async function handleConfirmEnterResult(resultData: {
    result: string;
    resultFlag: "NORMAL" | "ABNORMAL" | "CRITICAL";
    technicianNotes?: string;
  }) {
    if (!completingItem) return;
    setIsActionProcessing(true);
    try {
      const res = await fetch(`/api/v1/laboratory/requests/${completingItem.id}/complete`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(resultData),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        showToast("error", json.error?.message || "Failed to complete test");
        return;
      }
      showToast(
        "success",
        `Result recorded for ${completingItem.testName}. Ordering doctor notified.`
      );
      setCompletingItem(null);
      await fetchData();
    } catch {
      showToast("error", "Network error completing laboratory test");
    } finally {
      setIsActionProcessing(false);
    }
  }

  // 5. Cancel Requisition
  async function handleConfirmCancel(reason: string) {
    if (!cancellingItem) return;
    setIsActionProcessing(true);
    try {
      const res = await fetch(`/api/v1/laboratory/requests/${cancellingItem.id}/cancel`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        showToast("error", json.error?.message || "Failed to cancel requisition");
        return;
      }
      showToast("success", `Requisition cancelled for ${cancellingItem.testName}`);
      setCancellingItem(null);
      await fetchData();
    } catch {
      showToast("error", "Network error cancelling requisition");
    } finally {
      setIsActionProcessing(false);
    }
  }

  return (
    <div className="space-y-6 max-w-[1400px]">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl font-bold text-slate-900">Pathology & Clinical Laboratory</h1>
            <Badge className="bg-teal-600 text-white font-bold text-xs">
              Staff Workstation
            </Badge>
          </div>
          <p className="text-sm text-slate-500 mt-0.5">
            Specimen collection logging, diagnostic analyzer workflow, panic flags, and doctor result transmission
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
          <span>{feedback.message}</span>
        </div>
      )}

      {/* Summary KPI Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        <Card className="border border-amber-200 bg-amber-50/40">
          <CardContent className="pt-3 pb-2.5 px-3">
            <div className="flex items-center gap-1.5 text-amber-800">
              <Clock className="h-3.5 w-3.5" />
              <span className="text-[11px] font-bold uppercase">Pending</span>
            </div>
            <p className="text-xl font-bold mt-1 text-slate-900">{stats.requested}</p>
          </CardContent>
        </Card>

        <Card className="border border-blue-200 bg-blue-50/40">
          <CardContent className="pt-3 pb-2.5 px-3">
            <div className="flex items-center gap-1.5 text-blue-800">
              <CheckCircle2 className="h-3.5 w-3.5" />
              <span className="text-[11px] font-bold uppercase">Accepted</span>
            </div>
            <p className="text-xl font-bold mt-1 text-slate-900">{stats.accepted}</p>
          </CardContent>
        </Card>

        <Card className="border border-purple-200 bg-purple-50/40">
          <CardContent className="pt-3 pb-2.5 px-3">
            <div className="flex items-center gap-1.5 text-purple-800">
              <TestTube2 className="h-3.5 w-3.5" />
              <span className="text-[11px] font-bold uppercase">Sample Drawn</span>
            </div>
            <p className="text-xl font-bold mt-1 text-slate-900">{stats.sampleCollected}</p>
          </CardContent>
        </Card>

        <Card className="border border-indigo-200 bg-indigo-50/40">
          <CardContent className="pt-3 pb-2.5 px-3">
            <div className="flex items-center gap-1.5 text-indigo-800">
              <Play className="h-3.5 w-3.5" />
              <span className="text-[11px] font-bold uppercase">Processing</span>
            </div>
            <p className="text-xl font-bold mt-1 text-slate-900">{stats.processing}</p>
          </CardContent>
        </Card>

        <Card className="border border-emerald-200 bg-emerald-50/40">
          <CardContent className="pt-3 pb-2.5 px-3">
            <div className="flex items-center gap-1.5 text-emerald-800">
              <Activity className="h-3.5 w-3.5" />
              <span className="text-[11px] font-bold uppercase">Done Today</span>
            </div>
            <p className="text-xl font-bold mt-1 text-slate-900">{stats.completedToday}</p>
          </CardContent>
        </Card>

        <Card className="border border-rose-200 bg-rose-50/40">
          <CardContent className="pt-3 pb-2.5 px-3">
            <div className="flex items-center gap-1.5 text-rose-800">
              <AlertTriangle className="h-3.5 w-3.5" />
              <span className="text-[11px] font-bold uppercase">Critical Panic</span>
            </div>
            <p className="text-xl font-bold mt-1 text-rose-900">{stats.criticalCount}</p>
          </CardContent>
        </Card>
      </div>

      {/* Navigation Tabs Strip */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-2">
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          <button
            onClick={() => setActiveTab("PENDING_OR_REQUESTED")}
            className={`px-3 py-1.5 text-xs font-bold rounded-lg transition-all whitespace-nowrap ${
              activeTab === "PENDING_OR_REQUESTED"
                ? "bg-slate-900 text-white shadow-xs"
                : "text-slate-500 hover:text-slate-900 bg-slate-100"
            }`}
          >
            Pending Orders ({stats.requested})
          </button>

          <button
            onClick={() => setActiveTab("ACCEPTED")}
            className={`px-3 py-1.5 text-xs font-bold rounded-lg transition-all whitespace-nowrap ${
              activeTab === "ACCEPTED"
                ? "bg-slate-900 text-white shadow-xs"
                : "text-slate-500 hover:text-slate-900 bg-slate-100"
            }`}
          >
            Accepted ({stats.accepted})
          </button>

          <button
            onClick={() => setActiveTab("SAMPLE_COLLECTED")}
            className={`px-3 py-1.5 text-xs font-bold rounded-lg transition-all whitespace-nowrap ${
              activeTab === "SAMPLE_COLLECTED"
                ? "bg-slate-900 text-white shadow-xs"
                : "text-slate-500 hover:text-slate-900 bg-slate-100"
            }`}
          >
            Specimens Collected ({stats.sampleCollected})
          </button>

          <button
            onClick={() => setActiveTab("PROCESSING")}
            className={`px-3 py-1.5 text-xs font-bold rounded-lg transition-all whitespace-nowrap ${
              activeTab === "PROCESSING"
                ? "bg-slate-900 text-white shadow-xs"
                : "text-slate-500 hover:text-slate-900 bg-slate-100"
            }`}
          >
            Processing ({stats.processing})
          </button>

          <button
            onClick={() => setActiveTab("COMPLETED")}
            className={`px-3 py-1.5 text-xs font-bold rounded-lg transition-all whitespace-nowrap ${
              activeTab === "COMPLETED"
                ? "bg-slate-900 text-white shadow-xs"
                : "text-slate-500 hover:text-slate-900 bg-slate-100"
            }`}
          >
            Completed
          </button>

          <button
            onClick={() => setActiveTab("ALL")}
            className={`px-3 py-1.5 text-xs font-bold rounded-lg transition-all whitespace-nowrap ${
              activeTab === "ALL"
                ? "bg-slate-900 text-white shadow-xs"
                : "text-slate-500 hover:text-slate-900"
            }`}
          >
            All Requisitions
          </button>
        </div>

        <div className="flex items-center gap-2">
          <Select value={priorityFilter} onValueChange={setPriorityFilter}>
            <SelectTrigger className="w-[140px] h-8 text-xs">
              <SelectValue placeholder="Priority" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">All Priorities</SelectItem>
              <SelectItem value="STAT">STAT (Emergency)</SelectItem>
              <SelectItem value="URGENT">Urgent</SelectItem>
              <SelectItem value="ROUTINE">Routine</SelectItem>
            </SelectContent>
          </Select>

          <SearchInput
            placeholder="Search test, patient, or ID..."
            value={search}
            onChange={setSearch}
            className="max-w-xs"
          />
        </div>
      </div>

      {/* Laboratory Queue Grid */}
      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="h-52 rounded-xl bg-slate-100 animate-pulse" />
          ))}
        </div>
      ) : requests.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 text-center border border-dashed rounded-2xl bg-slate-50/50">
          <FlaskConical className="h-12 w-12 text-slate-200 mb-3" />
          <h3 className="text-base font-bold text-slate-800">No Laboratory Requisitions</h3>
          <p className="text-xs text-slate-400 max-w-sm mt-1">
            Requisitions ordered by physicians during clinical consultations will appear in this laboratory queue.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {requests.map((item) => (
            <LabRequestCard
              key={item.id}
              item={item}
              onAccept={handleAccept}
              onOpenCollectSample={setCollectingItem}
              onStartProcessing={handleStartProcessing}
              onOpenEnterResult={setCompletingItem}
              onOpenCancel={setCancellingItem}
              isProcessing={isActionProcessing}
            />
          ))}
        </div>
      )}

      {/* ── ACTION DIALOG MODALS ── */}

      {collectingItem && (
        <CollectSampleModal
          open={!!collectingItem}
          onOpenChange={(open) => !open && setCollectingItem(null)}
          testName={collectingItem.testName}
          patientName={collectingItem.patient.fullName}
          patientId={collectingItem.patient.patientId}
          onConfirm={handleConfirmCollectSample}
          isSubmitting={isActionProcessing}
        />
      )}

      {completingItem && (
        <EnterResultModal
          open={!!completingItem}
          onOpenChange={(open) => !open && setCompletingItem(null)}
          testName={completingItem.testName}
          patientName={completingItem.patient.fullName}
          patientId={completingItem.patient.patientId}
          onConfirm={handleConfirmEnterResult}
          isSubmitting={isActionProcessing}
        />
      )}

      {cancellingItem && (
        <CancelLabModal
          open={!!cancellingItem}
          onOpenChange={(open) => !open && setCancellingItem(null)}
          testName={cancellingItem.testName}
          patientName={cancellingItem.patient.fullName}
          onConfirm={handleConfirmCancel}
          isSubmitting={isActionProcessing}
        />
      )}
    </div>
  );
}
