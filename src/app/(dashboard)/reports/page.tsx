"use client";

import React, { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { DocumentViewerModal } from "@/components/documents/document-viewer-modal";
import {
  FileText, Receipt, DollarSign, Stethoscope, FlaskConical,
  TrendingDown, Building2, Eye, User, Calendar, Pill,
  Filter, Search
} from "lucide-react";

export default function ReportsAndDocumentsPage() {
  const [activeTab, setActiveTab] = useState<"PATIENT" | "FINANCIAL" | "HOSPITAL">("PATIENT");
  const [selectedDocType, setSelectedDocType] = useState<string | null>(null);
  const [selectedDocId, setSelectedDocId] = useState<string | undefined>(undefined);
  const [queryParams, setQueryParams] = useState<Record<string, string>>({});
  const [isViewerOpen, setIsViewerOpen] = useState(false);

  // Filters state
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [paymentMethodFilter, setPaymentMethodFilter] = useState("ALL");

  // Search selectors for entity documents
  const [patientSearch, setPatientSearch] = useState("");
  const [patientResults, setPatientResults] = useState<Array<{ id: string; fullName: string; patientId: string }>>([]);
  const [selectedPatient, setSelectedPatient] = useState<{ id: string; fullName: string; patientId: string } | null>(null);

  // Invoices & Payments selectors
  const [recentInvoices, setRecentInvoices] = useState<Array<{ id: string; invoiceNumber: string; patient: { fullName: string } }>>([]);
  const [selectedInvoiceId, setSelectedInvoiceId] = useState("");

  const [recentPayments, setRecentPayments] = useState<Array<{ id: string; receiptNumber: string; patient: { fullName: string } }>>([]);
  const [selectedPaymentId, setSelectedPaymentId] = useState("");

  const [recentLabs, setRecentLabs] = useState<Array<{ id: string; testName: string; patient: { fullName: string } }>>([]);
  const [selectedLabId, setSelectedLabId] = useState("");

  // Load initial options
  useEffect(() => {
    async function loadOptions() {
      try {
        const [invRes, payRes, labRes] = await Promise.all([
          fetch("/api/v1/billing/invoices?limit=10"),
          fetch("/api/v1/billing/payments?limit=10"),
          fetch("/api/v1/laboratory/requests?limit=10"),
        ]);
        const invJson = await invRes.json();
        const payJson = await payRes.json();
        const labJson = await labRes.json();

        if (invJson.success && invJson.data.length > 0) {
          setRecentInvoices(invJson.data);
          setSelectedInvoiceId(invJson.data[0].id);
        }
        if (payJson.success && payJson.data.length > 0) {
          setRecentPayments(payJson.data);
          setSelectedPaymentId(payJson.data[0].id);
        }
        if (labJson.success && labJson.data.length > 0) {
          setRecentLabs(labJson.data);
          setSelectedLabId(labJson.data[0].id);
        }
      } catch {
        // Ignored
      }
    }
    loadOptions();
  }, []);

  // Search patients
  useEffect(() => {
    if (!patientSearch || selectedPatient?.fullName === patientSearch) return;
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(`/api/v1/patients?search=${encodeURIComponent(patientSearch)}&limit=5`);
        const json = await res.json();
        if (json.success && json.data.length > 0) {
          setPatientResults(json.data);
        }
      } catch {
        // Ignored
      }
    }, 300);
    return () => clearTimeout(timer);
  }, [patientSearch, selectedPatient]);

  function openDocument(type: string, id?: string, params?: Record<string, string>) {
    setSelectedDocType(type);
    setSelectedDocId(id);
    const combinedParams: Record<string, string> = {
      ...(params || {}),
      ...(dateFrom ? { from: dateFrom } : {}),
      ...(dateTo ? { to: dateTo } : {}),
      ...(paymentMethodFilter !== "ALL" ? { paymentMethod: paymentMethodFilter } : {}),
    };
    setQueryParams(combinedParams);
    setIsViewerOpen(true);
  }

  return (
    <div className="space-y-6 max-w-[1400px]">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl font-bold text-slate-900">Hospital Reports & Analytics Center</h1>
            <Badge className="bg-slate-900 text-white font-bold text-xs">
              PDF Generation & Printing
            </Badge>
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            Official patient records, financial revenue audits, debt aging ledgers, and executive operational returns
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Badge variant="outline" className="text-xs py-1 px-2.5 font-mono">
            Tenant Isolated • Multi-Format Export
          </Badge>
        </div>
      </div>

      {/* ── Global Date & Filter Bar ── */}
      <Card className="p-4 border-slate-200 bg-slate-50/50">
        <div className="flex flex-wrap items-end gap-3 text-xs">
          <div className="flex items-center gap-1.5 font-bold text-slate-700 uppercase tracking-wide">
            <Filter className="h-4 w-4 text-teal-600" />
            <span>Report Parameters:</span>
          </div>

          <div>
            <Label className="text-[11px] text-slate-500 font-medium">Date Range (From):</Label>
            <Input
              type="date"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              className="h-8 text-xs bg-white mt-1 w-36"
            />
          </div>

          <div>
            <Label className="text-[11px] text-slate-500 font-medium">Date Range (To):</Label>
            <Input
              type="date"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
              className="h-8 text-xs bg-white mt-1 w-36"
            />
          </div>

          <div>
            <Label className="text-[11px] text-slate-500 font-medium">Payment Method:</Label>
            <select
              value={paymentMethodFilter}
              onChange={(e) => setPaymentMethodFilter(e.target.value)}
              className="h-8 text-xs bg-white border border-slate-200 rounded-md px-2 mt-1 outline-none"
            >
              <option value="ALL">All Methods</option>
              <option value="CASH">Cash</option>
              <option value="CARD">Card / POS</option>
              <option value="BANK">Bank Transfer</option>
              <option value="MOBILE_MONEY">Mobile Money</option>
            </select>
          </div>

          {(dateFrom || dateTo || paymentMethodFilter !== "ALL") && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setDateFrom("");
                setDateTo("");
                setPaymentMethodFilter("ALL");
              }}
              className="h-8 text-xs text-rose-600 hover:text-rose-700 self-end"
            >
              Reset Filters
            </Button>
          )}
        </div>
      </Card>

      {/* ── Report Suite Navigation Tabs ── */}
      <div className="flex items-center gap-2 border-b border-slate-200 pb-2">
        <button
          type="button"
          onClick={() => setActiveTab("PATIENT")}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-colors ${
            activeTab === "PATIENT"
              ? "bg-slate-900 text-white"
              : "bg-slate-100 text-slate-600 hover:bg-slate-200"
          }`}
        >
          <User className="h-4 w-4" />
          <span>Patient Reports</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("FINANCIAL")}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-colors ${
            activeTab === "FINANCIAL"
              ? "bg-slate-900 text-white"
              : "bg-slate-100 text-slate-600 hover:bg-slate-200"
          }`}
        >
          <DollarSign className="h-4 w-4" />
          <span>Financial & Revenue Reports</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("HOSPITAL")}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-colors ${
            activeTab === "HOSPITAL"
              ? "bg-slate-900 text-white"
              : "bg-slate-100 text-slate-600 hover:bg-slate-200"
          }`}
        >
          <Building2 className="h-4 w-4" />
          <span>Hospital Operations Reports</span>
        </button>
      </div>

      {/* ══════════════════════════════════════════════════════════════════════ */}
      {/* 1. PATIENT REPORTS SUITE                                              */}
      {/* ══════════════════════════════════════════════════════════════════════ */}
      {activeTab === "PATIENT" && (
        <div className="space-y-6">
          {/* Patient Quick Selector */}
          <Card className="border-teal-200 bg-teal-50/30 p-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <span className="text-xs font-bold text-teal-900 block">Select Patient Record for History & Statements:</span>
                <p className="text-[11px] text-slate-500">
                  Search by patient name, Unique ID (e.g. PT-000001), or phone number
                </p>
              </div>

              <div className="relative w-full sm:w-80">
                <Input
                  type="text"
                  placeholder="Search patient (name, PT-ID)..."
                  value={patientSearch}
                  onChange={(e) => {
                    setPatientSearch(e.target.value);
                    if (!e.target.value) setSelectedPatient(null);
                  }}
                  className="text-xs bg-white border-teal-300 pr-8"
                />
                <Search className="absolute right-2.5 top-2.5 h-4 w-4 text-teal-600 pointer-events-none" />

                {patientResults.length > 0 && !selectedPatient && (
                  <div className="absolute z-20 top-full left-0 right-0 mt-1 bg-white border border-slate-200 rounded-xl shadow-lg divide-y divide-slate-100 max-h-48 overflow-y-auto">
                    {patientResults.map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => {
                          setSelectedPatient(p);
                          setPatientSearch(p.fullName);
                          setPatientResults([]);
                        }}
                        className="w-full text-left p-2.5 text-xs hover:bg-teal-50 flex items-center justify-between"
                      >
                        <span className="font-bold text-slate-900">{p.fullName}</span>
                        <span className="font-mono text-teal-700 text-[11px]">{p.patientId}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {selectedPatient && (
              <div className="mt-3 pt-3 border-t border-teal-200/60 flex items-center justify-between text-xs">
                <span className="text-teal-950 font-bold">
                  Active Patient: {selectedPatient.fullName} ({selectedPatient.patientId})
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedPatient(null);
                    setPatientSearch("");
                  }}
                  className="text-teal-700 hover:underline font-semibold text-[11px]"
                >
                  Clear Selection
                </button>
              </div>
            )}
          </Card>

          {/* Patient Reports Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            {/* 1. Patient Medical History */}
            <Card className="border-slate-200 hover:border-teal-500 transition-colors flex flex-col justify-between">
              <CardHeader className="pb-2">
                <div className="h-10 w-10 rounded-xl bg-teal-50 border border-teal-200 flex items-center justify-center text-teal-700 mb-2">
                  <Stethoscope className="h-5 w-5" />
                </div>
                <CardTitle className="text-sm font-bold text-slate-900">Medical History Record</CardTitle>
                <CardDescription className="text-xs">
                  Chronological consultations, diagnoses, physical exams, treatments, and prescriptions.
                </CardDescription>
              </CardHeader>
              <CardContent className="pt-2">
                <Button
                  size="sm"
                  disabled={!selectedPatient}
                  onClick={() => selectedPatient && openDocument("MEDICAL_HISTORY", selectedPatient.id)}
                  className="w-full bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold gap-1.5"
                >
                  <Eye className="h-3.5 w-3.5" /> View & Print History
                </Button>
              </CardContent>
            </Card>

            {/* 2. Patient Statement */}
            <Card className="border-slate-200 hover:border-teal-500 transition-colors flex flex-col justify-between">
              <CardHeader className="pb-2">
                <div className="h-10 w-10 rounded-xl bg-blue-50 border border-blue-200 flex items-center justify-center text-blue-700 mb-2">
                  <FileText className="h-5 w-5" />
                </div>
                <CardTitle className="text-sm font-bold text-slate-900">Patient Statement</CardTitle>
                <CardDescription className="text-xs">
                  Comprehensive ledger of visits, lab tests, diagnostic results, and outstanding balances.
                </CardDescription>
              </CardHeader>
              <CardContent className="pt-2">
                <Button
                  size="sm"
                  disabled={!selectedPatient}
                  onClick={() => selectedPatient && openDocument("PATIENT_STATEMENT", selectedPatient.id)}
                  className="w-full bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold gap-1.5"
                >
                  <Eye className="h-3.5 w-3.5" /> View Statement
                </Button>
              </CardContent>
            </Card>

            {/* 3. Diagnostic Laboratory Report */}
            <Card className="border-slate-200 hover:border-teal-500 transition-colors flex flex-col justify-between">
              <CardHeader className="pb-2">
                <div className="h-10 w-10 rounded-xl bg-indigo-50 border border-indigo-200 flex items-center justify-center text-indigo-700 mb-2">
                  <FlaskConical className="h-5 w-5" />
                </div>
                <CardTitle className="text-sm font-bold text-slate-900">Laboratory Pathology Report</CardTitle>
                <CardDescription className="text-xs">
                  Specimen collection data, quantitative findings, panic flag alerts, and analyst sign-off.
                </CardDescription>
              </CardHeader>
              <CardContent className="pt-2 space-y-2">
                {recentLabs.length > 0 && (
                  <select
                    value={selectedLabId}
                    onChange={(e) => setSelectedLabId(e.target.value)}
                    className="w-full text-xs bg-slate-50 border border-slate-200 rounded-md p-1.5 outline-none font-mono"
                  >
                    {recentLabs.map((l) => (
                      <option key={l.id} value={l.id}>
                        {l.testName} ({l.patient.fullName})
                      </option>
                    ))}
                  </select>
                )}
                <Button
                  size="sm"
                  disabled={!selectedLabId}
                  onClick={() => selectedLabId && openDocument("LABORATORY_REPORT", selectedLabId)}
                  className="w-full bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold gap-1.5"
                >
                  <Eye className="h-3.5 w-3.5" /> View Lab Report
                </Button>
              </CardContent>
            </Card>

            {/* 4. Payment Receipt Document */}
            <Card className="border-slate-200 hover:border-teal-500 transition-colors flex flex-col justify-between">
              <CardHeader className="pb-2">
                <div className="h-10 w-10 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-center text-emerald-700 mb-2">
                  <Receipt className="h-5 w-5" />
                </div>
                <CardTitle className="text-sm font-bold text-slate-900">Payment Receipt</CardTitle>
                <CardDescription className="text-xs">
                  Official cashier receipt with services breakdown, paid amounts, balance, and cashier name.
                </CardDescription>
              </CardHeader>
              <CardContent className="pt-2 space-y-2">
                {recentPayments.length > 0 && (
                  <select
                    value={selectedPaymentId}
                    onChange={(e) => setSelectedPaymentId(e.target.value)}
                    className="w-full text-xs bg-slate-50 border border-slate-200 rounded-md p-1.5 outline-none font-mono"
                  >
                    {recentPayments.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.receiptNumber} ({p.patient.fullName})
                      </option>
                    ))}
                  </select>
                )}
                <Button
                  size="sm"
                  disabled={!selectedPaymentId}
                  onClick={() => selectedPaymentId && openDocument("PAYMENT_RECEIPT", selectedPaymentId)}
                  className="w-full bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold gap-1.5"
                >
                  <Eye className="h-3.5 w-3.5" /> View Receipt
                </Button>
              </CardContent>
            </Card>
          </div>
        </div>
      )}

      {/* ══════════════════════════════════════════════════════════════════════ */}
      {/* 2. FINANCIAL REPORTS SUITE                                            */}
      {/* ══════════════════════════════════════════════════════════════════════ */}
      {activeTab === "FINANCIAL" && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {/* 1. Daily / Period Revenue Collections Report */}
          <Card className="border-slate-200 hover:border-emerald-500 transition-colors flex flex-col justify-between">
            <CardHeader className="pb-2">
              <div className="h-10 w-10 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-center text-emerald-700 mb-2">
                <DollarSign className="h-5 w-5" />
              </div>
              <CardTitle className="text-sm font-bold text-slate-900">Revenue & Collections Audit</CardTitle>
              <CardDescription className="text-xs">
                Aggregate gross revenue, itemized cashier ledger, payment method breakdowns, and collection totals.
              </CardDescription>
            </CardHeader>
            <CardContent className="pt-2">
              <Button
                size="sm"
                onClick={() => openDocument("PAYMENT_REPORT")}
                className="w-full bg-emerald-800 hover:bg-emerald-900 text-white text-xs font-bold gap-1.5"
              >
                <Eye className="h-3.5 w-3.5" /> Generate Revenue Report
              </Button>
            </CardContent>
          </Card>

          {/* 2. Outstanding Debt & Aging Report */}
          <Card className="border-slate-200 hover:border-rose-500 transition-colors flex flex-col justify-between">
            <CardHeader className="pb-2">
              <div className="h-10 w-10 rounded-xl bg-rose-50 border border-rose-200 flex items-center justify-center text-rose-700 mb-2">
                <TrendingDown className="h-5 w-5" />
              </div>
              <CardTitle className="text-sm font-bold text-slate-900">Accounts Receivable & Debt Report</CardTitle>
              <CardDescription className="text-xs">
                Unsettled patient balances, outstanding invoices list, aging arrears, and department origins.
              </CardDescription>
            </CardHeader>
            <CardContent className="pt-2">
              <Button
                size="sm"
                onClick={() => openDocument("DEBT_REPORT")}
                className="w-full bg-rose-800 hover:bg-rose-900 text-white text-xs font-bold gap-1.5"
              >
                <Eye className="h-3.5 w-3.5" /> Generate Debt Aging Report
              </Button>
            </CardContent>
          </Card>

          {/* 3. Medical Invoice Document */}
          <Card className="border-slate-200 hover:border-teal-500 transition-colors flex flex-col justify-between">
            <CardHeader className="pb-2">
              <div className="h-10 w-10 rounded-xl bg-teal-50 border border-teal-200 flex items-center justify-center text-teal-700 mb-2">
                <FileText className="h-5 w-5" />
              </div>
              <CardTitle className="text-sm font-bold text-slate-900">Itemized Medical Invoice</CardTitle>
              <CardDescription className="text-xs">
                Official billing statement with itemized clinical procedures, medication fees, tax, and discount totals.
              </CardDescription>
            </CardHeader>
            <CardContent className="pt-2 space-y-2">
              {recentInvoices.length > 0 && (
                <select
                  value={selectedInvoiceId}
                  onChange={(e) => setSelectedInvoiceId(e.target.value)}
                  className="w-full text-xs bg-slate-50 border border-slate-200 rounded-md p-1.5 outline-none font-mono"
                >
                  {recentInvoices.map((inv) => (
                    <option key={inv.id} value={inv.id}>
                      {inv.invoiceNumber} ({inv.patient.fullName})
                    </option>
                  ))}
                </select>
              )}
              <Button
                size="sm"
                disabled={!selectedInvoiceId}
                onClick={() => selectedInvoiceId && openDocument("INVOICE", selectedInvoiceId)}
                className="w-full bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold gap-1.5"
              >
                <Eye className="h-3.5 w-3.5" /> View Invoice
              </Button>
            </CardContent>
          </Card>
        </div>
      )}

      {/* ══════════════════════════════════════════════════════════════════════ */}
      {/* 3. HOSPITAL OPERATIONS SUITE                                          */}
      {/* ══════════════════════════════════════════════════════════════════════ */}
      {activeTab === "HOSPITAL" && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {/* 1. Executive Operations & Clinical Returns */}
          <Card className="border-slate-200 hover:border-slate-900 transition-colors flex flex-col justify-between">
            <CardHeader className="pb-2">
              <div className="h-10 w-10 rounded-xl bg-slate-100 border border-slate-300 flex items-center justify-center text-slate-800 mb-2">
                <Building2 className="h-5 w-5" />
              </div>
              <CardTitle className="text-sm font-bold text-slate-900">Hospital Operational Returns</CardTitle>
              <CardDescription className="text-xs">
                Comprehensive operational KPIs: Registered patients, encounters, diagnostic labs, pharmacy transactions, and staff.
              </CardDescription>
            </CardHeader>
            <CardContent className="pt-2">
              <Button
                size="sm"
                onClick={() => openDocument("HOSPITAL_REPORT")}
                className="w-full bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold gap-1.5"
              >
                <Eye className="h-3.5 w-3.5" /> Generate Executive Report
              </Button>
            </CardContent>
          </Card>

          {/* 2. Department Volume & Utilization */}
          <Card className="border-slate-200 hover:border-teal-500 transition-colors flex flex-col justify-between">
            <CardHeader className="pb-2">
              <div className="h-10 w-10 rounded-xl bg-teal-50 border border-teal-200 flex items-center justify-center text-teal-700 mb-2">
                <Calendar className="h-5 w-5" />
              </div>
              <CardTitle className="text-sm font-bold text-slate-900">Department Clinical Volumes</CardTitle>
              <CardDescription className="text-xs">
                Patient traffic, triage queues, consultation rates, and staff staffing allocations across all departments.
              </CardDescription>
            </CardHeader>
            <CardContent className="pt-2">
              <Button
                size="sm"
                onClick={() => openDocument("HOSPITAL_REPORT")}
                className="w-full bg-teal-800 hover:bg-teal-900 text-white text-xs font-bold gap-1.5"
              >
                <Eye className="h-3.5 w-3.5" /> View Department Returns
              </Button>
            </CardContent>
          </Card>

          {/* 3. Pharmacy & Clinical Orders Audit */}
          <Card className="border-slate-200 hover:border-indigo-500 transition-colors flex flex-col justify-between">
            <CardHeader className="pb-2">
              <div className="h-10 w-10 rounded-xl bg-indigo-50 border border-indigo-200 flex items-center justify-center text-indigo-700 mb-2">
                <Pill className="h-5 w-5" />
              </div>
              <CardTitle className="text-sm font-bold text-slate-900">Diagnostic & Pharmacy Audits</CardTitle>
              <CardDescription className="text-xs">
                Combined diagnostic tests processed, abnormal pathology panic flags, and completed prescriptions.
              </CardDescription>
            </CardHeader>
            <CardContent className="pt-2">
              <Button
                size="sm"
                onClick={() => openDocument("HOSPITAL_REPORT")}
                className="w-full bg-indigo-800 hover:bg-indigo-900 text-white text-xs font-bold gap-1.5"
              >
                <Eye className="h-3.5 w-3.5" /> View Clinical Returns
              </Button>
            </CardContent>
          </Card>
        </div>
      )}

      {/* ── Document Viewer Modal (View, Download PDF, Print) ── */}
      {selectedDocType && (
        <DocumentViewerModal
          open={isViewerOpen}
          onOpenChange={setIsViewerOpen}
          documentType={selectedDocType}
          documentId={selectedDocId}
          queryParams={queryParams}
        />
      )}
    </div>
  );
}
