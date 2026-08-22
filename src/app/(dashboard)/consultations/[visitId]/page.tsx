"use client";

import React, { useState, useEffect, useCallback, useRef } from "react";
import { useParams, useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { ConsultationHeader } from "@/components/consultations/consultation-header";
import {
  ClinicalNotesEditor,
  ClinicalNotesState,
} from "@/components/consultations/clinical-notes-editor";
import {
  LabOrderModal,
  LabOrderItem,
} from "@/components/consultations/lab-order-modal";
import {
  RadiologyOrderModal,
  RadiologyOrderItem,
} from "@/components/consultations/radiology-order-modal";
import {
  PrescriptionEditor,
  PrescriptionLineItem,
} from "@/components/consultations/prescription-editor";
import { SignOffDialog } from "@/components/consultations/sign-off-dialog";
import { ReferVisitModal } from "@/components/visits/queue-actions-modal";
import { formatDate } from "@/lib/utils";
import {
  FileText, FlaskConical, Radiation, Pill, History,
  Save, Lock, ArrowRight, CheckCircle2, AlertCircle, Plus
} from "lucide-react";

interface ConsultationFullData {
  id: string;
  status: "DRAFT" | "SIGNED_OFF";
  chiefComplaint: string | null;
  symptoms: string | null;
  observations: string | null;
  diagnosis: string | null;
  treatmentPlan: string | null;
  notes: string | null;
  signedAt: string | null;
  patient: {
    id: string;
    patientId: string;
    fullName: string;
    gender: string;
    dateOfBirth: string;
    phone: string;
    address: string | null;
    emergencyContact: string | null;
    medicalHistory: string | null;
  };
  doctor: {
    id: string;
    staffId: string;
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
  labRequests: Array<{
    id: string;
    testName: string;
    testCode: string | null;
    priority: string;
    clinicalNotes: string | null;
    status: string;
    createdAt: string;
  }>;
  radiologyRequests: Array<{
    id: string;
    studyType: string;
    bodyPart: string;
    clinicalInfo: string | null;
    priority: string;
    status: string;
    createdAt: string;
  }>;
  prescriptions: Array<{
    id: string;
    status: string;
    notes: string | null;
    createdAt: string;
    items: Array<{
      id: string;
      drugName: string;
      dosage: string;
      route: string;
      frequency: string;
      duration: string;
      instructions: string | null;
    }>;
  }>;
}

interface PriorHistoryRecord {
  id: string;
  diagnosis: string | null;
  chiefComplaint: string | null;
  treatmentPlan: string | null;
  signedAt: string | null;
  doctor: { fullName: string };
  visit: { visitDate: string; department?: { name: string } | null };
}

export default function ConsultationRoomPage() {
  const params = useParams();
  const router = useRouter();
  const visitId = params.visitId as string;

  const [activeTab, setActiveTab] = useState<"notes" | "labs" | "radiology" | "prescriptions" | "history">("notes");
  const [data, setData] = useState<ConsultationFullData | null>(null);
  const [notes, setNotes] = useState<ClinicalNotesState>({
    chiefComplaint: "",
    symptoms: "",
    observations: "",
    diagnosis: "",
    treatmentPlan: "",
    notes: "",
  });

  const [priorHistory, setPriorHistory] = useState<PriorHistoryRecord[]>([]);
  const [departments, setDepartments] = useState<Array<{ id: string; name: string }>>([]);
  const [doctors, setDoctors] = useState<Array<{ id: string; fullName: string; professionalRole: string }>>([]);

  const [isLoading, setIsLoading] = useState(true);
  const [isAutosaving, setIsAutosaving] = useState(false);
  const [lastSavedAt, setLastSavedAt] = useState<Date | null>(null);
  const [feedback, setFeedback] = useState<{ type: "success" | "error"; message: string } | null>(null);

  // Modals
  const [showLabModal, setShowLabModal] = useState(false);
  const [showRadiologyModal, setShowRadiologyModal] = useState(false);
  const [showSignOffModal, setShowSignOffModal] = useState(false);
  const [showReferModal, setShowReferModal] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const isInitialMount = useRef(true);

  function showToast(type: "success" | "error", message: string) {
    setFeedback({ type, message });
    setTimeout(() => setFeedback(null), 4000);
  }

  // Load Consultation & Initial Details
  const loadConsultation = useCallback(async () => {
    try {
      setIsLoading(true);
      // Try to initialize or get existing consultation
      const res = await fetch("/api/v1/consultations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ visitId }),
      });

      const json = await res.json();
      if (json.success && json.data) {
        const c = json.data as ConsultationFullData;
        setData(c);
        setNotes({
          chiefComplaint: c.chiefComplaint || "",
          symptoms: c.symptoms || "",
          observations: c.observations || "",
          diagnosis: c.diagnosis || "",
          treatmentPlan: c.treatmentPlan || "",
          notes: c.notes || "",
        });

        // Load patient's prior medical encounters for context
        if (c.patient?.id) {
          fetch(`/api/v1/patients/${c.patient.id}`)
            .then((r) => r.json())
            .then((pJson) => {
              if (pJson.success && pJson.data?.visits) {
                // filter past completed visits
                setPriorHistory(
                  pJson.data.visits
                    .filter((v: { id: string; status: string }) => v.id !== visitId && v.status === "COMPLETED")
                    .map((v: { id: string; diagnosis: string; complaint: string; treatment: string; visitDate: string; doctor?: { fullName: string }; department?: { name: string } }) => ({
                      id: v.id,
                      diagnosis: v.diagnosis,
                      chiefComplaint: v.complaint,
                      treatmentPlan: v.treatment,
                      signedAt: v.visitDate,
                      doctor: { fullName: v.doctor?.fullName || "Physician" },
                      visit: { visitDate: v.visitDate, department: v.department },
                    }))
                );
              }
            });
        }
      }
    } catch {
      showToast("error", "Failed to load clinical consultation workspace");
    } finally {
      setIsLoading(false);
    }
  }, [visitId]);

  useEffect(() => {
    loadConsultation();
    // Load departments and doctors for referral
    Promise.all([
      fetch("/api/v1/departments?limit=100").then((r) => r.json()),
      fetch("/api/v1/staff?role=DOCTOR&limit=100").then((r) => r.json()),
    ]).then(([dJson, sJson]) => {
      if (dJson.success) setDepartments(dJson.data);
      if (sJson.success) setDoctors(sJson.data);
    });
  }, [loadConsultation]);

  // Safe Autosave Engine (Debounced 3000ms after edits)
  const saveDraft = useCallback(
    async (notesToSave: ClinicalNotesState) => {
      if (!data || data.status === "SIGNED_OFF") return;
      setIsAutosaving(true);
      try {
        const res = await fetch(`/api/v1/consultations/${data.id}/draft`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(notesToSave),
        });
        const json = await res.json();
        if (json.success) {
          setLastSavedAt(new Date());
        }
      } catch {
        // silent fail on autosave draft
      } finally {
        setIsAutosaving(false);
      }
    },
    [data]
  );

  function handleNotesChange(field: keyof ClinicalNotesState, value: string) {
    setNotes((prev) => {
      const updated = { ...prev, [field]: value };
      return updated;
    });
  }

  // Trigger autosave when notes change after initial mount
  useEffect(() => {
    if (isInitialMount.current) {
      isInitialMount.current = false;
      return;
    }
    if (!data || data.status === "SIGNED_OFF") return;

    const timer = setTimeout(() => {
      saveDraft(notes);
    }, 2500);

    return () => clearTimeout(timer);
  }, [notes, saveDraft, data]);

  // Submit Lab Orders
  async function handleOrderLabs(items: LabOrderItem[]) {
    if (!data) return;
    setIsSubmitting(true);
    try {
      const res = await fetch(`/api/v1/consultations/${data.id}/lab-requests`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ items }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        showToast("error", json.error?.message || "Failed to order lab tests");
        return;
      }
      showToast("success", `${items.length} laboratory investigations ordered successfully`);
      setShowLabModal(false);
      await loadConsultation();
    } catch {
      showToast("error", "Network error ordering lab tests");
    } finally {
      setIsSubmitting(false);
    }
  }

  // Submit Radiology Orders
  async function handleOrderRadiology(items: RadiologyOrderItem[]) {
    if (!data) return;
    setIsSubmitting(true);
    try {
      const res = await fetch(`/api/v1/consultations/${data.id}/radiology-requests`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ items }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        showToast("error", json.error?.message || "Failed to order imaging studies");
        return;
      }
      showToast("success", `${items.length} radiology study request(s) ordered`);
      setShowRadiologyModal(false);
      await loadConsultation();
    } catch {
      showToast("error", "Network error ordering imaging studies");
    } finally {
      setIsSubmitting(false);
    }
  }

  // Submit Prescriptions
  async function handleSavePrescription(rxData: { notes?: string; items: PrescriptionLineItem[] }) {
    if (!data) return;
    setIsSubmitting(true);
    try {
      const res = await fetch(`/api/v1/consultations/${data.id}/prescription`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(rxData),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        showToast("error", json.error?.message || "Failed to issue prescription");
        return;
      }
      showToast("success", `Prescription issued with ${rxData.items.length} medications`);
      await loadConsultation();
    } catch {
      showToast("error", "Network error issuing prescription");
    } finally {
      setIsSubmitting(false);
    }
  }

  // Sign-Off Consultation
  async function handleConfirmSignOff() {
    if (!data) return;
    setIsSubmitting(true);
    try {
      const res = await fetch(`/api/v1/consultations/${data.id}/complete`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(notes),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        showToast("error", json.error?.message || "Failed to sign off consultation");
        return;
      }
      showToast("success", "Encounter signed off and permanently added to patient record");
      setShowSignOffModal(false);
      await loadConsultation();
    } catch {
      showToast("error", "Network error during sign off");
    } finally {
      setIsSubmitting(false);
    }
  }

  // Refer Patient
  async function handleReferPatient(referralData: { referredDepartmentId: string; referralNotes: string; doctorId?: string }) {
    setIsSubmitting(true);
    try {
      // First autosave notes
      await saveDraft(notes);
      const res = await fetch(`/api/v1/visits/${visitId}/refer`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(referralData),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        showToast("error", json.error?.message || "Failed to refer patient");
        return;
      }
      showToast("success", "Patient referred to target department queue");
      setShowReferModal(false);
      router.push("/consultations");
    } catch {
      showToast("error", "Network error referring patient");
    } finally {
      setIsSubmitting(false);
    }
  }

  if (isLoading || !data) {
    return (
      <div className="space-y-4 max-w-[1200px] animate-pulse">
        <div className="h-28 bg-slate-200 rounded-2xl" />
        <div className="h-96 bg-slate-100 rounded-2xl" />
      </div>
    );
  }

  const isReadOnly = data.status === "SIGNED_OFF";

  return (
    <div className="space-y-5 max-w-[1300px] pb-20">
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
          <span>{feedback.message}</span>
        </div>
      )}

      {/* Patient & Encounter Header */}
      <ConsultationHeader
        patient={data.patient}
        visit={data.visit}
        status={data.status}
        signedAt={data.signedAt}
        isAutosaving={isAutosaving}
        lastSavedAt={lastSavedAt}
        onOpenHistory={() => setActiveTab("history")}
      />

      {/* Tab Navigation Strip */}
      <div className="flex items-center gap-2 border-b border-slate-200 pb-2">
        <button
          onClick={() => setActiveTab("notes")}
          className={`flex items-center gap-1.5 px-4 py-2 text-xs font-bold rounded-lg transition-all ${
            activeTab === "notes"
              ? "bg-teal-600 text-white shadow-xs"
              : "bg-slate-100 text-slate-600 hover:bg-slate-200"
          }`}
        >
          <FileText className="h-3.5 w-3.5" />
          Clinical Notes (SOAP)
        </button>

        <button
          onClick={() => setActiveTab("labs")}
          className={`flex items-center gap-1.5 px-4 py-2 text-xs font-bold rounded-lg transition-all ${
            activeTab === "labs"
              ? "bg-teal-600 text-white shadow-xs"
              : "bg-slate-100 text-slate-600 hover:bg-slate-200"
          }`}
        >
          <FlaskConical className="h-3.5 w-3.5" />
          Lab Diagnostics ({data.labRequests.length})
        </button>

        <button
          onClick={() => setActiveTab("radiology")}
          className={`flex items-center gap-1.5 px-4 py-2 text-xs font-bold rounded-lg transition-all ${
            activeTab === "radiology"
              ? "bg-teal-600 text-white shadow-xs"
              : "bg-slate-100 text-slate-600 hover:bg-slate-200"
          }`}
        >
          <Radiation className="h-3.5 w-3.5" />
          Radiology & Imaging ({data.radiologyRequests.length})
        </button>

        <button
          onClick={() => setActiveTab("prescriptions")}
          className={`flex items-center gap-1.5 px-4 py-2 text-xs font-bold rounded-lg transition-all ${
            activeTab === "prescriptions"
              ? "bg-teal-600 text-white shadow-xs"
              : "bg-slate-100 text-slate-600 hover:bg-slate-200"
          }`}
        >
          <Pill className="h-3.5 w-3.5" />
          E-Prescribe ({data.prescriptions.length})
        </button>

        <button
          onClick={() => setActiveTab("history")}
          className={`flex items-center gap-1.5 px-4 py-2 text-xs font-bold rounded-lg transition-all ${
            activeTab === "history"
              ? "bg-teal-600 text-white shadow-xs"
              : "bg-slate-100 text-slate-600 hover:bg-slate-200"
          }`}
        >
          <History className="h-3.5 w-3.5" />
          Prior Medical Encounters ({priorHistory.length})
        </button>
      </div>

      {/* ── TAB 1: Clinical Notes (SOAP) ── */}
      {activeTab === "notes" && (
        <ClinicalNotesEditor
          data={notes}
          onChange={handleNotesChange}
          readOnly={isReadOnly}
        />
      )}

      {/* ── TAB 2: Laboratory Diagnostics ── */}
      {activeTab === "labs" && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-slate-800">Laboratory Investigations</h3>
              <p className="text-xs text-slate-500">Requisitions ordered during this consultation</p>
            </div>
            {!isReadOnly && (
              <Button
                size="sm"
                onClick={() => setShowLabModal(true)}
                className="bg-teal-600 hover:bg-teal-700 text-white text-xs gap-1.5"
              >
                <Plus className="h-3.5 w-3.5" />
                Order Laboratory Tests
              </Button>
            )}
          </div>

          {data.labRequests.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 text-center border border-dashed rounded-2xl bg-slate-50/50">
              <FlaskConical className="h-10 w-10 text-slate-300 mb-2" />
              <h4 className="text-sm font-bold text-slate-700">No Laboratory Tests Ordered</h4>
              <p className="text-xs text-slate-400 mt-1 max-w-sm">
                Order full blood counts, metabolic panels, cultures, or specific pathology tests.
              </p>
              {!isReadOnly && (
                <Button
                  size="sm"
                  onClick={() => setShowLabModal(true)}
                  className="mt-3 bg-teal-600 hover:bg-teal-700 text-white text-xs gap-1"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Order First Lab Test
                </Button>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {data.labRequests.map((lab) => (
                <Card key={lab.id} className="border-teal-200 bg-white">
                  <CardContent className="p-4 space-y-2 text-xs">
                    <div className="flex items-center justify-between">
                      <strong className="text-sm font-bold text-slate-900">{lab.testName}</strong>
                      <Badge
                        variant={lab.priority === "STAT" ? "destructive" : "outline"}
                        className={`text-[10px] font-bold ${
                          lab.priority === "STAT"
                            ? "animate-pulse"
                            : lab.priority === "URGENT"
                            ? "bg-amber-50 text-amber-800 border-amber-300"
                            : "bg-slate-50 text-slate-600"
                        }`}
                      >
                        {lab.priority}
                      </Badge>
                    </div>

                    <div className="flex items-center justify-between text-slate-500 pt-1 border-t border-slate-100">
                      <span>Status: <Badge variant="outline" className="text-[10px] bg-slate-100">{lab.status}</Badge></span>
                      <span className="font-mono text-[11px]">{formatDate(lab.createdAt)}</span>
                    </div>

                    {lab.clinicalNotes && (
                      <p className="text-[11px] text-slate-600 bg-slate-50 p-1.5 rounded border border-slate-100">
                        <strong>Indication:</strong> {lab.clinicalNotes}
                      </p>
                    )}
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ── TAB 3: Radiology & Imaging ── */}
      {activeTab === "radiology" && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-slate-800">Radiology & Diagnostic Imaging</h3>
              <p className="text-xs text-slate-500">X-Rays, Ultrasound, CT, and MRI orders</p>
            </div>
            {!isReadOnly && (
              <Button
                size="sm"
                onClick={() => setShowRadiologyModal(true)}
                className="bg-indigo-600 hover:bg-indigo-700 text-white text-xs gap-1.5"
              >
                <Plus className="h-3.5 w-3.5" />
                Order Radiology Studies
              </Button>
            )}
          </div>

          {data.radiologyRequests.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 text-center border border-dashed rounded-2xl bg-slate-50/50">
              <Radiation className="h-10 w-10 text-slate-300 mb-2" />
              <h4 className="text-sm font-bold text-slate-700">No Radiology Studies Ordered</h4>
              <p className="text-xs text-slate-400 mt-1 max-w-sm">
                Request plain radiographs, ultrasound scans, computed tomography, or MRI investigations.
              </p>
              {!isReadOnly && (
                <Button
                  size="sm"
                  onClick={() => setShowRadiologyModal(true)}
                  className="mt-3 bg-indigo-600 hover:bg-indigo-700 text-white text-xs gap-1"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Order Imaging Study
                </Button>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {data.radiologyRequests.map((rad) => (
                <Card key={rad.id} className="border-indigo-200 bg-white">
                  <CardContent className="p-4 space-y-2 text-xs">
                    <div className="flex items-center justify-between">
                      <strong className="text-sm font-bold text-slate-900">{rad.studyType} — {rad.bodyPart}</strong>
                      <Badge variant="outline" className="text-[10px] font-bold">
                        {rad.priority}
                      </Badge>
                    </div>

                    <div className="flex items-center justify-between text-slate-500 pt-1 border-t border-slate-100">
                      <span>Status: <Badge variant="outline" className="text-[10px] bg-slate-100">{rad.status}</Badge></span>
                      <span className="font-mono text-[11px]">{formatDate(rad.createdAt)}</span>
                    </div>

                    {rad.clinicalInfo && (
                      <p className="text-[11px] text-slate-600 bg-slate-50 p-1.5 rounded border border-slate-100">
                        <strong>Indication:</strong> {rad.clinicalInfo}
                      </p>
                    )}
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ── TAB 4: Prescriptions (E-Prescribe) ── */}
      {activeTab === "prescriptions" && (
        <PrescriptionEditor
          onSavePrescription={handleSavePrescription}
          existingPrescriptions={data.prescriptions}
          readOnly={isReadOnly}
          isSubmitting={isSubmitting}
        />
      )}

      {/* ── TAB 5: Prior Medical Encounters & History ── */}
      {activeTab === "history" && (
        <div className="space-y-3">
          {priorHistory.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 text-center border border-dashed rounded-2xl bg-slate-50/50">
              <History className="h-10 w-10 text-slate-300 mb-2" />
              <h4 className="text-sm font-bold text-slate-700">First Hospital Encounter</h4>
              <p className="text-xs text-slate-400 mt-1">No previous signed-off medical history found for this patient.</p>
            </div>
          ) : (
            priorHistory.map((h) => (
              <Card key={h.id} className="border-slate-200 bg-white">
                <CardContent className="p-4 space-y-2 text-xs">
                  <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                    <span className="font-bold text-sm text-slate-900">Diagnosis: {h.diagnosis || "Undiagnosed"}</span>
                    <span className="text-slate-400 font-mono text-[11px]">{formatDate(h.signedAt || "")}</span>
                  </div>
                  {h.chiefComplaint && <p className="text-slate-600"><strong>Chief Complaint: </strong>{h.chiefComplaint}</p>}
                  {h.treatmentPlan && <p className="text-slate-600"><strong>Treatment Plan: </strong>{h.treatmentPlan}</p>}
                  <p className="text-[11px] text-slate-400">Attended by Dr. {h.doctor.fullName} ({h.visit.department?.name || "General Clinic"})</p>
                </CardContent>
              </Card>
            ))
          )}
        </div>
      )}

      {/* ── Sticky Bottom Action Bar ── */}
      <div className="fixed bottom-0 left-0 right-0 z-30 bg-white/95 backdrop-blur-md border-t border-slate-200 px-6 py-3 shadow-lg">
        <div className="max-w-[1300px] mx-auto flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs">
            <span className="font-semibold text-slate-700">Status:</span>
            {isReadOnly ? (
              <Badge className="bg-emerald-600 text-white font-bold">
                <CheckCircle2 className="h-3 w-3 mr-1" />
                Permanent Medical Record Signed Off
              </Badge>
            ) : (
              <Badge className="bg-blue-600 text-white font-bold">
                Draft Encounter In-Progress
              </Badge>
            )}
          </div>

          <div className="flex items-center gap-2">
            {!isReadOnly && (
              <>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => saveDraft(notes)}
                  disabled={isAutosaving}
                  className="text-xs h-8 gap-1.5 border-slate-300"
                >
                  <Save className="h-3.5 w-3.5 text-slate-600" />
                  {isAutosaving ? "Saving..." : "Save Draft"}
                </Button>

                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setShowReferModal(true)}
                  className="text-xs h-8 gap-1.5 border-indigo-300 text-indigo-700 bg-indigo-50 hover:bg-indigo-100"
                >
                  <ArrowRight className="h-3.5 w-3.5" />
                  Refer Patient
                </Button>

                <Button
                  size="sm"
                  onClick={() => setShowSignOffModal(true)}
                  className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs h-8 gap-1.5 shadow-sm"
                >
                  <Lock className="h-3.5 w-3.5" />
                  Finalize & Sign Off
                </Button>
              </>
            )}

            {isReadOnly && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => router.push("/consultations")}
                className="text-xs h-8 gap-1 text-slate-700"
              >
                Return to Workstation
              </Button>
            )}
          </div>
        </div>
      </div>

      {/* ── Dialog Modals ── */}
      <LabOrderModal
        open={showLabModal}
        onOpenChange={setShowLabModal}
        onSubmit={handleOrderLabs}
        isSubmitting={isSubmitting}
      />

      <RadiologyOrderModal
        open={showRadiologyModal}
        onOpenChange={setShowRadiologyModal}
        onSubmit={handleOrderRadiology}
        isSubmitting={isSubmitting}
      />

      <SignOffDialog
        open={showSignOffModal}
        onOpenChange={setShowSignOffModal}
        patientName={data.patient.fullName}
        notes={notes}
        labCount={data.labRequests.length}
        radiologyCount={data.radiologyRequests.length}
        prescriptionCount={data.prescriptions.length}
        onConfirmSignOff={handleConfirmSignOff}
        isSubmitting={isSubmitting}
      />

      {/* Refer Visit Modal */}
      <ReferVisitModal
        open={showReferModal}
        onOpenChange={setShowReferModal}
        patientName={data.patient.fullName}
        queueNumber={data.visit.queueNumber || "Q-000"}
        departments={departments}
        doctors={doctors}
        currentDepartmentId={data.visit.department?.id}
        onConfirm={handleReferPatient}
        isSubmitting={isSubmitting}
      />
    </div>
  );
}
