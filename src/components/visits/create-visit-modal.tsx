"use client";

import React, { useState, useEffect } from "react";
import { Modal } from "@/components/shared/modal";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import {
  User, Building2, Stethoscope, Search,
  CheckCircle2, AlertCircle
} from "lucide-react";

interface Patient {
  id: string;
  patientId: string;
  fullName: string;
  phone: string;
  gender: string;
  dateOfBirth: string;
}

interface Department {
  id: string;
  name: string;
}

interface Doctor {
  id: string;
  fullName: string;
  professionalRole: string;
}

interface CreateVisitModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  preselectedPatientId?: string;
  onSuccess: (visit: Record<string, unknown>) => void;
}

export function CreateVisitModal({
  open,
  onOpenChange,
  preselectedPatientId,
  onSuccess,
}: CreateVisitModalProps) {
  const [departments, setDepartments] = useState<Department[]>([]);
  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [patientSearch, setPatientSearch] = useState("");
  const [patientResults, setPatientResults] = useState<Patient[]>([]);
  const [selectedPatient, setSelectedPatient] = useState<Patient | null>(null);
  const [isSearching, setIsSearching] = useState(false);

  // Form Fields
  const [departmentId, setDepartmentId] = useState("");
  const [doctorId, setDoctorId] = useState("");
  const [priority, setPriority] = useState<"NORMAL" | "URGENT" | "EMERGENCY">("NORMAL");
  const [complaint, setComplaint] = useState("");
  const [symptoms, setSymptoms] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Load departments and doctors
  useEffect(() => {
    if (open) {
      setErrorMsg(null);
      Promise.all([
        fetch("/api/v1/departments?limit=100").then((r) => r.json()),
        fetch("/api/v1/staff?role=DOCTOR&limit=100").then((r) => r.json()),
      ]).then(([deptJson, staffJson]) => {
        if (deptJson.success) setDepartments(deptJson.data);
        if (staffJson.success) setDoctors(staffJson.data);
      });

      // If preselected patient passed
      if (preselectedPatientId) {
        fetch(`/api/v1/patients/${preselectedPatientId}`)
          .then((r) => r.json())
          .then((json) => {
            if (json.success && json.data) {
              setSelectedPatient(json.data);
            }
          });
      }
    }
  }, [open, preselectedPatientId]);

  // Live Patient Search
  useEffect(() => {
    if (!patientSearch.trim() || patientSearch.length < 2) {
      setPatientResults([]);
      return;
    }
    const timer = setTimeout(async () => {
      setIsSearching(true);
      try {
        const res = await fetch(`/api/v1/patients?search=${encodeURIComponent(patientSearch)}&limit=5`);
        const json = await res.json();
        if (json.success) {
          setPatientResults(json.data);
        }
      } catch {
        // search failure
      } finally {
        setIsSearching(false);
      }
    }, 250);

    return () => clearTimeout(timer);
  }, [patientSearch]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedPatient) {
      setErrorMsg("Please search and select a patient first.");
      return;
    }
    if (!departmentId) {
      setErrorMsg("Please select destination clinical department.");
      return;
    }

    setIsSubmitting(true);
    setErrorMsg(null);

    try {
      const res = await fetch("/api/v1/visits", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          patientId: selectedPatient.id,
          departmentId,
          doctorId: doctorId === "none" ? null : doctorId || null,
          priority,
          complaint: complaint.trim() || null,
          symptoms: symptoms.trim() || null,
          status: "WAITING",
        }),
      });

      const json = await res.json();
      if (!res.ok || !json.success) {
        setErrorMsg(json.error?.message || "Failed to create visit record");
        return;
      }

      onOpenChange(false);
      onSuccess(json.data);
    } catch {
      setErrorMsg("Network error while creating encounter");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      title="Create Clinical Encounter / Issue Queue Ticket"
      description="Reception workflow: Register a patient visit, select clinic department, and queue ticket will be issued."
      className="max-w-xl"
    >
      <form onSubmit={handleSubmit} className="space-y-4 pt-1">
        {errorMsg && (
          <div className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0 text-rose-600" />
            {errorMsg}
          </div>
        )}

        {/* Step 1: Patient Selection */}
        <div className="space-y-2">
          <Label className="text-xs font-semibold text-slate-700">1. Select Patient *</Label>
          {selectedPatient ? (
            <div className="flex items-center justify-between p-3 rounded-xl bg-teal-50/70 border border-teal-200">
              <div className="flex items-center gap-3">
                <div className="h-8 w-8 rounded-full bg-teal-600 text-white flex items-center justify-center font-bold text-xs">
                  <User className="h-4 w-4" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-sm text-slate-900">{selectedPatient.fullName}</span>
                    <code className="text-xs font-mono font-bold bg-white px-1.5 py-0.5 rounded border border-teal-300 text-teal-800">
                      {selectedPatient.patientId}
                    </code>
                  </div>
                  <p className="text-xs text-slate-500 mt-0.5">Phone: {selectedPatient.phone}</p>
                </div>
              </div>

              {!preselectedPatientId && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="text-xs text-slate-500 hover:text-rose-600"
                  onClick={() => setSelectedPatient(null)}
                >
                  Change
                </Button>
              )}
            </div>
          ) : (
            <div className="relative">
              <div className="relative flex items-center">
                <Search className="absolute left-3 h-4 w-4 text-slate-400 pointer-events-none" />
                <Input
                  value={patientSearch}
                  onChange={(e) => setPatientSearch(e.target.value)}
                  placeholder="Search patient by name, ID (e.g. PT-000001), or phone..."
                  className="pl-9 text-xs"
                />
              </div>

              {/* Live search dropdown results */}
              {patientResults.length > 0 && (
                <div className="absolute z-20 mt-1 w-full bg-white rounded-xl border border-slate-200 shadow-lg max-h-48 overflow-y-auto p-1.5 space-y-1">
                  {patientResults.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => {
                        setSelectedPatient(p);
                        setPatientSearch("");
                        setPatientResults([]);
                      }}
                      className="w-full text-left p-2 rounded-lg hover:bg-teal-50 transition-colors flex items-center justify-between text-xs"
                    >
                      <div>
                        <span className="font-semibold text-slate-800">{p.fullName}</span>
                        <span className="text-slate-400 ml-2 font-mono">({p.phone})</span>
                      </div>
                      <code className="text-[11px] font-mono bg-slate-100 px-1.5 py-0.5 rounded border text-teal-800 font-bold">
                        {p.patientId}
                      </code>
                    </button>
                  ))}
                </div>
              )}
              {isSearching && (
                <p className="text-[11px] text-slate-400 mt-1 pl-1">Searching hospital registry...</p>
              )}
            </div>
          )}
        </div>

        {/* Step 2: Department & Priority */}
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1">
            <Label className="text-xs font-semibold text-slate-700 flex items-center gap-1">
              <Building2 className="h-3.5 w-3.5 text-teal-600" />
              Department *
            </Label>
            <Select value={departmentId} onValueChange={setDepartmentId}>
              <SelectTrigger><SelectValue placeholder="Select clinic department..." /></SelectTrigger>
              <SelectContent>
                {departments.map((d) => (
                  <SelectItem key={d.id} value={d.id}>{d.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1">
            <Label className="text-xs font-semibold text-slate-700">Triage Priority</Label>
            <Select
              value={priority}
              onValueChange={(v) => setPriority(v as "NORMAL" | "URGENT" | "EMERGENCY")}
            >
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="NORMAL">Normal Priority</SelectItem>
                <SelectItem value="URGENT">Urgent (Priority Care)</SelectItem>
                <SelectItem value="EMERGENCY">Emergency (Immediate)</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        {/* Step 3: Assigned Physician */}
        <div className="space-y-1">
          <Label className="text-xs font-semibold text-slate-700 flex items-center gap-1">
            <Stethoscope className="h-3.5 w-3.5 text-blue-600" />
            Attending Physician (Optional)
          </Label>
          <Select value={doctorId} onValueChange={setDoctorId}>
            <SelectTrigger><SelectValue placeholder="Assign next available or select physician..." /></SelectTrigger>
            <SelectContent>
              <SelectItem value="none">Any available physician</SelectItem>
              {doctors.map((doc) => (
                <SelectItem key={doc.id} value={doc.id}>
                  Dr. {doc.fullName} ({doc.professionalRole})
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {/* Step 4: Presenting Symptoms & Complaint */}
        <div className="space-y-3 pt-1">
          <div className="space-y-1">
            <Label className="text-xs font-semibold text-slate-700">Chief Complaint / Reason for Visit</Label>
            <Input
              value={complaint}
              onChange={(e) => setComplaint(e.target.value)}
              placeholder="e.g. Severe headache, persistent cough for 3 days, follow-up..."
            />
          </div>

          <div className="space-y-1">
            <Label className="text-xs font-semibold text-slate-700">Presenting Symptoms & Vitals (Optional)</Label>
            <Textarea
              value={symptoms}
              onChange={(e) => setSymptoms(e.target.value)}
              placeholder="e.g. BP 130/85, Temp 38.2°C, SpO2 98%, Pulse 82bpm..."
              rows={2}
            />
          </div>
        </div>

        {/* Auto Ticket Notice */}
        <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between text-xs text-slate-600">
          <span>Queue Ticket:</span>
          <Badge variant="outline" className="bg-teal-50 text-teal-700 border-teal-200 font-mono font-bold">
            Auto-Generated Sequential Number
          </Badge>
        </div>

        <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
          <Button type="button" variant="outline" size="sm" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            type="submit"
            disabled={isSubmitting || !selectedPatient || !departmentId}
            className="bg-teal-600 hover:bg-teal-700 text-white gap-1.5 shadow-sm"
          >
            <CheckCircle2 className="h-4 w-4" />
            {isSubmitting ? "Queueing..." : "Send to Department Queue"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
