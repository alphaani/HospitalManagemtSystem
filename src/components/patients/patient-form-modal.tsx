"use client";

import React, { useState, useEffect } from "react";
import { Modal } from "@/components/shared/modal";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { DuplicateWarningModal, DuplicatePatientMatch } from "./duplicate-warning-modal";
import { calculateAge } from "@/lib/utils";
import {
  User, Phone, Heart, ShieldAlert, Sparkles, AlertCircle
} from "lucide-react";

export interface PatientFormData {
  id?: string;
  patientId: string;
  fullName: string;
  phone: string;
  dateOfBirth: string;
  gender: "MALE" | "FEMALE" | "OTHER";
  address: string;
  emergencyContactName: string;
  emergencyContactPhone: string;
  emergencyContactRelation: string;
  allergies: string;
  chronicConditions: string;
  medicalNotes: string;
  status: "ACTIVE" | "INACTIVE" | "ARCHIVED";
}

interface PatientFormModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initialData?: PatientFormData | null;
  onSuccess: (patient: Record<string, unknown>) => void;
  onSelectExisting?: (patientId: string) => void;
}

const GENDER_OPTIONS = [
  { value: "MALE", label: "Male" },
  { value: "FEMALE", label: "Female" },
  { value: "OTHER", label: "Other / Prefer not to say" },
];

const STATUS_OPTIONS = [
  { value: "ACTIVE", label: "Active" },
  { value: "INACTIVE", label: "Inactive" },
  { value: "ARCHIVED", label: "Archived" },
];

export function PatientFormModal({
  open,
  onOpenChange,
  initialData,
  onSuccess,
  onSelectExisting,
}: PatientFormModalProps) {
  const isEditing = !!initialData?.id;

  const [formData, setFormData] = useState<PatientFormData>({
    patientId: "",
    fullName: "",
    phone: "",
    dateOfBirth: "",
    gender: "MALE",
    address: "",
    emergencyContactName: "",
    emergencyContactPhone: "",
    emergencyContactRelation: "Family",
    allergies: "",
    chronicConditions: "",
    medicalNotes: "",
    status: "ACTIVE",
  });

  const [activeTab, setActiveTab] = useState<"demographics" | "emergency" | "medical">("demographics");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Duplicate check modal state
  const [duplicates, setDuplicates] = useState<DuplicatePatientMatch[]>([]);
  const [showDuplicateModal, setShowDuplicateModal] = useState(false);

  // Reset or Populate form
  useEffect(() => {
    if (open) {
      setErrorMsg(null);
      setActiveTab("demographics");
      if (initialData) {
        setFormData(initialData);
      } else {
        // Fetch auto-generated next ID
        fetch("/api/v1/patients/next-id")
          .then((res) => res.json())
          .then((json) => {
            if (json.success && json.data?.patientId) {
              setFormData({
                patientId: json.data.patientId,
                fullName: "",
                phone: "",
                dateOfBirth: "",
                gender: "MALE",
                address: "",
                emergencyContactName: "",
                emergencyContactPhone: "",
                emergencyContactRelation: "Family",
                allergies: "",
                chronicConditions: "",
                medicalNotes: "",
                status: "ACTIVE",
              });
            }
          })
          .catch(() => {
            setFormData({
              patientId: "PT-000001",
              fullName: "",
              phone: "",
              dateOfBirth: "",
              gender: "MALE",
              address: "",
              emergencyContactName: "",
              emergencyContactPhone: "",
              emergencyContactRelation: "Family",
              allergies: "",
              chronicConditions: "",
              medicalNotes: "",
              status: "ACTIVE",
            });
          });
      }
    }
  }, [open, initialData]);

  function updateField<K extends keyof PatientFormData>(field: K, value: PatientFormData[K]) {
    setFormData((prev) => ({ ...prev, [field]: value }));
  }

  // Calculate live age display
  const liveAge = formData.dateOfBirth ? calculateAge(formData.dateOfBirth) : null;

  // Build combined emergency contact string
  function getEmergencyContactString() {
    if (!formData.emergencyContactName && !formData.emergencyContactPhone) return null;
    return `${formData.emergencyContactName || "Contact"} (${formData.emergencyContactRelation || "Relation"}): ${formData.emergencyContactPhone || "No Phone"}`;
  }

  // Build combined medical history string
  function getMedicalHistoryString() {
    const parts: string[] = [];
    if (formData.allergies) parts.push(`ALLERGIES: ${formData.allergies}`);
    if (formData.chronicConditions) parts.push(`CHRONIC: ${formData.chronicConditions}`);
    if (formData.medicalNotes) parts.push(`NOTES: ${formData.medicalNotes}`);
    return parts.join("\n\n") || null;
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);

    if (!formData.fullName.trim()) {
      setErrorMsg("Patient full name is required");
      setActiveTab("demographics");
      return;
    }
    if (!formData.phone.trim()) {
      setErrorMsg("Contact phone number is required");
      setActiveTab("demographics");
      return;
    }
    if (!formData.dateOfBirth) {
      setErrorMsg("Date of birth is required for age calculation");
      setActiveTab("demographics");
      return;
    }

    // If Creating: run pre-flight duplicate check
    if (!isEditing) {
      setIsSubmitting(true);
      try {
        const dupRes = await fetch("/api/v1/patients/check-duplicates", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            phone: formData.phone,
            fullName: formData.fullName,
            dateOfBirth: formData.dateOfBirth,
          }),
        });
        const dupJson = await dupRes.json();
        if (dupJson.success && Array.isArray(dupJson.data) && dupJson.data.length > 0) {
          setDuplicates(dupJson.data);
          setShowDuplicateModal(true);
          setIsSubmitting(false);
          return;
        }
      } catch {
        // Continue if duplicate check fails
      }
    }

    await executeSave();
  }

  async function executeSave() {
    setIsSubmitting(true);
    setErrorMsg(null);

    const payload = {
      patientId: formData.patientId,
      fullName: formData.fullName.trim(),
      phone: formData.phone.trim(),
      dateOfBirth: formData.dateOfBirth,
      gender: formData.gender,
      address: formData.address.trim() || null,
      emergencyContact: getEmergencyContactString(),
      medicalHistory: getMedicalHistoryString(),
      status: formData.status,
    };

    try {
      const url = isEditing ? `/api/v1/patients/${initialData?.id}` : "/api/v1/patients";
      const method = isEditing ? "PUT" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const json = await res.json();
      if (!res.ok || !json.success) {
        setErrorMsg(json.error?.message || "Failed to save patient record");
        return;
      }

      setShowDuplicateModal(false);
      onOpenChange(false);
      onSuccess(json.data);
    } catch {
      setErrorMsg("Network error while saving patient");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <>
      <Modal
        open={open}
        onOpenChange={onOpenChange}
        title={isEditing ? `Edit Patient: ${formData.fullName}` : "Register New Patient"}
        description={
          isEditing
            ? "Update demographic details, emergency contact, or medical background."
            : "Onboard a new patient record. Unique Patient ID will be assigned automatically."
        }
        className="max-w-2xl"
      >
        <form onSubmit={handleSubmit} className="space-y-4 pt-1">
          {/* Error Banner */}
          {errorMsg && (
            <div className="flex items-center gap-2 p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-xs font-medium">
              <AlertCircle className="h-4 w-4 shrink-0 text-rose-600" />
              {errorMsg}
            </div>
          )}

          {/* Form Tabs */}
          <div className="flex border-b border-slate-200">
            {[
              { id: "demographics", label: "Demographics & Info", icon: User },
              { id: "emergency", label: "Emergency Contact", icon: Phone },
              { id: "medical", label: "Medical History", icon: Heart },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id as typeof activeTab)}
                className={`flex items-center gap-1.5 px-4 py-2 text-xs font-semibold border-b-2 transition-all ${
                  activeTab === tab.id
                    ? "border-teal-600 text-teal-700 bg-teal-50/50"
                    : "border-transparent text-slate-500 hover:text-slate-700 hover:border-slate-300"
                }`}
              >
                <tab.icon className="h-3.5 w-3.5" />
                {tab.label}
              </button>
            ))}
          </div>

          {/* Tab 1: Demographics */}
          {activeTab === "demographics" && (
            <div className="space-y-3.5 animate-in fade-in-50 duration-200">
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <Label className="text-xs font-semibold text-slate-700 flex items-center justify-between">
                    <span>Patient ID *</span>
                    {!isEditing && (
                      <span className="text-[10px] text-teal-600 font-normal flex items-center gap-0.5">
                        <Sparkles className="h-2.5 w-2.5" /> Auto-Generated
                      </span>
                    )}
                  </Label>
                  <Input
                    value={formData.patientId}
                    onChange={(e) => updateField("patientId", e.target.value)}
                    placeholder="PT-000001"
                    required
                    className="font-mono"
                  />
                </div>

                <div className="space-y-1">
                  <Label className="text-xs font-semibold text-slate-700">Full Legal Name *</Label>
                  <Input
                    value={formData.fullName}
                    onChange={(e) => updateField("fullName", e.target.value)}
                    placeholder="Johnathan Doe"
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <Label className="text-xs font-semibold text-slate-700">Contact Phone *</Label>
                  <Input
                    value={formData.phone}
                    onChange={(e) => updateField("phone", e.target.value)}
                    placeholder="+1 555 0199"
                    required
                  />
                </div>

                <div className="space-y-1">
                  <Label className="text-xs font-semibold text-slate-700">Gender *</Label>
                  <Select
                    value={formData.gender}
                    onValueChange={(v) => updateField("gender", v as PatientFormData["gender"])}
                  >
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {GENDER_OPTIONS.map((opt) => (
                        <SelectItem key={opt.value} value={opt.value}>{opt.label}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <Label className="text-xs font-semibold text-slate-700 flex items-center justify-between">
                    <span>Date of Birth *</span>
                    {liveAge !== null && (
                      <span className="text-[11px] font-bold text-teal-700 bg-teal-50 px-1.5 py-0.5 rounded border border-teal-200">
                        Age: {liveAge} yrs
                      </span>
                    )}
                  </Label>
                  <Input
                    type="date"
                    value={formData.dateOfBirth}
                    onChange={(e) => updateField("dateOfBirth", e.target.value)}
                    required
                  />
                </div>

                <div className="space-y-1">
                  <Label className="text-xs font-semibold text-slate-700">Status</Label>
                  <Select
                    value={formData.status}
                    onValueChange={(v) => updateField("status", v as PatientFormData["status"])}
                  >
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {STATUS_OPTIONS.map((opt) => (
                        <SelectItem key={opt.value} value={opt.value}>{opt.label}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="space-y-1">
                <Label className="text-xs font-semibold text-slate-700">Residential Address</Label>
                <Input
                  value={formData.address}
                  onChange={(e) => updateField("address", e.target.value)}
                  placeholder="Street address, City, State, Postal Code"
                />
              </div>
            </div>
          )}

          {/* Tab 2: Emergency Contact */}
          {activeTab === "emergency" && (
            <div className="space-y-3.5 animate-in fade-in-50 duration-200">
              <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-600">
                Primary contact person in case of medical emergency or next-of-kin notification.
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <Label className="text-xs font-semibold text-slate-700">Contact Person Name</Label>
                  <Input
                    value={formData.emergencyContactName}
                    onChange={(e) => updateField("emergencyContactName", e.target.value)}
                    placeholder="Mary Doe"
                  />
                </div>

                <div className="space-y-1">
                  <Label className="text-xs font-semibold text-slate-700">Relationship</Label>
                  <Input
                    value={formData.emergencyContactRelation}
                    onChange={(e) => updateField("emergencyContactRelation", e.target.value)}
                    placeholder="Spouse / Parent / Sibling"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <Label className="text-xs font-semibold text-slate-700">Emergency Phone Number</Label>
                <Input
                  value={formData.emergencyContactPhone}
                  onChange={(e) => updateField("emergencyContactPhone", e.target.value)}
                  placeholder="+1 555 9900"
                />
              </div>
            </div>
          )}

          {/* Tab 3: Medical History */}
          {activeTab === "medical" && (
            <div className="space-y-3.5 animate-in fade-in-50 duration-200">
              <div className="space-y-1">
                <Label className="text-xs font-semibold text-slate-700 flex items-center gap-1.5 text-rose-700">
                  <ShieldAlert className="h-3.5 w-3.5" />
                  Known Allergies & Drug Adverse Reactions
                </Label>
                <Input
                  value={formData.allergies}
                  onChange={(e) => updateField("allergies", e.target.value)}
                  placeholder="e.g. Penicillin, Sulfa drugs, Peanuts, Latex (None if none known)"
                />
              </div>

              <div className="space-y-1">
                <Label className="text-xs font-semibold text-slate-700">Chronic Illnesses & Pre-existing Conditions</Label>
                <Input
                  value={formData.chronicConditions}
                  onChange={(e) => updateField("chronicConditions", e.target.value)}
                  placeholder="e.g. Type 2 Diabetes, Hypertension, Asthma"
                />
              </div>

              <div className="space-y-1">
                <Label className="text-xs font-semibold text-slate-700">Past Surgeries & General Clinical Notes</Label>
                <Textarea
                  value={formData.medicalNotes}
                  onChange={(e) => updateField("medicalNotes", e.target.value)}
                  placeholder="Enter any previous operations, implants, blood group, or clinical background..."
                  rows={3}
                />
              </div>
            </div>
          )}

          {/* Footer CTA */}
          <div className="flex items-center justify-between pt-3 border-t border-slate-100">
            <div className="flex gap-1.5">
              {activeTab !== "demographics" && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setActiveTab(activeTab === "medical" ? "emergency" : "demographics")}
                >
                  Back
                </Button>
              )}
              {activeTab !== "medical" && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setActiveTab(activeTab === "demographics" ? "emergency" : "medical")}
                >
                  Next
                </Button>
              )}
            </div>

            <div className="flex gap-2">
              <Button type="button" variant="outline" size="sm" onClick={() => onOpenChange(false)}>
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={isSubmitting}
                className="bg-teal-600 hover:bg-teal-700 text-white shadow-sm"
              >
                {isSubmitting
                  ? "Saving..."
                  : isEditing
                  ? "Save Changes"
                  : "Register Patient"}
              </Button>
            </div>
          </div>
        </form>
      </Modal>

      {/* Duplicate Warning Modal */}
      <DuplicateWarningModal
        open={showDuplicateModal}
        onOpenChange={setShowDuplicateModal}
        duplicates={duplicates}
        onProceedAnyway={executeSave}
        onSelectExisting={(patientId) => {
          setShowDuplicateModal(false);
          onOpenChange(false);
          if (onSelectExisting) {
            onSelectExisting(patientId);
          } else {
            window.location.href = `/patients/${patientId}`;
          }
        }}
        isSubmitting={isSubmitting}
      />
    </>
  );
}
