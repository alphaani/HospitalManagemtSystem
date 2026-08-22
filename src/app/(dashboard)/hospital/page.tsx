"use client";

import React, { useState, useEffect } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { StatusBadge } from "@/components/shared/status-badge";
import { Badge } from "@/components/ui/badge";
import {
  Building2, Mail, Phone, Globe, Clock, Users, Stethoscope, UserCog,
  Edit3, Save, CheckCircle2, AlertCircle, Plus, X, Receipt,
  Image as ImageIcon,
} from "lucide-react";

interface BillingSettings {
  currency: string;
  taxRate: number;
  defaultConsultationFee: number;
  invoicePrefix: string;
  paymentTerms: string;
  insuranceAccepted: boolean;
  bankName?: string;
  bankAccountNumber?: string;
}

interface HospitalData {
  id: string;
  name: string;
  logo: string | null;
  address: string;
  phone: string;
  email: string;
  website: string | null;
  workingHours: string | null;
  services: string[];
  billingSettings: BillingSettings | null;
  status: string;
  _count: {
    departments: number;
    staff: number;
    patients: number;
    visits: number;
  };
}

const DEFAULT_SERVICES = [
  "24/7 Emergency & Trauma",
  "Outpatient Consultation (OPD)",
  "Inpatient Critical Care (ICU)",
  "Pathology & Laboratory",
  "Pharmacy & Therapeutics",
  "Radiology & Diagnostic Imaging",
  "Cardiology & Catheterization",
  "Pediatrics & Neonatal Care",
  "Maternity & Labor Ward",
  "Surgical Theatres",
  "Physiotherapy & Rehabilitation",
  "Dental Clinic",
];

const PRESET_LOGOS = [
  "https://images.unsplash.com/photo-1587351021759-3e566b6af7cc?w=128&auto=format&fit=crop&q=80",
  "https://images.unsplash.com/photo-1519494026892-80bbd2d6fd0d?w=128&auto=format&fit=crop&q=80",
  "https://images.unsplash.com/photo-1516549655169-df83a0774514?w=128&auto=format&fit=crop&q=80",
];

export default function HospitalPage() {
  const [hospital, setHospital] = useState<HospitalData | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [activeTab, setActiveTab] = useState<"overview" | "edit" | "services" | "billing">("overview");
  const [feedback, setFeedback] = useState<{ type: "success" | "error"; message: string } | null>(null);

  // Form State
  const [name, setName] = useState("");
  const [logo, setLogo] = useState("");
  const [address, setAddress] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [website, setWebsite] = useState("");
  const [workingHours, setWorkingHours] = useState("");
  const [services, setServices] = useState<string[]>([]);
  const [newServiceInput, setNewServiceInput] = useState("");

  // Billing Form State
  const [currency, setCurrency] = useState("USD");
  const [taxRate, setTaxRate] = useState(5);
  const [consultationFee, setConsultationFee] = useState(100);
  const [invoicePrefix, setInvoicePrefix] = useState("INV-");
  const [paymentTerms, setPaymentTerms] = useState("Due upon receipt");
  const [insuranceAccepted, setInsuranceAccepted] = useState(true);
  const [bankName, setBankName] = useState("First Healthcare National Bank");
  const [bankAccountNumber, setBankAccountNumber] = useState("ACCT-9008-7761-00");

  useEffect(() => {
    fetchHospital();
  }, []);

  async function fetchHospital() {
    setIsLoading(true);
    try {
      const res = await fetch("/api/v1/hospitals");
      const json = await res.json();
      if (json.success && json.data) {
        const data = json.data as HospitalData;
        setHospital(data);
        setName(data.name);
        setLogo(data.logo || "");
        setAddress(data.address);
        setPhone(data.phone);
        setEmail(data.email);
        setWebsite(data.website || "");
        setWorkingHours(data.workingHours || "24/7 Emergency & OPD (Mon-Sun)");
        setServices(data.services?.length ? data.services : DEFAULT_SERVICES.slice(0, 6));

        if (data.billingSettings) {
          const bs = data.billingSettings;
          setCurrency(bs.currency || "USD");
          setTaxRate(bs.taxRate ?? 5);
          setConsultationFee(bs.defaultConsultationFee ?? 100);
          setInvoicePrefix(bs.invoicePrefix || "INV-");
          setPaymentTerms(bs.paymentTerms || "Due upon receipt");
          setInsuranceAccepted(bs.insuranceAccepted ?? true);
          setBankName(bs.bankName || "First Healthcare National Bank");
          setBankAccountNumber(bs.bankAccountNumber || "ACCT-9008-7761-00");
        }
      }
    } catch {
      setFeedback({ type: "error", message: "Failed to load hospital profile" });
    } finally {
      setIsLoading(false);
    }
  }

  async function handleSave(e?: React.FormEvent) {
    if (e) e.preventDefault();
    setIsSaving(true);
    setFeedback(null);

    try {
      const payload = {
        name,
        logo: logo.trim() || null,
        address,
        phone,
        email,
        website: website.trim() || null,
        workingHours: workingHours.trim() || null,
        services,
        billingSettings: {
          currency,
          taxRate: Number(taxRate),
          defaultConsultationFee: Number(consultationFee),
          invoicePrefix,
          paymentTerms,
          insuranceAccepted,
          bankName,
          bankAccountNumber,
        },
      };

      const res = await fetch("/api/v1/hospitals", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const json = await res.json();

      if (!res.ok || !json.success) {
        setFeedback({ type: "error", message: json.error?.message || "Failed to update hospital settings" });
        setIsSaving(false);
        return;
      }

      setFeedback({ type: "success", message: "Hospital configuration updated successfully!" });
      await fetchHospital();
      setTimeout(() => setActiveTab("overview"), 1200);
    } catch {
      setFeedback({ type: "error", message: "Network error occurred while saving." });
    } finally {
      setIsSaving(false);
    }
  }

  function addService(serviceName: string) {
    const trimmed = serviceName.trim();
    if (trimmed && !services.includes(trimmed)) {
      setServices([...services, trimmed]);
      setNewServiceInput("");
    }
  }

  function removeService(serviceName: string) {
    setServices(services.filter((s) => s !== serviceName));
  }

  if (isLoading) {
    return (
      <div className="space-y-6 max-w-5xl">
        <div className="h-8 w-48 bg-slate-200 animate-pulse rounded" />
        <div className="h-48 bg-slate-100 animate-pulse rounded-xl" />
      </div>
    );
  }

  if (!hospital) {
    return (
      <div className="p-8 text-center">
        <p className="text-slate-500">Hospital record could not be loaded.</p>
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-5xl">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Hospital Administration</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Configure hospital identity, clinical service portfolio, operating hours, and billing tariffs.
          </p>
        </div>

        {activeTab === "overview" ? (
          <Button
            onClick={() => setActiveTab("edit")}
            className="bg-teal-600 hover:bg-teal-700 text-white gap-1.5 shadow-sm"
          >
            <Edit3 className="h-4 w-4" />
            Edit Profile
          </Button>
        ) : (
          <Button
            variant="outline"
            onClick={() => setActiveTab("overview")}
          >
            Cancel / View Overview
          </Button>
        )}
      </div>

      {/* Feedback Toast */}
      {feedback && (
        <div
          className={`flex items-center gap-2.5 p-4 rounded-xl border text-sm animate-in fade-in-50 ${
            feedback.type === "success"
              ? "bg-emerald-50 border-emerald-200 text-emerald-800"
              : "bg-rose-50 border-rose-200 text-rose-800"
          }`}
        >
          {feedback.type === "success" ? (
            <CheckCircle2 className="h-5 w-5 text-emerald-600 shrink-0" />
          ) : (
            <AlertCircle className="h-5 w-5 text-rose-600 shrink-0" />
          )}
          <p className="font-medium">{feedback.message}</p>
        </div>
      )}

      {/* Navigation Tabs */}
      <div className="flex border-b border-slate-200 gap-2 overflow-x-auto">
        {[
          { id: "overview", label: "Overview & Metrics", icon: Building2 },
          { id: "edit", label: "Identity & Contact", icon: Edit3 },
          { id: "services", label: "Clinical Services", icon: Stethoscope },
          { id: "billing", label: "Billing & Tariffs", icon: Receipt },
        ].map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as typeof activeTab)}
              className={`flex items-center gap-2 px-4 py-2.5 text-sm font-medium border-b-2 transition-all whitespace-nowrap ${
                isActive
                  ? "border-teal-600 text-teal-700 bg-teal-50/50"
                  : "border-transparent text-slate-500 hover:text-slate-800 hover:border-slate-300"
              }`}
            >
              <Icon className={`h-4 w-4 ${isActive ? "text-teal-600" : "text-slate-400"}`} />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* TAB 1: OVERVIEW */}
      {activeTab === "overview" && (
        <div className="space-y-6">
          {/* Main Card */}
          <Card className="shadow-sm">
            <CardContent className="pt-6">
              <div className="flex flex-col sm:flex-row items-start gap-5">
                <div className="h-20 w-20 rounded-2xl bg-teal-50 border-2 border-teal-100 flex items-center justify-center shrink-0 overflow-hidden shadow-inner">
                  {hospital.logo ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={hospital.logo} alt={hospital.name} className="h-full w-full object-cover" />
                  ) : (
                    <Building2 className="h-10 w-10 text-teal-600" />
                  )}
                </div>

                <div className="flex-1 min-w-0 space-y-1">
                  <div className="flex items-center gap-3 flex-wrap">
                    <h2 className="text-xl font-bold text-slate-900">{hospital.name}</h2>
                    <StatusBadge status={hospital.status} />
                  </div>
                  <p className="text-sm text-slate-600">{hospital.address}</p>
                  <p className="text-xs text-slate-400 font-mono">Tenant ID: {hospital.id}</p>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Stats Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <div className="rounded-xl bg-indigo-50/80 border border-indigo-100 p-4">
              <Building2 className="h-5 w-5 text-indigo-600 mb-2" />
              <p className="text-2xl font-bold text-slate-900">{hospital._count.departments}</p>
              <p className="text-xs text-slate-600">Active Departments</p>
            </div>
            <div className="rounded-xl bg-purple-50/80 border border-purple-100 p-4">
              <UserCog className="h-5 w-5 text-purple-600 mb-2" />
              <p className="text-2xl font-bold text-slate-900">{hospital._count.staff}</p>
              <p className="text-xs text-slate-600">Total Staff Members</p>
            </div>
            <div className="rounded-xl bg-blue-50/80 border border-blue-100 p-4">
              <Users className="h-5 w-5 text-blue-600 mb-2" />
              <p className="text-2xl font-bold text-slate-900">{hospital._count.patients}</p>
              <p className="text-xs text-slate-600">Registered Patients</p>
            </div>
            <div className="rounded-xl bg-teal-50/80 border border-teal-100 p-4">
              <Stethoscope className="h-5 w-5 text-teal-600 mb-2" />
              <p className="text-2xl font-bold text-slate-900">{hospital._count.visits}</p>
              <p className="text-xs text-slate-600">Total Clinical Visits</p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Contact & Hours */}
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base">Contact & Operations</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3.5">
                <div className="flex items-center gap-3 text-sm">
                  <Phone className="h-4 w-4 text-slate-400 shrink-0" />
                  <span className="text-slate-700">{hospital.phone}</span>
                </div>
                <div className="flex items-center gap-3 text-sm">
                  <Mail className="h-4 w-4 text-slate-400 shrink-0" />
                  <span className="text-slate-700">{hospital.email}</span>
                </div>
                {hospital.website && (
                  <div className="flex items-center gap-3 text-sm">
                    <Globe className="h-4 w-4 text-slate-400 shrink-0" />
                    <a href={hospital.website} target="_blank" rel="noreferrer" className="text-teal-600 hover:underline">
                      {hospital.website}
                    </a>
                  </div>
                )}
                <div className="flex items-center gap-3 text-sm">
                  <Clock className="h-4 w-4 text-slate-400 shrink-0" />
                  <span className="text-slate-700">{hospital.workingHours || "24/7 Care"}</span>
                </div>
              </CardContent>
            </Card>

            {/* Billing Settings Preview */}
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base">Billing Configuration</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="grid grid-cols-2 gap-3 text-xs">
                  <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-100">
                    <p className="text-slate-400">Primary Currency</p>
                    <p className="font-semibold text-slate-800 text-sm mt-0.5">{currency}</p>
                  </div>
                  <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-100">
                    <p className="text-slate-400">Tax / VAT Rate</p>
                    <p className="font-semibold text-slate-800 text-sm mt-0.5">{taxRate}%</p>
                  </div>
                  <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-100">
                    <p className="text-slate-400">Default OPD Fee</p>
                    <p className="font-semibold text-slate-800 text-sm mt-0.5">{currency} {consultationFee}</p>
                  </div>
                  <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-100">
                    <p className="text-slate-400">Invoice Format</p>
                    <p className="font-semibold text-slate-800 text-sm mt-0.5">{invoicePrefix}00001</p>
                  </div>
                </div>
                <div className="pt-2 flex items-center justify-between text-xs text-slate-600 border-t border-slate-100">
                  <span>Insurance Claims Supported</span>
                  <Badge variant={insuranceAccepted ? "success" : "secondary"}>
                    {insuranceAccepted ? "Enabled" : "Disabled"}
                  </Badge>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Active Services */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Active Clinical Services ({services.length})</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex flex-wrap gap-2">
                {services.map((srv, idx) => (
                  <span
                    key={idx}
                    className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-teal-50 border border-teal-200 text-teal-800 text-xs font-medium"
                  >
                    <span className="h-1.5 w-1.5 rounded-full bg-teal-500" />
                    {srv}
                  </span>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* TAB 2: EDIT PROFILE */}
      {activeTab === "edit" && (
        <form onSubmit={handleSave} className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Hospital Identity & Contact Details</CardTitle>
              <CardDescription>Update your facility name, contact numbers, and address</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5 sm:col-span-2">
                  <Label htmlFor="name" className="text-xs font-semibold text-slate-700">Hospital Legal Name</Label>
                  <Input id="name" value={name} onChange={(e) => setName(e.target.value)} required />
                </div>

                <div className="space-y-1.5 sm:col-span-2">
                  <Label htmlFor="address" className="text-xs font-semibold text-slate-700">Physical Address / Campus</Label>
                  <Input id="address" value={address} onChange={(e) => setAddress(e.target.value)} required />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="phone" className="text-xs font-semibold text-slate-700">Main Emergency / Switchboard Phone</Label>
                  <Input id="phone" value={phone} onChange={(e) => setPhone(e.target.value)} required />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="email" className="text-xs font-semibold text-slate-700">Official Contact Email</Label>
                  <Input id="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="website" className="text-xs font-semibold text-slate-700">Public Portal / Website URL</Label>
                  <Input id="website" placeholder="https://apexmemorial.health" value={website} onChange={(e) => setWebsite(e.target.value)} />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="workingHours" className="text-xs font-semibold text-slate-700">Operating / Clinic Hours</Label>
                  <Input id="workingHours" value={workingHours} onChange={(e) => setWorkingHours(e.target.value)} />
                </div>

                {/* Logo URL & Presets */}
                <div className="space-y-2 sm:col-span-2 pt-2 border-t border-slate-100">
                  <Label htmlFor="logo" className="text-xs font-semibold text-slate-700 flex items-center gap-1.5">
                    <ImageIcon className="h-3.5 w-3.5 text-teal-600" />
                    Hospital Logo Image URL
                  </Label>
                  <div className="flex gap-3 items-center">
                    <Input
                      id="logo"
                      placeholder="https://images.unsplash.com/..."
                      value={logo}
                      onChange={(e) => setLogo(e.target.value)}
                      className="flex-1"
                    />
                    {logo && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={logo} alt="Preview" className="h-9 w-9 rounded-lg border object-cover shrink-0" />
                    )}
                  </div>
                  <div className="flex items-center gap-2 pt-1 text-xs text-slate-500">
                    <span>Quick presets:</span>
                    {PRESET_LOGOS.map((url, i) => (
                      <button
                        key={i}
                        type="button"
                        onClick={() => setLogo(url)}
                        className="text-xs text-teal-600 hover:underline"
                      >
                        Sample Logo {i + 1}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="pt-4 flex justify-end">
                <Button type="submit" disabled={isSaving} className="bg-teal-600 hover:bg-teal-700 text-white gap-2">
                  <Save className="h-4 w-4" />
                  {isSaving ? "Saving..." : "Save Hospital Details"}
                </Button>
              </div>
            </CardContent>
          </Card>
        </form>
      )}

      {/* TAB 3: SERVICES */}
      {activeTab === "services" && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Hospital Clinical Services Portfolio</CardTitle>
            <CardDescription>Add, remove, or customize clinical specialties offered at this facility</CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            {/* Add service bar */}
            <div className="flex gap-2">
              <Input
                placeholder="e.g. Oncology Day Clinic, Renal Dialysis, Pediatric ICU..."
                value={newServiceInput}
                onChange={(e) => setNewServiceInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    addService(newServiceInput);
                  }
                }}
              />
              <Button
                type="button"
                onClick={() => addService(newServiceInput)}
                className="bg-teal-600 hover:bg-teal-700 text-white gap-1.5"
              >
                <Plus className="h-4 w-4" />
                Add Service
              </Button>
            </div>

            {/* Quick add suggested services */}
            <div>
              <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2">Common Hospital Services:</p>
              <div className="flex flex-wrap gap-1.5">
                {DEFAULT_SERVICES.map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => addService(s)}
                    disabled={services.includes(s)}
                    className={`text-xs px-2.5 py-1 rounded-md border font-medium transition-colors ${
                      services.includes(s)
                        ? "bg-slate-100 text-slate-400 border-slate-200 cursor-not-allowed"
                        : "bg-white text-slate-700 border-slate-200 hover:bg-teal-50 hover:text-teal-700 hover:border-teal-300"
                    }`}
                  >
                    + {s}
                  </button>
                ))}
              </div>
            </div>

            {/* Current Active List */}
            <div className="pt-4 border-t border-slate-100 space-y-3">
              <p className="text-xs font-semibold text-slate-700">Currently Active Services ({services.length}):</p>
              <div className="flex flex-wrap gap-2">
                {services.map((srv) => (
                  <span
                    key={srv}
                    className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-teal-50 border border-teal-200 text-teal-800 text-xs font-semibold"
                  >
                    <Stethoscope className="h-3.5 w-3.5 text-teal-600" />
                    {srv}
                    <button
                      type="button"
                      onClick={() => removeService(srv)}
                      className="text-teal-600 hover:text-rose-600 rounded p-0.5 transition-colors"
                      title="Remove service"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </span>
                ))}
              </div>
            </div>

            <div className="pt-4 flex justify-end">
              <Button onClick={() => handleSave()} disabled={isSaving} className="bg-teal-600 hover:bg-teal-700 text-white gap-2">
                <Save className="h-4 w-4" />
                {isSaving ? "Saving..." : "Save Services Portfolio"}
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* TAB 4: BILLING SETTINGS */}
      {activeTab === "billing" && (
        <form onSubmit={handleSave} className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Hospital Billing & Cashier Tariff Settings</CardTitle>
              <CardDescription>Configure currency, consultation rates, tax, and invoice numbering</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold text-slate-700">Primary Billing Currency</Label>
                  <Input value={currency} onChange={(e) => setCurrency(e.target.value)} placeholder="USD, EUR, GBP, KES, NGN, INR" required />
                </div>

                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold text-slate-700">Tax / VAT Rate (%)</Label>
                  <Input type="number" min="0" max="100" value={taxRate} onChange={(e) => setTaxRate(Number(e.target.value))} required />
                </div>

                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold text-slate-700">Standard Outpatient Consultation Tariff</Label>
                  <Input type="number" min="0" value={consultationFee} onChange={(e) => setConsultationFee(Number(e.target.value))} required />
                </div>

                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold text-slate-700">Invoice Number Prefix</Label>
                  <Input value={invoicePrefix} onChange={(e) => setInvoicePrefix(e.target.value)} placeholder="INV-, APX-" required />
                </div>

                <div className="space-y-1.5 sm:col-span-2">
                  <Label className="text-xs font-semibold text-slate-700">Default Payment Terms & Notes</Label>
                  <Input value={paymentTerms} onChange={(e) => setPaymentTerms(e.target.value)} />
                </div>

                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold text-slate-700">Hospital Settlement Bank Name</Label>
                  <Input value={bankName} onChange={(e) => setBankName(e.target.value)} />
                </div>

                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold text-slate-700">Settlement Bank Account / IBAN</Label>
                  <Input value={bankAccountNumber} onChange={(e) => setBankAccountNumber(e.target.value)} />
                </div>

                <div className="sm:col-span-2 pt-2">
                  <label className="flex items-center gap-2.5 cursor-pointer text-sm font-medium text-slate-800">
                    <input
                      type="checkbox"
                      checked={insuranceAccepted}
                      onChange={(e) => setInsuranceAccepted(e.target.checked)}
                      className="h-4 w-4 rounded border-slate-300 text-teal-600 focus:ring-teal-500"
                    />
                    Accept Health Insurance Claims & Direct Corporate Billing
                  </label>
                </div>
              </div>

              <div className="pt-4 flex justify-end">
                <Button type="submit" disabled={isSaving} className="bg-teal-600 hover:bg-teal-700 text-white gap-2">
                  <Save className="h-4 w-4" />
                  {isSaving ? "Saving..." : "Save Billing Settings"}
                </Button>
              </div>
            </CardContent>
          </Card>
        </form>
      )}
    </div>
  );
}
