"use client";

import React, { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { SearchInput } from "@/components/shared/search-input";
import { formatDate, calculateAge } from "@/lib/utils";
import {
  Stethoscope, Clock, CheckCircle2, Play,
  FileText, ArrowRight, RefreshCw
} from "lucide-react";

interface ConsultationSummary {
  id: string;
  status: "DRAFT" | "SIGNED_OFF";
  diagnosis: string | null;
  chiefComplaint: string | null;
  createdAt: string;
  signedAt: string | null;
  patient: {
    id: string;
    patientId: string;
    fullName: string;
    gender: string;
    dateOfBirth: string;
    phone: string;
  };
  doctor: {
    id: string;
    fullName: string;
    professionalRole: string;
  };
  visit: {
    id: string;
    queueNumber: string | null;
    visitDate: string;
    status: string;
    priority: string;
    department: { id: string; name: string } | null;
  };
  _count?: {
    labRequests: number;
    radiologyRequests: number;
    prescriptions: number;
  };
}

interface WaitingPatient {
  id: string;
  queueNumber: string;
  visitDate: string;
  status: string;
  priority: string;
  complaint: string | null;
  patient: {
    id: string;
    patientId: string;
    fullName: string;
    gender: string;
    dateOfBirth: string;
  };
  department: {
    id: string;
    name: string;
  } | null;
}

export default function ConsultationsWorkstationPage() {
  const [activeTab, setActiveTab] = useState<"active" | "waiting" | "signed_off">("active");
  const [consultations, setConsultations] = useState<ConsultationSummary[]>([]);
  const [waitingPatients, setWaitingPatients] = useState<WaitingPatient[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [isStartingId, setIsStartingId] = useState<string | null>(null);

  const fetchData = useCallback(async () => {
    setIsLoading(true);
    try {
      const [consultRes, queueRes] = await Promise.all([
        fetch("/api/v1/consultations?limit=50"),
        fetch("/api/v1/visits/queue?status=WAITING"),
      ]);

      const consultJson = await consultRes.json();
      const queueJson = await queueRes.json();

      if (consultJson.success) setConsultations(consultJson.data);
      if (queueJson.success) setWaitingPatients(queueJson.data);
    } catch {
      // ignore
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  async function handleStartConsultation(visitId: string) {
    setIsStartingId(visitId);
    try {
      // 1. Mark visit as IN_PROGRESS
      await fetch(`/api/v1/visits/${visitId}/start`, { method: "POST" });
      // 2. Initialize or fetch consultation draft
      const res = await fetch("/api/v1/consultations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ visitId }),
      });
      const json = await res.json();
      if (json.success) {
        window.location.href = `/consultations/${visitId}`;
      }
    } catch {
      // ignore
    } finally {
      setIsStartingId(null);
    }
  }

  const activeDrafts = consultations.filter((c) => c.status === "DRAFT");
  const signedOffList = consultations.filter((c) => c.status === "SIGNED_OFF");

  const filteredActive = activeDrafts.filter((c) => {
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return (
      c.patient.fullName.toLowerCase().includes(q) ||
      c.patient.patientId.toLowerCase().includes(q) ||
      (c.diagnosis && c.diagnosis.toLowerCase().includes(q))
    );
  });

  const filteredSignedOff = signedOffList.filter((c) => {
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return (
      c.patient.fullName.toLowerCase().includes(q) ||
      c.patient.patientId.toLowerCase().includes(q) ||
      (c.diagnosis && c.diagnosis.toLowerCase().includes(q))
    );
  });

  return (
    <div className="space-y-6 max-w-[1400px]">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl font-bold text-slate-900">Physician Consultations</h1>
            <Badge className="bg-teal-600 text-white font-bold text-xs">
              Doctor Workstation
            </Badge>
          </div>
          <p className="text-sm text-slate-500 mt-0.5">
            Clinical documentation workspace, diagnostic orders, e-prescribing, and medical records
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
          Refresh Workstation
        </Button>
      </div>

      {/* Summary KPI Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
        <Card className="border border-blue-200 bg-blue-50/30">
          <CardContent className="pt-4 pb-3">
            <div className="flex items-center gap-2 text-blue-700">
              <Stethoscope className="h-4 w-4" />
              <span className="text-xs font-semibold">Active In-Progress Consultations</span>
            </div>
            <p className="text-2xl font-bold mt-1 text-slate-900">{activeDrafts.length}</p>
          </CardContent>
        </Card>

        <Card className="border border-amber-200 bg-amber-50/30">
          <CardContent className="pt-4 pb-3">
            <div className="flex items-center gap-2 text-amber-700">
              <Clock className="h-4 w-4" />
              <span className="text-xs font-semibold">Patients Waiting in Queue</span>
            </div>
            <p className="text-2xl font-bold mt-1 text-slate-900">{waitingPatients.length}</p>
          </CardContent>
        </Card>

        <Card className="border border-emerald-200 bg-emerald-50/30">
          <CardContent className="pt-4 pb-3">
            <div className="flex items-center gap-2 text-emerald-700">
              <CheckCircle2 className="h-4 w-4" />
              <span className="text-xs font-semibold">Signed-off Encounters</span>
            </div>
            <p className="text-2xl font-bold mt-1 text-slate-900">{signedOffList.length}</p>
          </CardContent>
        </Card>
      </div>

      {/* Navigation Tabs & Search */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-2">
        <div className="flex items-center gap-2">
          <button
            onClick={() => setActiveTab("active")}
            className={`px-3.5 py-1.5 text-xs font-bold rounded-lg transition-all ${
              activeTab === "active"
                ? "bg-slate-900 text-white shadow-xs"
                : "text-slate-500 hover:text-slate-900"
            }`}
          >
            In-Progress ({activeDrafts.length})
          </button>
          <button
            onClick={() => setActiveTab("waiting")}
            className={`px-3.5 py-1.5 text-xs font-bold rounded-lg transition-all ${
              activeTab === "waiting"
                ? "bg-slate-900 text-white shadow-xs"
                : "text-slate-500 hover:text-slate-900"
            }`}
          >
            Waiting in Queue ({waitingPatients.length})
          </button>
          <button
            onClick={() => setActiveTab("signed_off")}
            className={`px-3.5 py-1.5 text-xs font-bold rounded-lg transition-all ${
              activeTab === "signed_off"
                ? "bg-slate-900 text-white shadow-xs"
                : "text-slate-500 hover:text-slate-900"
            }`}
          >
            Signed-off History ({signedOffList.length})
          </button>
        </div>

        {activeTab !== "waiting" && (
          <SearchInput
            placeholder="Search by patient, ID, or diagnosis..."
            value={search}
            onChange={setSearch}
            className="max-w-xs"
          />
        )}
      </div>

      {/* ── TAB 1: Active In-Progress Consultations ── */}
      {activeTab === "active" && (
        <>
          {isLoading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {Array.from({ length: 3 }).map((_, i) => (
                <div key={i} className="h-44 bg-slate-100 rounded-xl animate-pulse" />
              ))}
            </div>
          ) : filteredActive.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 text-center border border-dashed rounded-2xl bg-slate-50/50">
              <Stethoscope className="h-10 w-10 text-slate-300 mb-2" />
              <h3 className="text-sm font-bold text-slate-800">No In-Progress Consultations</h3>
              <p className="text-xs text-slate-400 mt-1 max-w-sm">
                Select a patient from the Waiting in Queue tab to open a clinical consultation room.
              </p>
              <Button
                size="sm"
                onClick={() => setActiveTab("waiting")}
                className="mt-3 bg-teal-600 hover:bg-teal-700 text-white text-xs gap-1"
              >
                View Waiting Queue ({waitingPatients.length})
              </Button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {filteredActive.map((c) => (
                <Card key={c.id} className="border-teal-200 bg-white hover:shadow-md transition-all">
                  <CardContent className="p-4 space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-xs font-black px-2 py-0.5 rounded bg-slate-900 text-white">
                        {c.visit.queueNumber || "Q-000"}
                      </span>
                      <Badge className="bg-blue-600 text-white text-[10px]">
                        Draft In Progress
                      </Badge>
                    </div>

                    <div>
                      <h4 className="font-bold text-sm text-slate-900">{c.patient.fullName}</h4>
                      <p className="text-xs text-slate-500 font-mono">
                        {c.patient.patientId} • {calculateAge(c.patient.dateOfBirth)} yrs ({c.patient.gender})
                      </p>
                    </div>

                    {c.chiefComplaint && (
                      <p className="text-xs text-slate-600 bg-slate-50 p-2 rounded border border-slate-100 line-clamp-2">
                        <strong>Complaint: </strong>{c.chiefComplaint}
                      </p>
                    )}

                    <div className="pt-2 border-t border-slate-100 flex items-center justify-between">
                      <span className="text-[11px] text-slate-400 font-mono">
                        {formatDate(c.createdAt)}
                      </span>
                      <Link href={`/consultations/${c.visit.id}`}>
                        <Button size="sm" className="bg-teal-600 hover:bg-teal-700 text-white text-xs h-8 gap-1">
                          Resume Consultation <ArrowRight className="h-3.5 w-3.5" />
                        </Button>
                      </Link>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </>
      )}

      {/* ── TAB 2: Waiting in Department Queue ── */}
      {activeTab === "waiting" && (
        <>
          {isLoading ? (
            <div className="space-y-3">
              {Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className="h-20 bg-slate-100 rounded-xl animate-pulse" />
              ))}
            </div>
          ) : waitingPatients.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 text-center border border-dashed rounded-2xl bg-slate-50/50">
              <Clock className="h-10 w-10 text-slate-300 mb-2" />
              <h3 className="text-sm font-bold text-slate-800">No Waiting Patients</h3>
              <p className="text-xs text-slate-400 mt-1">
                All registered patients have been attended to or the queue is currently clear.
              </p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {waitingPatients.map((p) => (
                <Card key={p.id} className="border-slate-200 bg-white hover:shadow-xs transition-all">
                  <CardContent className="p-4 flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <span className="font-mono text-sm font-black px-2.5 py-1 rounded-lg bg-slate-900 text-white shadow-xs">
                        {p.queueNumber}
                      </span>
                      <div>
                        <div className="flex items-center gap-2">
                          <h4 className="font-bold text-sm text-slate-900">{p.patient.fullName}</h4>
                          <code className="text-xs font-mono text-slate-500 bg-slate-100 px-1.5 py-0.2 rounded border">
                            {p.patient.patientId}
                          </code>
                          <Badge
                            variant="outline"
                            className={`text-[10px] uppercase font-bold ${
                              p.priority === "EMERGENCY" ? "bg-rose-50 text-rose-700 border-rose-200 animate-pulse" : "text-slate-500"
                            }`}
                          >
                            {p.priority}
                          </Badge>
                        </div>
                        <p className="text-xs text-slate-500 mt-0.5">
                          {p.department?.name || "OPD"} • {p.complaint || "Routine consultation"}
                        </p>
                      </div>
                    </div>

                    <Button
                      size="sm"
                      disabled={isStartingId === p.id}
                      onClick={() => handleStartConsultation(p.id)}
                      className="bg-teal-600 hover:bg-teal-700 text-white text-xs h-8 gap-1.5 shadow-sm"
                    >
                      <Play className="h-3.5 w-3.5 fill-white" />
                      {isStartingId === p.id ? "Opening Room..." : "Start Consultation"}
                    </Button>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </>
      )}

      {/* ── TAB 3: Signed-off History ── */}
      {activeTab === "signed_off" && (
        <div className="space-y-3">
          {filteredSignedOff.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 text-center border border-dashed rounded-2xl bg-slate-50/50">
              <FileText className="h-10 w-10 text-slate-300 mb-2" />
              <h3 className="text-sm font-bold text-slate-800">No Signed-off Records</h3>
              <p className="text-xs text-slate-400 mt-1">Completed encounters will be archived here permanently.</p>
            </div>
          ) : (
            filteredSignedOff.map((c) => (
              <Card key={c.id} className="border-slate-200 bg-white">
                <CardContent className="p-4 flex flex-wrap items-center justify-between gap-4">
                  <div className="space-y-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-black px-2 py-0.5 rounded bg-slate-100 text-slate-700 border">
                        {c.visit.queueNumber || "Q-000"}
                      </span>
                      <h4 className="font-bold text-sm text-slate-900 truncate">{c.patient.fullName}</h4>
                      <code className="text-xs font-mono text-slate-500">{c.patient.patientId}</code>
                      <Badge className="bg-emerald-600 text-white text-[10px]">
                        Signed Off
                      </Badge>
                    </div>

                    <p className="text-xs text-slate-700 font-semibold">
                      Diagnosis: <span className="font-normal text-slate-900">{c.diagnosis || "Undiagnosed"}</span>
                    </p>

                    <p className="text-[11px] text-slate-400 font-mono">
                      Signed on {c.signedAt ? formatDate(c.signedAt) : formatDate(c.createdAt)} by Dr. {c.doctor.fullName}
                    </p>
                  </div>

                  <Link href={`/consultations/${c.visit.id}`}>
                    <Button variant="outline" size="sm" className="text-xs h-8 gap-1 text-slate-700">
                      View Permanent Record <ArrowRight className="h-3.5 w-3.5" />
                    </Button>
                  </Link>
                </CardContent>
              </Card>
            ))
          )}
        </div>
      )}
    </div>
  );
}
