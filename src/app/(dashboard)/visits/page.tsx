"use client";

import React, { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import { StatusBadge } from "@/components/shared/status-badge";
import { SearchInput } from "@/components/shared/search-input";
import { DepartmentQueueCard, QueueItemData } from "@/components/visits/department-queue-card";
import { CreateVisitModal } from "@/components/visits/create-visit-modal";
import {
  CompleteVisitModal,
  ReferVisitModal,
  CancelVisitModal,
} from "@/components/visits/queue-actions-modal";
import { formatDate } from "@/lib/utils";
import {
  Plus, Users, Stethoscope, Activity, Building2,
  Clock, CheckCircle2, AlertCircle, RefreshCw,
  LayoutGrid, List, AlertTriangle, Eye, ChevronLeft, ChevronRight
} from "lucide-react";

interface Department {
  id: string;
  name: string;
}

interface Doctor {
  id: string;
  fullName: string;
  professionalRole: string;
}

interface Feedback {
  type: "success" | "error";
  message: string;
}

const PAGE_SIZE = 20;

export default function VisitsAndQueuesPage() {
  const [departments, setDepartments] = useState<Department[]>([]);
  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [selectedDeptId, setSelectedDeptId] = useState<string>("all");
  const [viewMode, setViewMode] = useState<"queue" | "table">("queue");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [totalVisits, setTotalVisits] = useState(0);

  // Queue Data & Table Data
  const [queueItems, setQueueItems] = useState<QueueItemData[]>([]);
  const [allVisits, setAllVisits] = useState<QueueItemData[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isProcessingAction, setIsProcessingAction] = useState(false);
  const [feedback, setFeedback] = useState<Feedback | null>(null);

  // Modal states
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [completingItem, setCompletingItem] = useState<QueueItemData | null>(null);
  const [referringItem, setReferringItem] = useState<QueueItemData | null>(null);
  const [cancellingItem, setCancellingItem] = useState<QueueItemData | null>(null);

  function showFeedback(type: "success" | "error", message: string) {
    setFeedback({ type, message });
    setTimeout(() => setFeedback(null), 4500);
  }

  // Load Departments & Staff
  useEffect(() => {
    Promise.all([
      fetch("/api/v1/departments?limit=100").then((r) => r.json()),
      fetch("/api/v1/staff?role=DOCTOR&limit=100").then((r) => r.json()),
    ]).then(([deptJson, staffJson]) => {
      if (deptJson.success) setDepartments(deptJson.data);
      if (staffJson.success) setDoctors(staffJson.data);
    });
  }, []);

  // Fetch Queue & Visits
  const fetchData = useCallback(async () => {
    setIsLoading(true);
    try {
      const queueParams = new URLSearchParams({
        ...(selectedDeptId !== "all" ? { departmentId: selectedDeptId } : {}),
        ...(statusFilter !== "all" ? { status: statusFilter } : {}),
      });

      const tableParams = new URLSearchParams({
        page: String(page),
        limit: String(PAGE_SIZE),
        ...(selectedDeptId !== "all" ? { departmentId: selectedDeptId } : {}),
        ...(statusFilter !== "all" ? { status: statusFilter } : {}),
        ...(search ? { search } : {}),
      });

      const [queueRes, visitsRes] = await Promise.all([
        fetch(`/api/v1/visits/queue?${queueParams}`),
        fetch(`/api/v1/visits?${tableParams}`),
      ]);

      const queueJson = await queueRes.json();
      const visitsJson = await visitsRes.json();

      if (queueJson.success) {
        setQueueItems(queueJson.data);
      }
      if (visitsJson.success) {
        setAllVisits(visitsJson.data);
        setTotalVisits(visitsJson.pagination?.total || 0);
      }
    } catch {
      showFeedback("error", "Failed to refresh department queue");
    } finally {
      setIsLoading(false);
    }
  }, [selectedDeptId, statusFilter, search, page]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  // ── Action: Start Patient ──
  async function handleStartPatient(visitId: string) {
    setIsProcessingAction(true);
    try {
      const res = await fetch(`/api/v1/visits/${visitId}/start`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        showFeedback("error", json.error?.message || "Failed to start consultation");
        return;
      }
      showFeedback("success", json.message || "Patient status updated to IN_PROGRESS");
      await fetchData();
    } catch {
      showFeedback("error", "Network error while starting consultation");
    } finally {
      setIsProcessingAction(false);
    }
  }

  // ── Action: Complete Patient ──
  async function handleCompletePatient(data: { diagnosis: string; treatment: string; prescription: string; notes: string }) {
    if (!completingItem) return;
    setIsProcessingAction(true);
    try {
      const res = await fetch(`/api/v1/visits/${completingItem.id}/complete`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        showFeedback("error", json.error?.message || "Failed to complete encounter");
        return;
      }
      showFeedback("success", `Clinical encounter completed for ${completingItem.patient.fullName}`);
      setCompletingItem(null);
      await fetchData();
    } catch {
      showFeedback("error", "Network error while completing encounter");
    } finally {
      setIsProcessingAction(false);
    }
  }

  // ── Action: Refer Patient ──
  async function handleReferPatient(data: { referredDepartmentId: string; referralNotes: string; doctorId?: string }) {
    if (!referringItem) return;
    setIsProcessingAction(true);
    try {
      const res = await fetch(`/api/v1/visits/${referringItem.id}/refer`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        showFeedback("error", json.error?.message || "Failed to refer patient");
        return;
      }
      showFeedback("success", json.message || `Patient referred to target department queue`);
      setReferringItem(null);
      await fetchData();
    } catch {
      showFeedback("error", "Network error while referring patient");
    } finally {
      setIsProcessingAction(false);
    }
  }

  // ── Action: Cancel Visit ──
  async function handleCancelPatient(reason: string) {
    if (!cancellingItem) return;
    setIsProcessingAction(true);
    try {
      const res = await fetch(`/api/v1/visits/${cancellingItem.id}/cancel`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ notes: reason }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        showFeedback("error", json.error?.message || "Failed to cancel visit");
        return;
      }
      showFeedback("success", `Visit cancelled for ${cancellingItem.patient.fullName}`);
      setCancellingItem(null);
      await fetchData();
    } catch {
      showFeedback("error", "Network error while cancelling visit");
    } finally {
      setIsProcessingAction(false);
    }
  }

  // Summary Metrics
  const waitingCount = queueItems.filter((q) => q.status === "WAITING").length;
  const inProgressCount = queueItems.filter((q) => q.status === "IN_PROGRESS").length;
  const emergencyCount = queueItems.filter((q) => q.priority === "EMERGENCY").length;

  const totalPages = Math.ceil(totalVisits / PAGE_SIZE);

  return (
    <div className="space-y-6 max-w-[1400px]">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Patient Visits & Department Queues</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Real-time department queue tracking, triage status, and clinical workflow management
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
            Refresh Queue
          </Button>
          <Button
            onClick={() => setShowCreateModal(true)}
            className="bg-teal-600 hover:bg-teal-700 text-white gap-1.5 shadow-sm text-xs"
          >
            <Plus className="h-4 w-4" />
            Issue Queue Ticket / Register Visit
          </Button>
        </div>
      </div>

      {/* Feedback Toast */}
      {feedback && (
        <div
          className={`flex items-center gap-2.5 p-3.5 rounded-xl border text-sm animate-in fade-in-50 ${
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
          <p className="font-medium">{feedback.message}</p>
        </div>
      )}

      {/* Live Queue Summary Metric Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          {
            label: "Waiting in Queue",
            value: waitingCount,
            icon: Clock,
            color: "bg-amber-50 text-amber-700 border-amber-200",
          },
          {
            label: "In Consultation",
            value: inProgressCount,
            icon: Stethoscope,
            color: "bg-blue-50 text-blue-700 border-blue-200",
          },
          {
            label: "Emergency / Urgent",
            value: emergencyCount,
            icon: AlertTriangle,
            color: "bg-rose-50 text-rose-700 border-rose-200",
          },
          {
            label: "Total Hospital Visits",
            value: totalVisits,
            icon: Activity,
            color: "bg-teal-50 text-teal-700 border-teal-200",
          },
        ].map((stat) => (
          <Card key={stat.label} className={`border ${stat.color}`}>
            <CardContent className="pt-4 pb-3">
              <div className="flex items-center gap-2">
                <stat.icon className="h-4 w-4" />
                <span className="text-xs font-semibold">{stat.label}</span>
              </div>
              <p className="text-2xl font-bold mt-1 text-slate-900">{stat.value}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Department Selector Navigation */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1 border-b border-slate-200">
        <button
          onClick={() => setSelectedDeptId("all")}
          className={`px-3.5 py-2 text-xs font-bold rounded-lg transition-all whitespace-nowrap ${
            selectedDeptId === "all"
              ? "bg-slate-900 text-white shadow-sm"
              : "bg-slate-100 text-slate-600 hover:bg-slate-200"
          }`}
        >
          All Departments ({queueItems.length})
        </button>

        {departments.map((dept) => {
          const deptCount = queueItems.filter((q) => q.department?.id === dept.id).length;
          return (
            <button
              key={dept.id}
              onClick={() => setSelectedDeptId(dept.id)}
              className={`flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold rounded-lg transition-all whitespace-nowrap ${
                selectedDeptId === dept.id
                  ? "bg-teal-600 text-white shadow-sm"
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200"
              }`}
            >
              <Building2 className="h-3 w-3" />
              {dept.name}
              {deptCount > 0 && (
                <span className={`text-[10px] px-1.5 py-0.2 rounded-full ${selectedDeptId === dept.id ? "bg-teal-800 text-white" : "bg-teal-100 text-teal-800"}`}>
                  {deptCount}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Controls Bar: View Toggle & Filters */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {/* Mode Switch */}
          <div className="flex items-center p-1 bg-slate-100 rounded-lg border border-slate-200">
            <button
              onClick={() => setViewMode("queue")}
              className={`flex items-center gap-1.5 px-3 py-1 text-xs font-semibold rounded-md transition-all ${
                viewMode === "queue"
                  ? "bg-white text-slate-900 shadow-xs"
                  : "text-slate-500 hover:text-slate-900"
              }`}
            >
              <LayoutGrid className="h-3.5 w-3.5" />
              Live Queue View
            </button>
            <button
              onClick={() => setViewMode("table")}
              className={`flex items-center gap-1.5 px-3 py-1 text-xs font-semibold rounded-md transition-all ${
                viewMode === "table"
                  ? "bg-white text-slate-900 shadow-xs"
                  : "text-slate-500 hover:text-slate-900"
              }`}
            >
              <List className="h-3.5 w-3.5" />
              All Visits Table
            </button>
          </div>

          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger className="w-[160px] h-8 text-xs">
              <SelectValue placeholder="Queue Status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Queue Statuses</SelectItem>
              <SelectItem value="WAITING">Waiting in Line</SelectItem>
              <SelectItem value="IN_PROGRESS">In Progress</SelectItem>
              <SelectItem value="REFERRED">Referred</SelectItem>
              <SelectItem value="COMPLETED">Completed</SelectItem>
              <SelectItem value="CANCELLED">Cancelled</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {viewMode === "table" && (
          <SearchInput
            placeholder="Search visits by patient, ticket, or diagnosis..."
            value={search}
            onChange={setSearch}
            className="max-w-xs"
          />
        )}
      </div>

      {/* ── VIEW 1: Live Department Queue Cards Grid ── */}
      {viewMode === "queue" && (
        <>
          {isLoading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {Array.from({ length: 6 }).map((_, i) => (
                <div key={i} className="h-52 rounded-xl bg-slate-100 animate-pulse" />
              ))}
            </div>
          ) : queueItems.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-20 text-center border border-dashed rounded-2xl bg-slate-50/50">
              <Clock className="h-12 w-12 text-slate-200 mb-3" />
              <h3 className="text-base font-bold text-slate-800">No Patients in This Queue</h3>
              <p className="text-xs text-slate-400 max-w-sm mt-1">
                Patients registered at Reception or referred from other clinics will appear in this queue.
              </p>
              <Button
                onClick={() => setShowCreateModal(true)}
                className="mt-4 bg-teal-600 hover:bg-teal-700 text-white text-xs gap-1.5"
              >
                <Plus className="h-3.5 w-3.5" />
                Issue First Queue Ticket
              </Button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {queueItems.map((item) => (
                <DepartmentQueueCard
                  key={item.id}
                  item={item}
                  onStart={handleStartPatient}
                  onOpenComplete={setCompletingItem}
                  onOpenRefer={setReferringItem}
                  onOpenCancel={setCancellingItem}
                  isProcessing={isProcessingAction}
                />
              ))}
            </div>
          )}
        </>
      )}

      {/* ── VIEW 2: All Historical Visits Table ── */}
      {viewMode === "table" && (
        <div className="space-y-4">
          <div className="rounded-xl border border-slate-200 bg-white overflow-hidden shadow-sm">
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent bg-slate-50">
                  <TableHead className="w-[100px]">Ticket</TableHead>
                  <TableHead className="w-[220px]">Patient</TableHead>
                  <TableHead>Department</TableHead>
                  <TableHead>Attending Doctor</TableHead>
                  <TableHead>Chief Complaint</TableHead>
                  <TableHead>Visit Time</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {isLoading ? (
                  Array.from({ length: 5 }).map((_, i) => (
                    <TableRow key={i}>
                      {Array.from({ length: 8 }).map((_, j) => (
                        <TableCell key={j}>
                          <div className="h-4 bg-slate-100 animate-pulse rounded" />
                        </TableCell>
                      ))}
                    </TableRow>
                  ))
                ) : allVisits.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={8} className="text-center py-16">
                      <Users className="h-10 w-10 text-slate-200 mx-auto mb-2" />
                      <p className="text-slate-500 font-medium text-sm">No visit records found</p>
                    </TableCell>
                  </TableRow>
                ) : (
                  allVisits.map((v) => (
                    <TableRow key={v.id} className="hover:bg-slate-50/60">
                      <TableCell>
                        <code className="text-xs font-mono font-bold bg-slate-100 text-slate-800 px-2 py-0.5 rounded border">
                          {v.queueNumber}
                        </code>
                      </TableCell>
                      <TableCell>
                        <div>
                          <Link
                            href={`/patients/${v.patient.id}`}
                            className="text-xs font-bold text-slate-900 hover:text-teal-700 hover:underline"
                          >
                            {v.patient.fullName}
                          </Link>
                          <p className="text-[11px] font-mono text-slate-400">{v.patient.patientId}</p>
                        </div>
                      </TableCell>
                      <TableCell>
                        <span className="text-xs font-medium text-slate-700">
                          {v.department?.name || "General"}
                        </span>
                      </TableCell>
                      <TableCell>
                        {v.doctor ? (
                          <span className="text-xs text-slate-700 font-medium flex items-center gap-1">
                            <Stethoscope className="h-3 w-3 text-teal-600" />
                            Dr. {v.doctor.fullName}
                          </span>
                        ) : (
                          <span className="text-xs text-slate-400 italic">Unassigned</span>
                        )}
                      </TableCell>
                      <TableCell>
                        <span className="text-xs text-slate-600 line-clamp-1 max-w-xs">
                          {v.complaint || <span className="text-slate-400 italic">Routine visit</span>}
                        </span>
                      </TableCell>
                      <TableCell>
                        <span className="text-xs text-slate-500">{formatDate(v.visitDate)}</span>
                      </TableCell>
                      <TableCell>
                        <StatusBadge status={v.status} />
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center justify-end gap-1">
                          <Link href={`/patients/${v.patient.id}`}>
                            <Button size="sm" variant="ghost" className="h-7 w-7 p-0 text-slate-400 hover:text-teal-600">
                              <Eye className="h-3.5 w-3.5" />
                            </Button>
                          </Link>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="flex items-center justify-between text-xs text-slate-600">
              <span>
                Showing {Math.min((page - 1) * PAGE_SIZE + 1, totalVisits)}–
                {Math.min(page * PAGE_SIZE, totalVisits)} of {totalVisits} visits
              </span>
              <div className="flex items-center gap-1">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  disabled={page === 1}
                  className="h-8 w-8 p-0"
                >
                  <ChevronLeft className="h-4 w-4" />
                </Button>
                {Array.from({ length: Math.min(totalPages, 5) }, (_, i) => (
                  <Button
                    key={i + 1}
                    variant={page === i + 1 ? "default" : "outline"}
                    size="sm"
                    onClick={() => setPage(i + 1)}
                    className={`h-8 w-8 p-0 text-xs ${
                      page === i + 1 ? "bg-teal-600 text-white" : ""
                    }`}
                  >
                    {i + 1}
                  </Button>
                ))}
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  disabled={page === totalPages}
                  className="h-8 w-8 p-0"
                >
                  <ChevronRight className="h-4 w-4" />
                </Button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ── MODALS ── */}

      {/* Create Visit / Reception Modal */}
      <CreateVisitModal
        open={showCreateModal}
        onOpenChange={setShowCreateModal}
        onSuccess={() => {
          showFeedback("success", "Queue ticket issued! Patient added to department queue.");
          fetchData();
        }}
      />

      {/* Complete Visit Modal */}
      {completingItem && (
        <CompleteVisitModal
          open={!!completingItem}
          onOpenChange={(open) => {
            if (!open) setCompletingItem(null);
          }}
          patientName={completingItem.patient.fullName}
          queueNumber={completingItem.queueNumber}
          onConfirm={handleCompletePatient}
          isSubmitting={isProcessingAction}
        />
      )}

      {/* Refer Visit Modal */}
      {referringItem && (
        <ReferVisitModal
          open={!!referringItem}
          onOpenChange={(open) => {
            if (!open) setReferringItem(null);
          }}
          patientName={referringItem.patient.fullName}
          queueNumber={referringItem.queueNumber}
          departments={departments}
          doctors={doctors}
          currentDepartmentId={referringItem.department?.id}
          onConfirm={handleReferPatient}
          isSubmitting={isProcessingAction}
        />
      )}

      {/* Cancel Visit Modal */}
      {cancellingItem && (
        <CancelVisitModal
          open={!!cancellingItem}
          onOpenChange={(open) => {
            if (!open) setCancellingItem(null);
          }}
          patientName={cancellingItem.patient.fullName}
          queueNumber={cancellingItem.queueNumber}
          onConfirm={handleCancelPatient}
          isSubmitting={isProcessingAction}
        />
      )}
    </div>
  );
}
