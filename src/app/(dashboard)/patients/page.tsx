"use client";

import React, { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Card, CardContent } from "@/components/ui/card";
import { StatusBadge } from "@/components/shared/status-badge";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { SearchInput } from "@/components/shared/search-input";
import { PatientFormModal, PatientFormData } from "@/components/patients/patient-form-modal";
import { calculateAge, formatDate } from "@/lib/utils";
import {
  Plus, Edit3, Trash2, Eye, Phone, User, Users,
  HeartPulse, Activity, ChevronLeft, ChevronRight,
  CheckCircle2, AlertCircle, Calendar
} from "lucide-react";

// ─── Types ────────────────────────────────────────────────────────────────────

interface PatientListItem {
  id: string;
  patientId: string;
  fullName: string;
  phone: string;
  dateOfBirth: string;
  gender: string;
  address: string | null;
  emergencyContact: string | null;
  medicalHistory: string | null;
  status: string;
  registrationDate: string;
  _count: { visits: number };
}

interface Feedback {
  type: "success" | "error";
  message: string;
}

const PAGE_SIZE = 20;

function getInitials(name: string) {
  return name
    .split(" ")
    .map((n) => n[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();
}

// ─── Main Component ───────────────────────────────────────────────────────────

export default function PatientsPage() {
  const [patients, setPatients] = useState<PatientListItem[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [isLoading, setIsLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [genderFilter, setGenderFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [feedback, setFeedback] = useState<Feedback | null>(null);

  // Modals state
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [editingPatient, setEditingPatient] = useState<PatientFormData | null>(null);
  const [deletingPatient, setDeletingPatient] = useState<PatientListItem | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const fetchData = useCallback(async () => {
    setIsLoading(true);
    try {
      const params = new URLSearchParams({
        page: String(page),
        limit: String(PAGE_SIZE),
        ...(search ? { search } : {}),
        ...(genderFilter !== "all" ? { gender: genderFilter } : {}),
        ...(statusFilter !== "all" ? { status: statusFilter } : {}),
      });

      const res = await fetch(`/api/v1/patients?${params}`);
      const json = await res.json();

      if (json.success) {
        setPatients(json.data);
        setTotal(json.pagination?.total || 0);
      } else {
        showFeedback("error", json.error?.message || "Failed to load patient records");
      }
    } catch {
      showFeedback("error", "Network error while loading patients");
    } finally {
      setIsLoading(false);
    }
  }, [page, search, genderFilter, statusFilter]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  // Reset page to 1 when filters change
  useEffect(() => {
    setPage(1);
  }, [search, genderFilter, statusFilter]);

  function showFeedback(type: "success" | "error", message: string) {
    setFeedback({ type, message });
    setTimeout(() => setFeedback(null), 4000);
  }

  function openEdit(patient: PatientListItem) {
    // Parse emergency contact string if present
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

    // Parse medical history
    let allergies = "";
    let chronic = "";
    let notes = "";
    if (patient.medicalHistory) {
      const allMatch = patient.medicalHistory.match(/ALLERGIES:\s*(.*?)(?=\n\n|$)/s);
      const chrMatch = patient.medicalHistory.match(/CHRONIC:\s*(.*?)(?=\n\n|$)/s);
      const notMatch = patient.medicalHistory.match(/NOTES:\s*(.*?)(?=\n\n|$)/s);
      if (allMatch) allergies = allMatch[1];
      if (chrMatch) chronic = chrMatch[1];
      if (notMatch) notes = notMatch[1];
      if (!allMatch && !chrMatch && !notMatch) notes = patient.medicalHistory;
    }

    setEditingPatient({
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
      allergies,
      chronicConditions: chronic,
      medicalNotes: notes,
      status: patient.status as "ACTIVE" | "INACTIVE" | "ARCHIVED",
    });
  }

  async function handleDelete() {
    if (!deletingPatient) return;
    setIsSubmitting(true);
    try {
      const res = await fetch(`/api/v1/patients/${deletingPatient.id}`, { method: "DELETE" });
      const json = await res.json();
      if (!res.ok || !json.success) {
        showFeedback("error", json.error?.message || "Cannot delete patient");
        setDeletingPatient(null);
        return;
      }
      showFeedback("success", `Patient '${deletingPatient.fullName}' was removed.`);
      setDeletingPatient(null);
      await fetchData();
    } catch {
      showFeedback("error", "Network error while removing patient");
    } finally {
      setIsSubmitting(false);
    }
  }

  const totalPages = Math.ceil(total / PAGE_SIZE);

  return (
    <div className="space-y-6 max-w-[1400px]">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Patient Management</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            {total} registered patient{total !== 1 ? "s" : ""} in this hospital
          </p>
        </div>
        <Button
          onClick={() => {
            setEditingPatient(null);
            setShowCreateModal(true);
          }}
          className="bg-teal-600 hover:bg-teal-700 text-white gap-1.5 shadow-sm"
        >
          <Plus className="h-4 w-4" />
          Register Patient
        </Button>
      </div>

      {/* Feedback Alert */}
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

      {/* Stats Overview */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          {
            label: "Total Patients",
            value: total,
            icon: Users,
            color: "bg-teal-50 text-teal-600 border-teal-100",
          },
          {
            label: "Active Patients",
            value: patients.filter((p) => p.status === "ACTIVE").length,
            icon: HeartPulse,
            color: "bg-emerald-50 text-emerald-600 border-emerald-100",
          },
          {
            label: "Total Visits",
            value: patients.reduce((acc, p) => acc + (p._count?.visits || 0), 0),
            icon: Activity,
            color: "bg-indigo-50 text-indigo-600 border-indigo-100",
          },
          {
            label: "Female / Male Ratio",
            value: `${patients.filter((p) => p.gender === "FEMALE").length} F / ${
              patients.filter((p) => p.gender === "MALE").length
            } M`,
            icon: User,
            color: "bg-blue-50 text-blue-600 border-blue-100",
          },
        ].map((stat) => (
          <Card key={stat.label} className={`border ${stat.color}`}>
            <CardContent className="pt-4 pb-3">
              <div className="flex items-center gap-2">
                <stat.icon className={`h-4 w-4 ${stat.color.split(" ")[1]}`} />
                <span className="text-xs text-slate-500">{stat.label}</span>
              </div>
              <p className="text-xl font-bold text-slate-900 mt-1">{stat.value}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Search & Filters */}
      <div className="flex flex-wrap gap-2.5">
        <SearchInput
          placeholder="Search by name, patient ID, phone, or address..."
          value={search}
          onChange={setSearch}
          className="max-w-sm"
        />
        <Select value={genderFilter} onValueChange={setGenderFilter}>
          <SelectTrigger className="w-[150px]">
            <SelectValue placeholder="Gender" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Genders</SelectItem>
            <SelectItem value="MALE">Male</SelectItem>
            <SelectItem value="FEMALE">Female</SelectItem>
            <SelectItem value="OTHER">Other</SelectItem>
          </SelectContent>
        </Select>

        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-[150px]">
            <SelectValue placeholder="Status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Statuses</SelectItem>
            <SelectItem value="ACTIVE">Active</SelectItem>
            <SelectItem value="INACTIVE">Inactive</SelectItem>
            <SelectItem value="ARCHIVED">Archived</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Patient Table */}
      <div className="rounded-xl border border-slate-200 bg-white overflow-hidden shadow-sm">
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent bg-slate-50">
              <TableHead className="w-[260px]">Patient</TableHead>
              <TableHead>Patient ID</TableHead>
              <TableHead>Age / DOB</TableHead>
              <TableHead>Gender</TableHead>
              <TableHead>Contact</TableHead>
              <TableHead>Visits</TableHead>
              <TableHead>Registered</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              Array.from({ length: 5 }).map((_, i) => (
                <TableRow key={i}>
                  {Array.from({ length: 9 }).map((_, j) => (
                    <TableCell key={j}>
                      <div className="h-4 bg-slate-100 animate-pulse rounded" />
                    </TableCell>
                  ))}
                </TableRow>
              ))
            ) : patients.length === 0 ? (
              <TableRow>
                <TableCell colSpan={9} className="text-center py-16">
                  <User className="h-10 w-10 text-slate-200 mx-auto mb-3" />
                  <p className="text-slate-500 font-medium">No patient records found</p>
                  <p className="text-sm text-slate-400 mt-1">
                    {search || genderFilter !== "all" || statusFilter !== "all"
                      ? "No patients match your search criteria."
                      : "Register your first patient to start managing medical records."}
                  </p>
                  {!search && genderFilter === "all" && statusFilter === "all" && (
                    <Button
                      onClick={() => setShowCreateModal(true)}
                      className="mt-4 bg-teal-600 hover:bg-teal-700 text-white gap-1.5"
                    >
                      <Plus className="h-4 w-4" />
                      Register First Patient
                    </Button>
                  )}
                </TableCell>
              </TableRow>
            ) : (
              patients.map((patient) => (
                <TableRow key={patient.id} className="hover:bg-slate-50/60 transition-colors">
                  {/* Name & Address */}
                  <TableCell>
                    <div className="flex items-center gap-3">
                      <Avatar className="h-9 w-9 border border-slate-200 shrink-0">
                        <AvatarFallback className="bg-gradient-to-br from-teal-50 to-emerald-50 text-slate-700 text-xs font-bold">
                          {getInitials(patient.fullName)}
                        </AvatarFallback>
                      </Avatar>
                      <div className="min-w-0">
                        <Link
                          href={`/patients/${patient.id}`}
                          className="text-sm font-semibold text-slate-900 hover:text-teal-700 hover:underline flex items-center gap-1 truncate"
                        >
                          {patient.fullName}
                        </Link>
                        {patient.address && (
                          <p className="text-xs text-slate-400 truncate max-w-[180px]">
                            {patient.address}
                          </p>
                        )}
                      </div>
                    </div>
                  </TableCell>

                  {/* Patient ID */}
                  <TableCell>
                    <code className="text-xs font-mono font-bold bg-slate-50 px-2 py-0.5 rounded border border-slate-200 text-teal-800">
                      {patient.patientId}
                    </code>
                  </TableCell>

                  {/* Age & DOB */}
                  <TableCell>
                    <div className="text-xs">
                      <p className="font-semibold text-slate-800">
                        {calculateAge(patient.dateOfBirth)} yrs
                      </p>
                      <p className="text-slate-400 flex items-center gap-1 mt-0.5">
                        <Calendar className="h-3 w-3" />
                        {formatDate(patient.dateOfBirth)}
                      </p>
                    </div>
                  </TableCell>

                  {/* Gender */}
                  <TableCell>
                    <span className="text-xs font-medium text-slate-700 capitalize">
                      {patient.gender.toLowerCase()}
                    </span>
                  </TableCell>

                  {/* Contact */}
                  <TableCell>
                    <p className="text-xs text-slate-600 flex items-center gap-1 font-mono">
                      <Phone className="h-3 w-3 text-slate-400" />
                      {patient.phone}
                    </p>
                  </TableCell>

                  {/* Visits */}
                  <TableCell>
                    <Badge
                      variant="outline"
                      className="text-xs font-semibold bg-teal-50 text-teal-700 border-teal-200"
                    >
                      {patient._count.visits} visit{patient._count.visits !== 1 ? "s" : ""}
                    </Badge>
                  </TableCell>

                  {/* Registered */}
                  <TableCell>
                    <span className="text-xs text-slate-500">
                      {formatDate(patient.registrationDate)}
                    </span>
                  </TableCell>

                  {/* Status */}
                  <TableCell>
                    <StatusBadge status={patient.status} />
                  </TableCell>

                  {/* Actions */}
                  <TableCell>
                    <div className="flex items-center justify-end gap-1">
                      <Link href={`/patients/${patient.id}`}>
                        <Button
                          size="sm"
                          variant="ghost"
                          className="h-7 w-7 p-0 text-slate-400 hover:text-teal-600 hover:bg-teal-50"
                          title="View Profile & Timeline"
                        >
                          <Eye className="h-3.5 w-3.5" />
                        </Button>
                      </Link>
                      <Button
                        size="sm"
                        variant="ghost"
                        className="h-7 w-7 p-0 text-slate-400 hover:text-blue-600 hover:bg-blue-50"
                        title="Edit Patient Info"
                        onClick={() => openEdit(patient)}
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        className="h-7 w-7 p-0 text-slate-400 hover:text-rose-600 hover:bg-rose-50"
                        title="Delete / Archive Patient"
                        onClick={() => setDeletingPatient(patient)}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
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
        <div className="flex items-center justify-between text-sm text-slate-600">
          <span>
            Showing {Math.min((page - 1) * PAGE_SIZE + 1, total)}–
            {Math.min(page * PAGE_SIZE, total)} of {total} patients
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
            {Array.from({ length: Math.min(totalPages, 5) }, (_, i) => {
              const pageNum =
                totalPages <= 5 ? i + 1 : Math.max(1, Math.min(page - 2, totalPages - 4)) + i;
              return (
                <Button
                  key={pageNum}
                  variant={page === pageNum ? "default" : "outline"}
                  size="sm"
                  onClick={() => setPage(pageNum)}
                  className={`h-8 w-8 p-0 text-xs ${
                    page === pageNum
                      ? "bg-teal-600 border-teal-600 text-white hover:bg-teal-700"
                      : ""
                  }`}
                >
                  {pageNum}
                </Button>
              );
            })}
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

      {/* Patient Create / Edit Modal */}
      <PatientFormModal
        open={showCreateModal || !!editingPatient}
        onOpenChange={(open) => {
          if (!open) {
            setShowCreateModal(false);
            setEditingPatient(null);
          }
        }}
        initialData={editingPatient}
        onSuccess={() => {
          showFeedback(
            "success",
            editingPatient
              ? "Patient details updated successfully."
              : "New patient registered successfully!"
          );
          fetchData();
        }}
      />

      {/* Confirm Delete Dialog */}
      <ConfirmDialog
        open={!!deletingPatient}
        onOpenChange={(open) => {
          if (!open) setDeletingPatient(null);
        }}
        title={`Remove Patient Record: ${deletingPatient?.fullName || ""}`}
        description={
          deletingPatient?._count?.visits && deletingPatient._count.visits > 0
            ? `Cannot delete this patient because they have ${deletingPatient._count.visits} historical clinical encounters. You can edit and mark their status as ARCHIVED instead.`
            : `Are you sure you want to delete patient record '${deletingPatient?.fullName}' (${deletingPatient?.patientId})? This action cannot be undone.`
        }
        confirmLabel={
          deletingPatient?._count?.visits && deletingPatient._count.visits > 0
            ? "Close"
            : "Delete Patient"
        }
        variant="destructive"
        onConfirm={
          deletingPatient?._count?.visits && deletingPatient._count.visits > 0
            ? () => setDeletingPatient(null)
            : handleDelete
        }
        isLoading={isSubmitting}
      />
    </div>
  );
}
