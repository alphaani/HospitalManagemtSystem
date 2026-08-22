"use client";

import React, { useState, useEffect, useCallback } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Card, CardContent } from "@/components/ui/card";
import { StatusBadge } from "@/components/shared/status-badge";
import { Modal } from "@/components/shared/modal";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { SearchInput } from "@/components/shared/search-input";
import {
  Plus, Edit3, UserX, UserCheck, KeyRound, Eye,
  Phone, Mail, Building2, AlertCircle, CheckCircle2,
  Users, ChevronLeft, ChevronRight, Shield,
  UserCog, Stethoscope,
} from "lucide-react";

// ─── Types ────────────────────────────────────────────────────────────────────

interface Department {
  id: string;
  name: string;
}

interface StaffUser {
  id: string;
  email: string;
  systemRole: string;
  status: string;
}

interface StaffMember {
  id: string;
  staffId: string;
  fullName: string;
  phone: string;
  email: string;
  gender: string;
  professionalRole: string;
  status: string;
  profilePhoto: string | null;
  departmentId: string | null;
  department: Department | null;
  user: StaffUser | null;
  _count: { visits: number };
}

interface Feedback {
  type: "success" | "error";
  message: string;
}

// ─── Constants ────────────────────────────────────────────────────────────────

const ROLE_LABELS: Record<string, string> = {
  HOSPITAL_ADMIN: "Hospital Admin",
  DOCTOR: "Physician",
  SURGEON: "Surgeon",
  NURSE: "Registered Nurse",
  LAB_TECHNICIAN: "Lab Technician",
  PHARMACIST: "Pharmacist",
  RADIOLOGIST: "Radiologist",
  ACCOUNTANT: "Accountant",
  CASHIER: "Cashier",
  RECEPTIONIST: "Receptionist",
  DEPARTMENT_MANAGER: "Dept Manager",
  SUPPORT_STAFF: "Support Staff",
};

const ROLE_COLORS: Record<string, string> = {
  HOSPITAL_ADMIN: "bg-purple-100 text-purple-700 border-purple-200",
  DOCTOR: "bg-blue-100 text-blue-700 border-blue-200",
  SURGEON: "bg-blue-100 text-blue-700 border-blue-200",
  NURSE: "bg-teal-100 text-teal-700 border-teal-200",
  LAB_TECHNICIAN: "bg-amber-100 text-amber-700 border-amber-200",
  PHARMACIST: "bg-emerald-100 text-emerald-700 border-emerald-200",
  RADIOLOGIST: "bg-cyan-100 text-cyan-700 border-cyan-200",
  ACCOUNTANT: "bg-indigo-100 text-indigo-700 border-indigo-200",
  CASHIER: "bg-orange-100 text-orange-700 border-orange-200",
  RECEPTIONIST: "bg-sky-100 text-sky-700 border-sky-200",
  DEPARTMENT_MANAGER: "bg-rose-100 text-rose-700 border-rose-200",
  SUPPORT_STAFF: "bg-slate-100 text-slate-700 border-slate-200",
};

const STATUS_OPTIONS = [
  { value: "ACTIVE", label: "Active" },
  { value: "ON_LEAVE", label: "On Leave" },
  { value: "SUSPENDED", label: "Suspended" },
  { value: "TERMINATED", label: "Terminated" },
];

const GENDER_OPTIONS = [
  { value: "MALE", label: "Male" },
  { value: "FEMALE", label: "Female" },
  { value: "OTHER", label: "Other / Prefer not to say" },
];

const PAGE_SIZE = 20;

function getInitials(name: string) {
  return name.split(" ").map((n) => n[0]).slice(0, 2).join("").toUpperCase();
}

// ─── Main Component ───────────────────────────────────────────────────────────

export default function StaffPage() {
  const [staffList, setStaffList] = useState<StaffMember[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [isLoading, setIsLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("all");
  const [deptFilter, setDeptFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Modal states
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [editingStaff, setEditingStaff] = useState<StaffMember | null>(null);
  const [viewingStaff, setViewingStaff] = useState<StaffMember | null>(null);
  const [disablingStaff, setDisablingStaff] = useState<StaffMember | null>(null);
  const [resetPasswordStaff, setResetPasswordStaff] = useState<StaffMember | null>(null);

  // Form state (shared create/edit)
  const [formData, setFormData] = useState({
    staffId: "",
    fullName: "",
    phone: "",
    email: "",
    gender: "MALE",
    professionalRole: "DOCTOR",
    departmentId: "",
    profilePhoto: "",
    status: "ACTIVE",
    createAccount: false,
    accountPassword: "",
  });

  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const fetchData = useCallback(async () => {
    setIsLoading(true);
    try {
      const params = new URLSearchParams({
        page: String(page),
        limit: String(PAGE_SIZE),
        ...(search ? { search } : {}),
        ...(roleFilter !== "all" ? { role: roleFilter } : {}),
        ...(deptFilter !== "all" ? { departmentId: deptFilter } : {}),
        ...(statusFilter !== "all" ? { status: statusFilter } : {}),
      });

      const [staffRes, deptRes] = await Promise.all([
        fetch(`/api/v1/staff?${params}`),
        fetch("/api/v1/departments?limit=200"),
      ]);

      const staffJson = await staffRes.json();
      const deptJson = await deptRes.json();

      if (staffJson.success) {
        setStaffList(staffJson.data);
        setTotal(staffJson.pagination?.total || 0);
      }
      if (deptJson.success) setDepartments(deptJson.data);
    } catch {
      showFeedback("error", "Failed to load staff data");
    } finally {
      setIsLoading(false);
    }
  }, [page, search, roleFilter, deptFilter, statusFilter]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  // Reset to page 1 when filters change
  useEffect(() => {
    setPage(1);
  }, [search, roleFilter, deptFilter, statusFilter]);

  function showFeedback(type: "success" | "error", message: string) {
    setFeedback({ type, message });
    setTimeout(() => setFeedback(null), 5000);
  }

  function resetForm() {
    setFormData({
      staffId: "",
      fullName: "",
      phone: "",
      email: "",
      gender: "MALE",
      professionalRole: "DOCTOR",
      departmentId: "",
      profilePhoto: "",
      status: "ACTIVE",
      createAccount: false,
      accountPassword: "",
    });
  }

  function openCreateModal() {
    resetForm();
    // Auto-suggest Staff ID
    const suggestedId = `STF-${String(total + 1).padStart(3, "0")}`;
    setFormData((prev) => ({ ...prev, staffId: suggestedId }));
    setShowCreateModal(true);
  }

  function openEditModal(staff: StaffMember) {
    setFormData({
      staffId: staff.staffId,
      fullName: staff.fullName,
      phone: staff.phone,
      email: staff.email,
      gender: staff.gender,
      professionalRole: staff.professionalRole,
      departmentId: staff.departmentId || "",
      profilePhoto: staff.profilePhoto || "",
      status: staff.status,
      createAccount: false,
      accountPassword: "",
    });
    setEditingStaff(staff);
  }

  function updateForm(field: string, value: string | boolean) {
    setFormData((prev) => ({ ...prev, [field]: value }));
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setIsSubmitting(true);
    try {
      const res = await fetch("/api/v1/staff", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...formData,
          departmentId: formData.departmentId || null,
          profilePhoto: formData.profilePhoto || null,
          accountPassword: formData.createAccount ? formData.accountPassword : undefined,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        showFeedback("error", json.error?.message || "Failed to create staff member");
        return;
      }
      showFeedback("success", `Staff member ${formData.fullName} (${formData.staffId}) registered successfully!`);
      setShowCreateModal(false);
      await fetchData();
    } catch {
      showFeedback("error", "Network error while creating staff");
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleUpdate(e: React.FormEvent) {
    e.preventDefault();
    if (!editingStaff) return;
    setIsSubmitting(true);
    try {
      const res = await fetch(`/api/v1/staff/${editingStaff.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName: formData.fullName,
          phone: formData.phone,
          email: formData.email,
          gender: formData.gender,
          professionalRole: formData.professionalRole,
          departmentId: formData.departmentId || null,
          profilePhoto: formData.profilePhoto || null,
          status: formData.status,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        showFeedback("error", json.error?.message || "Failed to update staff member");
        return;
      }
      showFeedback("success", `${formData.fullName}'s profile has been updated.`);
      setEditingStaff(null);
      await fetchData();
    } catch {
      showFeedback("error", "Network error while updating staff");
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleToggleStatus() {
    if (!disablingStaff) return;
    setIsSubmitting(true);
    const newStatus = disablingStaff.status === "ACTIVE" ? "SUSPENDED" : "ACTIVE";
    try {
      const res = await fetch(`/api/v1/staff/${disablingStaff.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: newStatus }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        showFeedback("error", json.error?.message || "Failed to update staff status");
        return;
      }
      showFeedback("success",
        `${disablingStaff.fullName} is now ${newStatus === "ACTIVE" ? "re-activated" : "suspended"}.`
      );
      setDisablingStaff(null);
      await fetchData();
    } catch {
      showFeedback("error", "Network error while updating staff status");
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleResetPassword(e: React.FormEvent) {
    e.preventDefault();
    if (!resetPasswordStaff) return;
    if (newPassword !== confirmPassword) {
      showFeedback("error", "Passwords do not match. Please try again.");
      return;
    }
    if (newPassword.length < 8) {
      showFeedback("error", "Password must be at least 8 characters.");
      return;
    }
    setIsSubmitting(true);
    try {
      const res = await fetch(`/api/v1/staff/${resetPasswordStaff.id}/reset-password`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ newPassword }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        showFeedback("error", json.error?.message || "Failed to reset password");
        return;
      }
      showFeedback("success", `Account credentials updated for ${resetPasswordStaff.fullName}.`);
      setResetPasswordStaff(null);
      setNewPassword("");
      setConfirmPassword("");
    } catch {
      showFeedback("error", "Network error while resetting password");
    } finally {
      setIsSubmitting(false);
    }
  }

  const totalPages = Math.ceil(total / PAGE_SIZE);

  // ─── Staff Form (shared create / edit) ────────────────────────────────────

  const StaffFormFields = ({ isCreate }: { isCreate: boolean }) => (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3">
        {isCreate && (
          <div className="space-y-1.5">
            <Label className="text-xs font-semibold text-slate-700">Staff ID *</Label>
            <Input
              value={formData.staffId}
              onChange={(e) => updateForm("staffId", e.target.value)}
              placeholder="STF-001"
              required
            />
          </div>
        )}
        <div className={`space-y-1.5 ${isCreate ? "" : "col-span-2"}`}>
          <Label className="text-xs font-semibold text-slate-700">Full Legal Name *</Label>
          <Input
            value={formData.fullName}
            onChange={(e) => updateForm("fullName", e.target.value)}
            placeholder="Dr. Jane Smith"
            required
          />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <Label className="text-xs font-semibold text-slate-700">Phone Number *</Label>
          <Input
            value={formData.phone}
            onChange={(e) => updateForm("phone", e.target.value)}
            placeholder="+1 555 0100"
            required
          />
        </div>
        <div className="space-y-1.5">
          <Label className="text-xs font-semibold text-slate-700">Email Address *</Label>
          <Input
            type="email"
            value={formData.email}
            onChange={(e) => updateForm("email", e.target.value)}
            placeholder="jane.smith@hospital.org"
            required
          />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <Label className="text-xs font-semibold text-slate-700">Gender</Label>
          <Select value={formData.gender} onValueChange={(v) => updateForm("gender", v)}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>
              {GENDER_OPTIONS.map((g) => (
                <SelectItem key={g.value} value={g.value}>{g.label}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1.5">
          <Label className="text-xs font-semibold text-slate-700">Professional Role *</Label>
          <Select value={formData.professionalRole} onValueChange={(v) => updateForm("professionalRole", v)}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>
              {Object.entries(ROLE_LABELS).map(([val, label]) => (
                <SelectItem key={val} value={val}>{label}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <Label className="text-xs font-semibold text-slate-700">Department Assignment</Label>
          <Select value={formData.departmentId || "none"} onValueChange={(v) => updateForm("departmentId", v === "none" ? "" : v)}>
            <SelectTrigger><SelectValue placeholder="Select department..." /></SelectTrigger>
            <SelectContent>
              <SelectItem value="none">No department</SelectItem>
              {departments.map((d) => (
                <SelectItem key={d.id} value={d.id}>{d.name}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1.5">
          <Label className="text-xs font-semibold text-slate-700">Employment Status</Label>
          <Select value={formData.status} onValueChange={(v) => updateForm("status", v)}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>
              {STATUS_OPTIONS.map((s) => (
                <SelectItem key={s.value} value={s.value}>{s.label}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="space-y-1.5">
        <Label className="text-xs font-semibold text-slate-700">Profile Photo URL</Label>
        <div className="flex gap-2">
          <Input
            value={formData.profilePhoto}
            onChange={(e) => updateForm("profilePhoto", e.target.value)}
            placeholder="https://example.com/photo.jpg"
          />
          {formData.profilePhoto && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={formData.profilePhoto} alt="Preview" className="h-9 w-9 rounded-full object-cover border shrink-0" />
          )}
        </div>
      </div>

      {isCreate && (
        <div className="border-t border-slate-100 pt-3 space-y-2">
          <label className="flex items-center gap-2 cursor-pointer text-sm font-medium text-slate-700">
            <input
              type="checkbox"
              checked={formData.createAccount}
              onChange={(e) => updateForm("createAccount", e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 text-teal-600 focus:ring-teal-500"
            />
            Create login account for this staff member
          </label>
          {formData.createAccount && (
            <div className="space-y-1.5 pl-6">
              <Label className="text-xs font-semibold text-slate-700">Initial Password</Label>
              <Input
                type="password"
                value={formData.accountPassword}
                onChange={(e) => updateForm("accountPassword", e.target.value)}
                placeholder="Min 8 characters"
              />
              <p className="text-[11px] text-slate-400">This staff member will be able to log in to the HMS portal immediately.</p>
            </div>
          )}
        </div>
      )}
    </div>
  );

  return (
    <div className="space-y-6 max-w-[1400px]">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Staff Management</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            {total} staff member{total !== 1 ? "s" : ""} · {departments.length} departments
          </p>
        </div>
        <Button
          onClick={openCreateModal}
          className="bg-teal-600 hover:bg-teal-700 text-white gap-1.5 shadow-sm"
        >
          <Plus className="h-4 w-4" />
          Register Staff Member
        </Button>
      </div>

      {/* Feedback */}
      {feedback && (
        <div className={`flex items-center gap-2.5 p-3.5 rounded-xl border text-sm animate-in fade-in-50 ${feedback.type === "success" ? "bg-emerald-50 border-emerald-200 text-emerald-800" : "bg-rose-50 border-rose-200 text-rose-800"}`}>
          {feedback.type === "success"
            ? <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
            : <AlertCircle className="h-4 w-4 text-rose-600 shrink-0" />}
          <p className="font-medium">{feedback.message}</p>
        </div>
      )}

      {/* Summary Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { label: "Total Staff", value: total, icon: Users, color: "bg-indigo-50 text-indigo-600 border-indigo-100" },
          { label: "Active", value: staffList.filter((s) => s.status === "ACTIVE").length, icon: UserCheck, color: "bg-emerald-50 text-emerald-600 border-emerald-100" },
          { label: "Physicians", value: staffList.filter((s) => s.professionalRole === "DOCTOR" || s.professionalRole === "SURGEON").length, icon: Stethoscope, color: "bg-blue-50 text-blue-600 border-blue-100" },
          { label: "Departments", value: departments.length, icon: Building2, color: "bg-teal-50 text-teal-600 border-teal-100" },
        ].map((stat) => (
          <Card key={stat.label} className={`border ${stat.color}`}>
            <CardContent className="pt-4 pb-3">
              <div className="flex items-center gap-2">
                <stat.icon className={`h-4 w-4 ${stat.color.split(" ")[1]}`} />
                <span className="text-xs text-slate-500">{stat.label}</span>
              </div>
              <p className="text-2xl font-bold text-slate-900 mt-1">{stat.value}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-2">
        <SearchInput
          placeholder="Search by name, ID, phone, or email..."
          value={search}
          onChange={setSearch}
          className="max-w-xs"
        />
        <Select value={roleFilter} onValueChange={setRoleFilter}>
          <SelectTrigger className="w-[180px]">
            <SelectValue placeholder="Filter by role" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Roles</SelectItem>
            {Object.entries(ROLE_LABELS).map(([val, label]) => (
              <SelectItem key={val} value={val}>{label}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={deptFilter} onValueChange={setDeptFilter}>
          <SelectTrigger className="w-[180px]">
            <SelectValue placeholder="Filter by dept" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Departments</SelectItem>
            {departments.map((d) => (
              <SelectItem key={d.id} value={d.id}>{d.name}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-[160px]">
            <SelectValue placeholder="Filter by status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Statuses</SelectItem>
            {STATUS_OPTIONS.map((s) => (
              <SelectItem key={s.value} value={s.value}>{s.label}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {/* Staff Table */}
      <div className="rounded-xl border border-slate-200 bg-white overflow-hidden shadow-sm">
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent bg-slate-50">
              <TableHead className="w-[260px]">Staff Member</TableHead>
              <TableHead>Professional Role</TableHead>
              <TableHead>Department</TableHead>
              <TableHead>Contact</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Portal Access</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              Array.from({ length: 5 }).map((_, i) => (
                <TableRow key={i}>
                  {Array.from({ length: 7 }).map((_, j) => (
                    <TableCell key={j}>
                      <div className="h-4 bg-slate-100 animate-pulse rounded" />
                    </TableCell>
                  ))}
                </TableRow>
              ))
            ) : staffList.length === 0 ? (
              <TableRow>
                <TableCell colSpan={7} className="text-center py-16">
                  <UserCog className="h-10 w-10 text-slate-200 mx-auto mb-3" />
                  <p className="text-slate-500 font-medium">No staff members found</p>
                  <p className="text-sm text-slate-400 mt-1">
                    {search || roleFilter !== "all" || deptFilter !== "all" || statusFilter !== "all"
                      ? "No staff members match your current filters."
                      : "Register your first staff member to get started."}
                  </p>
                </TableCell>
              </TableRow>
            ) : (
              staffList.map((staff) => (
                <TableRow key={staff.id} className="hover:bg-slate-50/50">
                  {/* Name & ID */}
                  <TableCell>
                    <div className="flex items-center gap-3">
                      <Avatar className="h-9 w-9 border border-slate-200 shrink-0">
                        {staff.profilePhoto && <AvatarImage src={staff.profilePhoto} alt={staff.fullName} />}
                        <AvatarFallback className="bg-gradient-to-br from-teal-50 to-indigo-50 text-slate-700 text-xs font-bold">
                          {getInitials(staff.fullName)}
                        </AvatarFallback>
                      </Avatar>
                      <div>
                        <p className="text-sm font-semibold text-slate-800">{staff.fullName}</p>
                        <code className="text-[11px] text-slate-400 bg-slate-50 px-1 py-0.5 rounded border border-slate-100">{staff.staffId}</code>
                      </div>
                    </div>
                  </TableCell>

                  {/* Role */}
                  <TableCell>
                    <span className={`inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-medium ${ROLE_COLORS[staff.professionalRole] || "bg-slate-100 text-slate-700 border-slate-200"}`}>
                      {ROLE_LABELS[staff.professionalRole] || staff.professionalRole}
                    </span>
                  </TableCell>

                  {/* Department */}
                  <TableCell>
                    {staff.department ? (
                      <span className="text-xs font-medium text-slate-700 flex items-center gap-1">
                        <Building2 className="h-3 w-3 text-slate-400" />
                        {staff.department.name}
                      </span>
                    ) : (
                      <span className="text-xs text-slate-400 italic">Unassigned</span>
                    )}
                  </TableCell>

                  {/* Contact */}
                  <TableCell>
                    <div className="space-y-0.5">
                      <p className="text-xs text-slate-600 flex items-center gap-1">
                        <Phone className="h-3 w-3 text-slate-400" />{staff.phone}
                      </p>
                      <p className="text-xs text-slate-400 flex items-center gap-1">
                        <Mail className="h-3 w-3 text-slate-300" />{staff.email}
                      </p>
                    </div>
                  </TableCell>

                  {/* Status */}
                  <TableCell>
                    <StatusBadge status={staff.status} />
                  </TableCell>

                  {/* Portal Access */}
                  <TableCell>
                    {staff.user ? (
                      <div className="space-y-0.5">
                        <Badge variant="outline" className="text-[11px] gap-1 text-teal-700 border-teal-200 bg-teal-50">
                          <Shield className="h-2.5 w-2.5" />
                          {staff.user.systemRole.replace("_", " ")}
                        </Badge>
                        <StatusBadge status={staff.user.status} />
                      </div>
                    ) : (
                      <span className="text-xs text-slate-400 italic">No login account</span>
                    )}
                  </TableCell>

                  {/* Actions */}
                  <TableCell>
                    <div className="flex items-center justify-end gap-1">
                      <Button
                        size="sm" variant="ghost"
                        className="h-7 w-7 p-0 text-slate-400 hover:text-blue-600 hover:bg-blue-50"
                        title="View profile"
                        onClick={() => setViewingStaff(staff)}
                      >
                        <Eye className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        size="sm" variant="ghost"
                        className="h-7 w-7 p-0 text-slate-400 hover:text-teal-600 hover:bg-teal-50"
                        title="Edit staff"
                        onClick={() => openEditModal(staff)}
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        size="sm" variant="ghost"
                        className="h-7 w-7 p-0 text-slate-400 hover:text-amber-600 hover:bg-amber-50"
                        title="Reset account access"
                        onClick={() => {
                          setResetPasswordStaff(staff);
                          setNewPassword("");
                          setConfirmPassword("");
                        }}
                      >
                        <KeyRound className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        size="sm" variant="ghost"
                        className={`h-7 w-7 p-0 ${staff.status === "ACTIVE" ? "text-slate-400 hover:text-rose-600 hover:bg-rose-50" : "text-slate-400 hover:text-emerald-600 hover:bg-emerald-50"}`}
                        title={staff.status === "ACTIVE" ? "Suspend staff" : "Reactivate staff"}
                        onClick={() => setDisablingStaff(staff)}
                      >
                        {staff.status === "ACTIVE" ? <UserX className="h-3.5 w-3.5" /> : <UserCheck className="h-3.5 w-3.5" />}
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
            Showing {Math.min((page - 1) * PAGE_SIZE + 1, total)}–{Math.min(page * PAGE_SIZE, total)} of {total} staff members
          </span>
          <div className="flex items-center gap-1">
            <Button
              variant="outline" size="sm"
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={page === 1}
              className="h-8 w-8 p-0"
            >
              <ChevronLeft className="h-4 w-4" />
            </Button>
            {Array.from({ length: Math.min(totalPages, 5) }, (_, i) => {
              const pageNum = totalPages <= 5 ? i + 1 : Math.max(1, Math.min(page - 2, totalPages - 4)) + i;
              return (
                <Button
                  key={pageNum}
                  variant={page === pageNum ? "default" : "outline"}
                  size="sm"
                  onClick={() => setPage(pageNum)}
                  className={`h-8 w-8 p-0 text-xs ${page === pageNum ? "bg-teal-600 border-teal-600 text-white hover:bg-teal-700" : ""}`}
                >
                  {pageNum}
                </Button>
              );
            })}
            <Button
              variant="outline" size="sm"
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              disabled={page === totalPages}
              className="h-8 w-8 p-0"
            >
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        </div>
      )}

      {/* ── MODALS ── */}

      {/* Create Staff Modal */}
      <Modal
        open={showCreateModal}
        onOpenChange={setShowCreateModal}
        title="Register New Staff Member"
        description="Add a new clinical or administrative staff member to this hospital. All fields marked * are required."
        className="max-w-xl"
      >
        <form onSubmit={handleCreate}>
          <StaffFormFields isCreate />
          <div className="pt-4 flex justify-end gap-2 border-t border-slate-100 mt-4">
            <Button type="button" variant="outline" onClick={() => setShowCreateModal(false)}>Cancel</Button>
            <Button type="submit" disabled={isSubmitting} className="bg-teal-600 hover:bg-teal-700 text-white">
              {isSubmitting ? "Registering..." : "Register Staff Member"}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Edit Staff Modal */}
      <Modal
        open={!!editingStaff}
        onOpenChange={(open) => { if (!open) setEditingStaff(null); }}
        title={`Edit Profile: ${editingStaff?.fullName || ""}`}
        description="Update the staff member's personal details, role assignment, or employment status."
        className="max-w-xl"
      >
        {editingStaff && (
          <form onSubmit={handleUpdate}>
            <StaffFormFields isCreate={false} />
            <div className="pt-4 flex justify-end gap-2 border-t border-slate-100 mt-4">
              <Button type="button" variant="outline" onClick={() => setEditingStaff(null)}>Cancel</Button>
              <Button type="submit" disabled={isSubmitting} className="bg-teal-600 hover:bg-teal-700 text-white">
                {isSubmitting ? "Saving..." : "Save Changes"}
              </Button>
            </div>
          </form>
        )}
      </Modal>

      {/* View Profile Modal */}
      <Modal
        open={!!viewingStaff}
        onOpenChange={(open) => { if (!open) setViewingStaff(null); }}
        title="Staff Profile"
        className="max-w-md"
      >
        {viewingStaff && (
          <div className="space-y-4">
            {/* Avatar & Name */}
            <div className="flex items-center gap-4">
              <Avatar className="h-16 w-16 border-2 border-slate-200 shrink-0">
                {viewingStaff.profilePhoto && <AvatarImage src={viewingStaff.profilePhoto} alt={viewingStaff.fullName} />}
                <AvatarFallback className="bg-gradient-to-br from-teal-50 to-indigo-50 text-slate-700 text-xl font-bold">
                  {getInitials(viewingStaff.fullName)}
                </AvatarFallback>
              </Avatar>
              <div>
                <h2 className="text-lg font-bold text-slate-900">{viewingStaff.fullName}</h2>
                <span className={`inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-medium ${ROLE_COLORS[viewingStaff.professionalRole] || "bg-slate-100 text-slate-700 border-slate-200"}`}>
                  {ROLE_LABELS[viewingStaff.professionalRole] || viewingStaff.professionalRole}
                </span>
              </div>
            </div>

            {/* Details Grid */}
            <div className="grid grid-cols-2 gap-3 text-sm">
              {[
                { label: "Staff ID", value: viewingStaff.staffId },
                { label: "Gender", value: viewingStaff.gender },
                { label: "Phone", value: viewingStaff.phone },
                { label: "Email", value: viewingStaff.email },
                { label: "Department", value: viewingStaff.department?.name || "Unassigned" },
                { label: "Clinical Visits", value: String(viewingStaff._count.visits) },
              ].map(({ label, value }) => (
                <div key={label} className="p-2.5 rounded-lg bg-slate-50 border border-slate-100">
                  <p className="text-[11px] text-slate-400">{label}</p>
                  <p className="font-semibold text-slate-700 text-sm mt-0.5 truncate">{value}</p>
                </div>
              ))}
            </div>

            {/* Status & Portal */}
            <div className="flex gap-3 pt-1">
              <div className="flex-1 p-2.5 rounded-lg bg-slate-50 border border-slate-100">
                <p className="text-[11px] text-slate-400">Employment Status</p>
                <StatusBadge status={viewingStaff.status} />
              </div>
              <div className="flex-1 p-2.5 rounded-lg bg-slate-50 border border-slate-100">
                <p className="text-[11px] text-slate-400">Portal Access</p>
                {viewingStaff.user ? (
                  <Badge variant="outline" className="text-[11px] mt-0.5 gap-1 text-teal-700 border-teal-200">
                    <Shield className="h-2.5 w-2.5" />Active
                  </Badge>
                ) : (
                  <span className="text-xs text-slate-400">No account</span>
                )}
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button variant="outline" size="sm" onClick={() => { setViewingStaff(null); openEditModal(viewingStaff); }}>
                <Edit3 className="h-3.5 w-3.5 mr-1" /> Edit Profile
              </Button>
              <Button variant="outline" size="sm" onClick={() => setViewingStaff(null)}>Close</Button>
            </div>
          </div>
        )}
      </Modal>

      {/* Reset Password Modal */}
      <Modal
        open={!!resetPasswordStaff}
        onOpenChange={(open) => { if (!open) setResetPasswordStaff(null); }}
        title={`Reset Account Access: ${resetPasswordStaff?.fullName || ""}`}
        description="Set a new password for this staff member's HMS portal login. They will use this password on their next login."
        className="max-w-md"
      >
        {resetPasswordStaff && (
          <form onSubmit={handleResetPassword} className="space-y-4 pt-2">
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-slate-700">New Password</Label>
              <Input
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Min 8 characters"
                required
                minLength={8}
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-slate-700">Confirm New Password</Label>
              <Input
                type="password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Repeat password"
                required
              />
            </div>
            {confirmPassword && newPassword !== confirmPassword && (
              <p className="text-xs text-rose-600 flex items-center gap-1">
                <AlertCircle className="h-3.5 w-3.5" />
                Passwords do not match
              </p>
            )}
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => setResetPasswordStaff(null)}>Cancel</Button>
              <Button
                type="submit"
                disabled={isSubmitting || !newPassword || newPassword !== confirmPassword}
                className="bg-amber-600 hover:bg-amber-700 text-white"
              >
                <KeyRound className="h-3.5 w-3.5 mr-1" />
                {isSubmitting ? "Updating..." : "Reset Credentials"}
              </Button>
            </div>
          </form>
        )}
      </Modal>

      {/* Confirm Disable/Enable Staff */}
      <ConfirmDialog
        open={!!disablingStaff}
        onOpenChange={(open) => { if (!open) setDisablingStaff(null); }}
        title={`${disablingStaff?.status === "ACTIVE" ? "Suspend" : "Reactivate"} Staff Member`}
        description={
          disablingStaff?.status === "ACTIVE"
            ? `Suspending ${disablingStaff?.fullName} will immediately revoke their HMS portal access. Their clinical records will be preserved. You can reactivate them at any time.`
            : `Reactivating ${disablingStaff?.fullName} will restore their HMS portal access and allow them to be assigned to clinical encounters.`
        }
        confirmLabel={disablingStaff?.status === "ACTIVE" ? "Suspend Staff Member" : "Reactivate Staff Member"}
        variant={disablingStaff?.status === "ACTIVE" ? "destructive" : "default"}
        onConfirm={handleToggleStatus}
        isLoading={isSubmitting}
      />
    </div>
  );
}
