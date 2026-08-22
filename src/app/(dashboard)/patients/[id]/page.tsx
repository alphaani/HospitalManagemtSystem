"use client";

import React, { useState, useEffect, useCallback, use } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { StatusBadge } from "@/components/shared/status-badge";
import { PatientTimeline, TimelineEvent } from "@/components/patients/patient-timeline";
import { PatientFormModal, PatientFormData } from "@/components/patients/patient-form-modal";
import { calculateAge, formatDate } from "@/lib/utils";
import {
  Phone, Calendar, ArrowLeft, Edit3, ShieldAlert,
  HeartPulse, Activity, Stethoscope, Clock, FileText,
  DollarSign, FlaskConical, Pill, ShieldCheck, CheckCircle2,
  AlertCircle, Building2, MapPin, Receipt
} from "lucide-react";

interface Doctor {
  id: string;
  fullName: string;
  professionalRole: string;
  staffId: string;
}

interface Department {
  id: string;
  name: string;
}

interface Visit {
  id: string;
  visitDate: string;
  status: string;
  complaint: string | null;
  symptoms: string | null;
  diagnosis: string | null;
  treatment: string | null;
  notes: string | null;
  doctor: Doctor | null;
  department: Department | null;
}

interface PatientDetail {
  id: string;
  patientId: string;
  fullName: string;
  phone: string;
  dateOfBirth: string;
  gender: string;
  address: string | null;
  emergencyContact: string | null;
  registrationDate: string;
  medicalHistory: string | null;
  status: string;
  visits: Visit[];
  _count: { visits: number };
}

interface PageProps {
  params: Promise<{ id: string }>;
}

export default function PatientProfilePage({ params }: PageProps) {
  const { id } = use(params);

  const [patient, setPatient] = useState<PatientDetail | null>(null);
  const [timelineEvents, setTimelineEvents] = useState<TimelineEvent[]>([]);
  const [labResults, setLabResults] = useState<Array<{
    id: string;
    testName: string;
    testCode: string | null;
    sampleType: string | null;
    result: string;
    resultFlag: string;
    technicianNotes: string | null;
    completedAt: string;
    requestedBy: { fullName: string; professionalRole: string };
    technician?: { fullName: string } | null;
  }>>([]);
  const [prescriptionHistory, setPrescriptionHistory] = useState<Array<{
    id: string;
    status: string;
    notes: string | null;
    pharmacistNotes: string | null;
    createdAt: string;
    dispensedAt: string | null;
    prescribedBy: { fullName: string; professionalRole: string };
    dispensedBy?: { fullName: string } | null;
    items: Array<{
      id: string;
      drugName: string;
      dosage: string;
      route: string;
      frequency: string;
      duration: string;
      quantity: string | null;
      dispensedQuantity: string | null;
      dispensedDrugName: string | null;
      itemStatus: string | null;
    }>;
  }>>([]);
  const [billingData, setBillingData] = useState<{
    summary: {
      totalInvoiced: number;
      totalPaid: number;
      totalOutstanding: number;
      invoiceCount: number;
      paymentCount: number;
      hasOutstanding: boolean;
    };
    invoices: Array<{
      id: string;
      invoiceNumber: string;
      status: string;
      totalAmount: number;
      paidAmount: number;
      outstandingBalance: number;
      createdAt: string;
      items: Array<{ id: string; serviceName: string; quantity: number; unitPrice: number; totalPrice: number }>;
      department?: { name: string } | null;
    }>;
    payments: Array<{
      id: string;
      receiptNumber: string;
      amount: number;
      paymentMethod: string;
      transactionReference: string | null;
      paymentDate: string;
      invoice: { invoiceNumber: string; totalAmount: number };
      receivedBy: { fullName: string };
    }>;
  } | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<"history" | "visits" | "timeline" | "billing" | "labs" | "pharmacy">("history");
  const [showEditModal, setShowEditModal] = useState(false);
  const [feedback, setFeedback] = useState<{ type: "success" | "error"; message: string } | null>(null);

  const loadData = useCallback(async () => {
    setIsLoading(true);
    try {
      const [patientRes, timelineRes, labsRes, rxRes, billRes] = await Promise.all([
        fetch(`/api/v1/patients/${id}`),
        fetch(`/api/v1/patients/${id}/timeline`),
        fetch(`/api/v1/patients/${id}/lab-results`),
        fetch(`/api/v1/patients/${id}/prescriptions`),
        fetch(`/api/v1/patients/${id}/billing`),
      ]);

      const patientJson = await patientRes.json();
      const timelineJson = await timelineRes.json();
      const labsJson = await labsRes.json();
      const rxJson = await rxRes.json();
      const billJson = await billRes.json();

      if (patientJson.success && patientJson.data) {
        setPatient(patientJson.data);
      } else {
        setFeedback({ type: "error", message: patientJson.error?.message || "Patient not found" });
      }

      if (timelineJson.success && timelineJson.data) {
        setTimelineEvents(timelineJson.data);
      }

      if (labsJson.success && labsJson.data) {
        setLabResults(labsJson.data);
      }

      if (rxJson.success && rxJson.data) {
        setPrescriptionHistory(rxJson.data);
      }

      if (billJson.success && billJson.data) {
        setBillingData(billJson.data);
      }
    } catch {
      setFeedback({ type: "error", message: "Failed to load patient record" });
    } finally {
      setIsLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  function getInitials(name: string) {
    return name
      .split(" ")
      .map((n) => n[0])
      .slice(0, 2)
      .join("")
      .toUpperCase();
  }

  // Parse structured medical history parts
  function parseMedicalHistory(text: string | null) {
    if (!text) return { allergies: null, chronic: null, notes: null };
    const allMatch = text.match(/ALLERGIES:\s*(.*?)(?=\n\n|$)/s);
    const chrMatch = text.match(/CHRONIC:\s*(.*?)(?=\n\n|$)/s);
    const notMatch = text.match(/NOTES:\s*(.*?)(?=\n\n|$)/s);

    return {
      allergies: allMatch ? allMatch[1].trim() : null,
      chronic: chrMatch ? chrMatch[1].trim() : null,
      notes: notMatch ? notMatch[1].trim() : (!allMatch && !chrMatch ? text.trim() : null),
    };
  }

  // Build edit data object for modal
  function getEditFormData(): PatientFormData | null {
    if (!patient) return null;
    let ecName = "";
    let ecPhone = "";
    let ecRelation = "Family";
    if (patient.emergencyContact) {
      const ecMatch = patient.emergencyContact.match(/^(.*?)\s*\((.*?)\):\s*(.*)$/);
      if (ecMatch) {
        ecName = ecMatch[1];
        ecRelation = ecMatch[2];
        ecPhone = ecMatch[3];
      } else {
        ecName = patient.emergencyContact;
      }
    }

    const { allergies, chronic, notes } = parseMedicalHistory(patient.medicalHistory);

    return {
      id: patient.id,
      patientId: patient.patientId,
      fullName: patient.fullName,
      phone: patient.phone,
      dateOfBirth: new Date(patient.dateOfBirth).toISOString().split("T")[0],
      gender: patient.gender as "MALE" | "FEMALE" | "OTHER",
      address: patient.address || "",
      emergencyContactName: ecName,
      emergencyContactPhone: ecPhone,
      emergencyContactRelation: ecRelation,
      allergies: allergies || "",
      chronicConditions: chronic || "",
      medicalNotes: notes || "",
      status: patient.status as "ACTIVE" | "INACTIVE" | "ARCHIVED",
    };
  }

  if (isLoading) {
    return (
      <div className="space-y-6 max-w-[1300px] animate-pulse">
        <div className="h-6 w-32 bg-slate-200 rounded" />
        <div className="h-44 bg-slate-100 rounded-2xl border" />
        <div className="h-80 bg-slate-100 rounded-2xl border" />
      </div>
    );
  }

  if (!patient) {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-center">
        <AlertCircle className="h-12 w-12 text-rose-500 mb-3" />
        <h2 className="text-xl font-bold text-slate-800">Patient Record Not Found</h2>
        <p className="text-sm text-slate-500 mt-1 max-w-sm">
          The requested patient could not be located in this hospital database.
        </p>
        <Link href="/patients" className="mt-5">
          <Button variant="outline" className="gap-1.5">
            <ArrowLeft className="h-4 w-4" /> Return to Patient Registry
          </Button>
        </Link>
      </div>
    );
  }

  const { allergies, chronic, notes } = parseMedicalHistory(patient.medicalHistory);

  return (
    <div className="space-y-6 max-w-[1300px]">
      {/* Back Navigation */}
      <div className="flex items-center justify-between">
        <Link
          href="/patients"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-teal-700 transition-colors"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Patient Registry
        </Link>

        <div className="flex gap-2">
          <Button
            size="sm"
            variant="outline"
            className="gap-1.5 text-xs"
            onClick={() => setShowEditModal(true)}
          >
            <Edit3 className="h-3.5 w-3.5" />
            Edit Demographics & Medical Info
          </Button>
        </div>
      </div>

      {/* Feedback Banner */}
      {feedback && (
        <div
          className={`flex items-center gap-2 p-3.5 rounded-xl border text-sm ${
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

      {/* Patient Header Card */}
      <Card className="border border-slate-200 shadow-sm bg-gradient-to-r from-white via-white to-teal-50/20">
        <CardContent className="pt-6 pb-6">
          <div className="flex flex-col md:flex-row md:items-start justify-between gap-6">
            {/* Left: Avatar & Identity */}
            <div className="flex items-start gap-4">
              <Avatar className="h-20 w-20 border-2 border-slate-200 shadow-sm shrink-0">
                <AvatarFallback className="bg-gradient-to-br from-teal-500 to-indigo-600 text-white text-2xl font-bold">
                  {getInitials(patient.fullName)}
                </AvatarFallback>
              </Avatar>

              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2.5">
                  <h1 className="text-2xl font-bold text-slate-900">{patient.fullName}</h1>
                  <code className="text-xs font-mono font-bold bg-teal-50 text-teal-800 px-2 py-0.5 rounded border border-teal-200">
                    {patient.patientId}
                  </code>
                  <StatusBadge status={patient.status} />
                </div>

                <div className="flex flex-wrap items-center gap-4 text-xs text-slate-600 pt-1">
                  <span className="flex items-center gap-1 font-semibold text-slate-700">
                    <Calendar className="h-3.5 w-3.5 text-teal-600" />
                    {calculateAge(patient.dateOfBirth)} years old ({formatDate(patient.dateOfBirth)})
                  </span>
                  <span className="capitalize font-medium text-slate-700">
                    Gender: <strong>{patient.gender.toLowerCase()}</strong>
                  </span>
                  <span className="flex items-center gap-1 font-mono">
                    <Phone className="h-3.5 w-3.5 text-slate-400" />
                    {patient.phone}
                  </span>
                </div>

                {patient.address && (
                  <p className="text-xs text-slate-500 flex items-center gap-1 pt-0.5">
                    <MapPin className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                    {patient.address}
                  </p>
                )}
              </div>
            </div>

            {/* Right: Quick Stats Badge Strip */}
            <div className="flex md:flex-col gap-2.5 shrink-0">
              <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-right">
                <p className="text-[11px] text-slate-400">Total Encounters</p>
                <p className="text-lg font-bold text-teal-800">{patient.visits?.length || 0} visits</p>
              </div>
              <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-right">
                <p className="text-[11px] text-slate-400">Registration Date</p>
                <p className="text-xs font-semibold text-slate-700">{formatDate(patient.registrationDate)}</p>
              </div>
            </div>
          </div>

          {/* Emergency Contact Strip */}
          {patient.emergencyContact && (
            <div className="mt-5 pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs bg-amber-50/50 p-3 rounded-lg border border-amber-100">
              <div className="flex items-center gap-2 text-amber-900">
                <HeartPulse className="h-4 w-4 text-amber-600 shrink-0" />
                <span className="font-semibold">Emergency Contact:</span>
                <span className="text-amber-800">{patient.emergencyContact}</span>
              </div>
              <Badge variant="outline" className="text-[10px] bg-white border-amber-200 text-amber-800">
                Next of Kin
              </Badge>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Allergies Highlight Card if present */}
      {allergies && (
        <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 flex items-start gap-3">
          <ShieldAlert className="h-5 w-5 text-rose-600 shrink-0 mt-0.5" />
          <div className="text-xs">
            <h3 className="font-bold text-rose-900 uppercase tracking-wide">Critical Medical Alert: Known Allergies</h3>
            <p className="text-rose-800 font-medium mt-0.5 leading-relaxed">{allergies}</p>
          </div>
        </div>
      )}

      {/* Navigation Tabs */}
      <div className="flex border-b border-slate-200 overflow-x-auto">
        {[
          { id: "history", label: "Medical History", icon: HeartPulse },
          { id: "visits", label: `Visits & Encounters (${patient.visits?.length || 0})`, icon: Activity },
          { id: "timeline", label: "Care Timeline", icon: Clock },
          { id: "billing", label: "Billing & Balance", icon: DollarSign, isPlaceholder: true },
          { id: "labs", label: "Laboratory History", icon: FlaskConical, isPlaceholder: true },
          { id: "pharmacy", label: "Prescriptions", icon: Pill, isPlaceholder: true },
        ].map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id as typeof activeTab)}
            className={`flex items-center gap-2 px-4 py-2.5 text-xs font-semibold border-b-2 transition-all whitespace-nowrap ${
              activeTab === tab.id
                ? "border-teal-600 text-teal-700 bg-teal-50/40"
                : "border-transparent text-slate-500 hover:text-slate-700 hover:border-slate-300"
            }`}
          >
            <tab.icon className="h-3.5 w-3.5" />
            {tab.label}
          </button>
        ))}
      </div>

      {/* Tab 1: Medical History */}
      {activeTab === "history" && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {/* Chronic Illnesses */}
          <Card className="border border-slate-200">
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-bold flex items-center gap-2 text-slate-800">
                <HeartPulse className="h-4 w-4 text-teal-600" />
                Chronic Illnesses & Pre-Existing Conditions
              </CardTitle>
            </CardHeader>
            <CardContent>
              {chronic ? (
                <div className="p-3 rounded-lg bg-slate-50 border border-slate-100 text-xs text-slate-700 leading-relaxed font-medium">
                  {chronic}
                </div>
              ) : (
                <p className="text-xs text-slate-400 italic py-2">No chronic medical conditions recorded.</p>
              )}
            </CardContent>
          </Card>

          {/* Allergies & Reactions */}
          <Card className="border border-slate-200">
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-bold flex items-center gap-2 text-slate-800">
                <ShieldAlert className="h-4 w-4 text-rose-600" />
                Allergies & Adverse Drug Reactions
              </CardTitle>
            </CardHeader>
            <CardContent>
              {allergies ? (
                <div className="p-3 rounded-lg bg-rose-50/60 border border-rose-200 text-xs text-rose-900 font-semibold leading-relaxed">
                  {allergies}
                </div>
              ) : (
                <p className="text-xs text-slate-400 italic py-2">No known drug or environmental allergies.</p>
              )}
            </CardContent>
          </Card>

          {/* Past Surgeries & Clinical Notes */}
          <Card className="border border-slate-200 md:col-span-2">
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-bold flex items-center gap-2 text-slate-800">
                <FileText className="h-4 w-4 text-indigo-600" />
                Surgical History, Implants & Clinical Background Notes
              </CardTitle>
            </CardHeader>
            <CardContent>
              {notes ? (
                <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-100 text-xs text-slate-700 whitespace-pre-wrap leading-relaxed">
                  {notes}
                </div>
              ) : (
                <p className="text-xs text-slate-400 italic py-2">No additional surgical history or clinical notes recorded.</p>
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {/* Tab 2: Visits & Encounters */}
      {activeTab === "visits" && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-800">Clinical Encounters & Doctor Consultations</h2>
            <Link href={`/visits?patientId=${patient.id}`}>
              <Button size="sm" variant="outline" className="text-xs gap-1">
                <Activity className="h-3.5 w-3.5" />
                View in Clinical Encounters Module
              </Button>
            </Link>
          </div>

          {patient.visits.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 text-center border border-dashed rounded-2xl bg-slate-50/50">
              <Stethoscope className="h-10 w-10 text-slate-200 mb-2" />
              <p className="text-sm font-semibold text-slate-700">No Clinical Encounters Yet</p>
              <p className="text-xs text-slate-400 max-w-sm mt-0.5">
                When this patient is seen at Triage, OPD, or Specialty clinics, visits will be listed here.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {patient.visits.map((visit) => (
                <Card key={visit.id} className="border border-slate-200 hover:shadow-sm transition-shadow">
                  <CardContent className="pt-4 pb-4">
                    <div className="flex flex-wrap items-start justify-between gap-2 mb-3">
                      <div className="flex items-center gap-2.5">
                        <div className="h-8 w-8 rounded-lg bg-teal-50 flex items-center justify-center text-teal-700 shrink-0">
                          <Building2 className="h-4 w-4" />
                        </div>
                        <div>
                          <h4 className="font-semibold text-sm text-slate-800">
                            {visit.department?.name || "General Clinical Encounter"}
                          </h4>
                          <p className="text-xs text-slate-400 flex items-center gap-1">
                            <Calendar className="h-3 w-3" />
                            {formatDate(visit.visitDate)}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        {visit.doctor && (
                          <span className="text-xs font-medium text-slate-600 flex items-center gap-1 bg-slate-50 px-2 py-1 rounded border border-slate-100">
                            <Stethoscope className="h-3 w-3 text-teal-600" />
                            Dr. {visit.doctor.fullName} ({visit.doctor.professionalRole})
                          </span>
                        )}
                        <StatusBadge status={visit.status} />
                      </div>
                    </div>

                    {/* Clinical Details Grid */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs bg-slate-50/50 p-3 rounded-lg border border-slate-100">
                      {visit.complaint && (
                        <div>
                          <span className="font-semibold text-slate-700">Chief Complaint: </span>
                          <span className="text-slate-600">{visit.complaint}</span>
                        </div>
                      )}
                      {visit.symptoms && (
                        <div>
                          <span className="font-semibold text-slate-700">Presenting Symptoms: </span>
                          <span className="text-slate-600">{visit.symptoms}</span>
                        </div>
                      )}
                      {visit.diagnosis && (
                        <div className="md:col-span-2 pt-1 border-t border-slate-100">
                          <span className="font-semibold text-teal-800">Diagnosis: </span>
                          <span className="text-slate-800 font-medium">{visit.diagnosis}</span>
                        </div>
                      )}
                      {visit.treatment && (
                        <div className="md:col-span-2">
                          <span className="font-semibold text-indigo-800">Treatment / Prescription: </span>
                          <span className="text-slate-700">{visit.treatment}</span>
                        </div>
                      )}
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Tab 3: Care Timeline */}
      {activeTab === "timeline" && (
        <Card className="border border-slate-200">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-bold flex items-center gap-2 text-slate-800">
              <Clock className="h-4 w-4 text-teal-600" />
              Chronological Patient Care Timeline
            </CardTitle>
            <CardDescription className="text-xs">
              Complete chronological record of registration, triage encounters, consultations, and medical milestones.
            </CardDescription>
          </CardHeader>
          <CardContent className="pt-2">
            <PatientTimeline events={timelineEvents} />
          </CardContent>
        </Card>
      )}

      {/* Tab 4: Financial & Billing Summary */}
      {activeTab === "billing" && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <Card
              className={`border ${
                billingData?.summary.hasOutstanding
                  ? "border-rose-200 bg-rose-50/40"
                  : "border-emerald-100 bg-emerald-50/40"
              }`}
            >
              <CardContent className="pt-5 pb-4">
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-600">
                  Outstanding Patient Balance
                </p>
                <p
                  className={`text-2xl font-bold font-mono mt-1 ${
                    billingData?.summary.hasOutstanding ? "text-rose-700" : "text-emerald-950"
                  }`}
                >
                  ${(billingData?.summary.totalOutstanding || 0).toFixed(2)}
                </p>
                <div
                  className={`flex items-center gap-1 text-[11px] mt-2 font-medium ${
                    billingData?.summary.hasOutstanding ? "text-rose-700 font-bold" : "text-emerald-700"
                  }`}
                >
                  {billingData?.summary.hasOutstanding ? (
                    <>
                      <AlertCircle className="h-3.5 w-3.5 text-rose-600" /> Pending invoice balance due
                    </>
                  ) : (
                    <>
                      <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" /> Account fully settled in good standing
                    </>
                  )}
                </div>
              </CardContent>
            </Card>

            <Card className="border border-slate-200">
              <CardContent className="pt-5 pb-4">
                <p className="text-xs text-slate-500 font-medium uppercase">Total Billed</p>
                <p className="text-2xl font-bold font-mono text-slate-800 mt-1">
                  ${(billingData?.summary.totalInvoiced || 0).toFixed(2)}
                </p>
                <p className="text-[11px] text-slate-400 mt-2">
                  {billingData?.summary.invoiceCount || 0} total invoices issued
                </p>
              </CardContent>
            </Card>

            <Card className="border border-slate-200">
              <CardContent className="pt-5 pb-4">
                <p className="text-xs text-slate-500 font-medium uppercase">Total Paid Revenue</p>
                <p className="text-2xl font-bold font-mono text-emerald-700 mt-1">
                  ${(billingData?.summary.totalPaid || 0).toFixed(2)}
                </p>
                <p className="text-[11px] text-slate-400 mt-2">
                  {billingData?.summary.paymentCount || 0} payment receipts confirmed
                </p>
              </CardContent>
            </Card>
          </div>

          <div className="flex items-center justify-between pt-2">
            <h3 className="text-sm font-bold text-slate-800 flex items-center gap-1.5">
              <Receipt className="h-4 w-4 text-teal-600" />
              Patient Invoices & Service Bills ({billingData?.invoices.length || 0})
            </h3>
            <Link href="/billing">
              <Button size="sm" variant="outline" className="text-xs gap-1">
                <Receipt className="h-3.5 w-3.5" />
                Go to Billing Desk
              </Button>
            </Link>
          </div>

          {billingData?.invoices.length === 0 ? (
            <div className="p-4 rounded-xl bg-slate-50 border border-dashed border-slate-300 text-center py-10">
              <Receipt className="h-8 w-8 text-slate-300 mx-auto mb-2" />
              <h4 className="text-sm font-semibold text-slate-700">No Invoices Issued</h4>
              <p className="text-xs text-slate-400 max-w-md mx-auto mt-1">
                Clinical services, pathology tests, or medications billed for this patient will appear here.
              </p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {billingData?.invoices.map((inv) => (
                <Card key={inv.id} className="border border-slate-200">
                  <CardContent className="p-3.5 space-y-2">
                    <div className="flex items-center justify-between text-xs border-b border-slate-100 pb-2">
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-bold text-slate-900">{inv.invoiceNumber}</span>
                        <Badge
                          className={
                            inv.status === "PAID"
                              ? "bg-emerald-100 text-emerald-800 border-emerald-200"
                              : inv.status === "PARTIALLY_PAID"
                              ? "bg-blue-100 text-blue-800 border-blue-200"
                              : inv.status === "CANCELLED"
                              ? "bg-slate-100 text-slate-500 border-slate-200"
                              : "bg-amber-100 text-amber-800 border-amber-200"
                          }
                        >
                          {inv.status.replace("_", " ")}
                        </Badge>
                      </div>
                      <span className="text-[11px] text-slate-400 font-mono">{formatDate(inv.createdAt)}</span>
                    </div>

                    <div className="space-y-1 text-xs">
                      {inv.items.map((it) => (
                        <div key={it.id} className="flex items-center justify-between text-slate-700">
                          <span>
                            {it.serviceName} <span className="text-slate-400">({it.quantity}x)</span>
                          </span>
                          <span className="font-mono font-semibold">${it.totalPrice.toFixed(2)}</span>
                        </div>
                      ))}
                    </div>

                    <div className="flex items-center justify-between pt-1 border-t border-slate-100 text-xs font-mono">
                      <span>Total: <strong>${inv.totalAmount.toFixed(2)}</strong></span>
                      <span className="text-emerald-700">Paid: ${inv.paidAmount.toFixed(2)}</span>
                      {inv.outstandingBalance > 0 ? (
                        <span className="text-rose-600 font-bold">Balance: ${inv.outstandingBalance.toFixed(2)}</span>
                      ) : (
                        <span className="text-emerald-700 font-bold">Settled</span>
                      )}
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Tab 5: Laboratory Diagnostic Results */}
      {activeTab === "labs" && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-800 flex items-center gap-1.5">
              <FlaskConical className="h-4 w-4 text-teal-600" />
              Verified Pathology & Diagnostic Laboratory Reports ({labResults.length})
            </h2>
            <Link href="/laboratory">
              <Button size="sm" variant="outline" className="text-xs gap-1">
                <FlaskConical className="h-3.5 w-3.5" />
                Laboratory Department
              </Button>
            </Link>
          </div>

          {labResults.length === 0 ? (
            <div className="p-4 rounded-xl bg-slate-50 border border-dashed border-slate-300 text-center py-12">
              <FlaskConical className="h-9 w-9 text-slate-300 mx-auto mb-2" />
              <h3 className="text-sm font-semibold text-slate-700">No Verified Laboratory Results</h3>
              <p className="text-xs text-slate-400 max-w-md mx-auto mt-1">
                Completed laboratory pathology reports and verified digital diagnostic findings will appear here.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {labResults.map((lr) => (
                <Card key={lr.id} className="border border-emerald-200 bg-white">
                  <CardContent className="p-4 space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2">
                      <div className="flex items-center gap-2">
                        <strong className="text-sm font-bold text-slate-900">{lr.testName}</strong>
                        {lr.testCode && (
                          <code className="text-xs font-mono bg-slate-100 px-1.5 py-0.5 rounded border text-slate-700">
                            {lr.testCode}
                          </code>
                        )}
                        {lr.sampleType && (
                          <Badge variant="outline" className="text-[11px] bg-purple-50 text-purple-700 border-purple-200">
                            {lr.sampleType}
                          </Badge>
                        )}
                      </div>
                      <Badge
                        className={
                          lr.resultFlag === "CRITICAL"
                            ? "bg-rose-600 text-white font-bold animate-pulse"
                            : lr.resultFlag === "ABNORMAL"
                            ? "bg-amber-500 text-white font-bold"
                            : "bg-emerald-600 text-white font-bold"
                        }
                      >
                        {lr.resultFlag === "CRITICAL"
                          ? "CRITICAL PANIC VALUE"
                          : lr.resultFlag === "ABNORMAL"
                          ? "ABNORMAL FINDING"
                          : "NORMAL RANGE"}
                      </Badge>
                    </div>

                    <pre className="text-xs font-mono whitespace-pre-wrap text-slate-800 bg-slate-50/80 p-3 rounded-lg border border-slate-200 leading-relaxed max-h-48 overflow-y-auto">
                      {lr.result}
                    </pre>

                    {lr.technicianNotes && (
                      <p className="text-[11px] text-slate-600 bg-amber-50/50 p-2 rounded border border-amber-100">
                        <strong>Technician Note: </strong>{lr.technicianNotes}
                      </p>
                    )}

                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 pt-1 border-t border-slate-100 font-mono">
                      <span>Ordered by Dr. {lr.requestedBy.fullName}</span>
                      <span>Verified by: {lr.technician?.fullName || "Laboratory Analyst"} • {formatDate(lr.completedAt)}</span>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Tab 6: Prescription & Medication History */}
      {activeTab === "pharmacy" && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-800 flex items-center gap-1.5">
              <Pill className="h-4 w-4 text-indigo-600" />
              Medications & Pharmacy Dispensing History ({prescriptionHistory.length})
            </h2>
            <Link href="/pharmacy">
              <Button size="sm" variant="outline" className="text-xs gap-1">
                <Pill className="h-3.5 w-3.5" />
                Pharmacy Module
              </Button>
            </Link>
          </div>

          {prescriptionHistory.length === 0 ? (
            <div className="p-4 rounded-xl bg-slate-50 border border-dashed border-slate-300 text-center py-12">
              <Pill className="h-9 w-9 text-slate-300 mx-auto mb-2" />
              <h3 className="text-sm font-semibold text-slate-700">No Prescription History</h3>
              <p className="text-xs text-slate-400 max-w-md mx-auto mt-1">
                Electronic prescriptions issued during clinical consultations and their pharmacy dispensing records will appear here.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {prescriptionHistory.map((rx) => {
                const statusColors: Record<string, string> = {
                  PENDING: "bg-amber-100 text-amber-800 border-amber-200",
                  PROCESSING: "bg-indigo-100 text-indigo-800 border-indigo-200",
                  PARTIALLY_DISPENSED: "bg-orange-100 text-orange-800 border-orange-200",
                  DISPENSED: "bg-emerald-100 text-emerald-800 border-emerald-200",
                  CANCELLED: "bg-slate-100 text-slate-500 border-slate-200",
                };
                const statusStyle = statusColors[rx.status] || statusColors.PENDING;

                return (
                  <Card key={rx.id} className="border border-slate-200">
                    <CardContent className="p-4 space-y-2.5">
                      <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-2">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-mono text-slate-500">
                            #{rx.id.slice(-6).toUpperCase()}
                          </span>
                          <span className={`text-[11px] font-bold px-2 py-0.5 rounded-full border ${statusStyle}`}>
                            {rx.status.replace("_", " ")}
                          </span>
                        </div>
                        <span className="text-[11px] text-slate-400">{formatDate(rx.createdAt)}</span>
                      </div>

                      <div className="space-y-1">
                        {rx.items.map((med, idx) => (
                          <div key={med.id} className="flex items-start gap-1.5 text-xs">
                            <span className="text-slate-400 font-mono mt-0.5 w-4 shrink-0">{idx + 1}.</span>
                            <div className="flex-1">
                              <span className="font-semibold text-slate-900">{med.drugName}</span>
                              <span className="text-slate-600 ml-1.5">
                                {med.dosage} — {med.frequency} × {med.duration}
                              </span>
                              {med.quantity && (
                                <span className="text-slate-500 ml-1">({med.quantity})</span>
                              )}
                              {med.dispensedQuantity && (
                                <span className="text-emerald-700 ml-1.5 text-[11px] font-medium">
                                  ✓ Dispensed: {med.dispensedQuantity}
                                  {med.dispensedDrugName && med.dispensedDrugName !== med.drugName
                                    ? ` (${med.dispensedDrugName})`
                                    : ""}
                                </span>
                              )}
                              {med.itemStatus === "OUT_OF_STOCK" && (
                                <span className="text-rose-600 ml-1.5 text-[11px] font-semibold">✗ Out of Stock</span>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400 font-mono border-t border-slate-100 pt-2">
                        <span>Prescribed by: Dr. {rx.prescribedBy.fullName}</span>
                        {rx.dispensedBy && (
                          <span>Dispensed by: {rx.dispensedBy.fullName} • {formatDate(rx.dispensedAt || "")}</span>
                        )}
                      </div>

                      {rx.pharmacistNotes && (
                        <p className="text-[11px] text-indigo-700 bg-indigo-50 p-2 rounded border border-indigo-100">
                          <strong>Pharmacist: </strong>{rx.pharmacistNotes}
                        </p>
                      )}
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Patient Edit Modal */}
      {showEditModal && (
        <PatientFormModal
          open={showEditModal}
          onOpenChange={setShowEditModal}
          initialData={getEditFormData()}
          onSuccess={() => {
            setFeedback({ type: "success", message: "Patient information updated successfully!" });
            loadData();
          }}
        />
      )}
    </div>
  );
}
