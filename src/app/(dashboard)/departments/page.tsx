"use client";

import React, { useState, useEffect, useCallback } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { StatusBadge } from "@/components/shared/status-badge";
import { Modal } from "@/components/shared/modal";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { SearchInput } from "@/components/shared/search-input";
import {
  Building2, Users, Stethoscope, User, Plus, Edit3, Trash2,
  PowerOff, Power, Shield, UserCheck, AlertCircle, CheckCircle2,
} from "lucide-react";

// ─── Types ────────────────────────────────────────────────────────────────────

interface StaffMember {
  id: string;
  fullName: string;
  staffId: string;
  professionalRole: string;
}

interface Department {
  id: string;
  name: string;
  description: string | null;
  status: string;
  permissions: string[];
  manager: { id: string; fullName: string; staffId: string; professionalRole: string } | null;
  _count: { staff: number; visits: number };
}

interface Feedback {
  type: "success" | "error";
  message: string;
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

const AVAILABLE_PERMISSIONS = [
  "patients.view", "patients.create", "patients.update",
  "visits.view", "visits.create", "visits.update",
  "laboratory.view", "laboratory.update",
  "pharmacy.view", "pharmacy.update",
  "radiology.view", "radiology.update",
  "billing.view", "billing.create",
  "payments.view", "payments.create",
  "reports.view",
];

const DEPT_STATUS_OPTIONS = [
  { value: "ACTIVE", label: "Active" },
  { value: "INACTIVE", label: "Inactive (Disabled)" },
  { value: "UNDER_MAINTENANCE", label: "Under Maintenance" },
];

function DeptIcon({ name }: { name: string }) {
  const lower = name.toLowerCase();
  if (lower.includes("lab")) return <Stethoscope className="h-4 w-4 text-amber-600" />;
  if (lower.includes("emergency") || lower.includes("trauma")) return <AlertCircle className="h-4 w-4 text-rose-600" />;
  if (lower.includes("pharmacy")) return <Shield className="h-4 w-4 text-emerald-600" />;
  if (lower.includes("surgery") || lower.includes("theatre")) return <UserCheck className="h-4 w-4 text-blue-600" />;
  return <Building2 className="h-4 w-4 text-teal-600" />;
}

function DeptIconBg({ name }: { name: string }) {
  const lower = name.toLowerCase();
  if (lower.includes("lab")) return "bg-amber-50 border border-amber-100";
  if (lower.includes("emergency")) return "bg-rose-50 border border-rose-100";
  if (lower.includes("pharmacy")) return "bg-emerald-50 border border-emerald-100";
  if (lower.includes("surgery") || lower.includes("theatre")) return "bg-blue-50 border border-blue-100";
  return "bg-teal-50 border border-teal-100";
}

// ─── Main Component ───────────────────────────────────────────────────────────

export default function DepartmentsPage() {
  const [departments, setDepartments] = useState<Department[]>([]);
  const [allStaff, setAllStaff] = useState<StaffMember[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Modal states
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [editingDept, setEditingDept] = useState<Department | null>(null);
  const [viewingDept, setViewingDept] = useState<Department | null>(null);
  const [deletingDept, setDeletingDept] = useState<Department | null>(null);
  const [togglingDept, setTogglingDept] = useState<Department | null>(null);

  // Form state
  const [formName, setFormName] = useState("");
  const [formDescription, setFormDescription] = useState("");
  const [formStatus, setFormStatus] = useState("ACTIVE");
  const [formManagerId, setFormManagerId] = useState("");
  const [formPermissions, setFormPermissions] = useState<string[]>([]);

  const fetchData = useCallback(async () => {
    setIsLoading(true);
    try {
      const [deptRes, staffRes] = await Promise.all([
        fetch("/api/v1/departments?limit=200"),
        fetch("/api/v1/staff?limit=500"),
      ]);
      const deptJson = await deptRes.json();
      const staffJson = await staffRes.json();

      if (deptJson.success) setDepartments(deptJson.data as Department[]);
      if (staffJson.success) setAllStaff(staffJson.data as StaffMember[]);
    } catch {
      showFeedback("error", "Failed to load department data");
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  function showFeedback(type: "success" | "error", message: string) {
    setFeedback({ type, message });
    setTimeout(() => setFeedback(null), 4000);
  }

  function openCreateModal() {
    setFormName("");
    setFormDescription("");
    setFormStatus("ACTIVE");
    setFormManagerId("");
    setFormPermissions([]);
    setShowCreateModal(true);
  }

  function openEditModal(dept: Department) {
    setFormName(dept.name);
    setFormDescription(dept.description || "");
    setFormStatus(dept.status);
    setFormManagerId(dept.manager?.id || "");
    setFormPermissions(dept.permissions || []);
    setEditingDept(dept);
  }

  function togglePermission(perm: string) {
    setFormPermissions((prev) =>
      prev.includes(perm) ? prev.filter((p) => p !== perm) : [...prev, perm]
    );
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!formName.trim()) return;
    setIsSubmitting(true);

    try {
      const res = await fetch("/api/v1/departments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: formName.trim(),
          description: formDescription.trim() || null,
          status: formStatus,
          managerId: formManagerId || null,
          permissions: formPermissions,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        showFeedback("error", json.error?.message || "Failed to create department");
        return;
      }
      showFeedback("success", `Department '${formName}' created successfully!`);
      setShowCreateModal(false);
      await fetchData();
    } catch {
      showFeedback("error", "Network error while creating department");
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleUpdate(e: React.FormEvent) {
    e.preventDefault();
    if (!editingDept) return;
    setIsSubmitting(true);

    try {
      const res = await fetch(`/api/v1/departments/${editingDept.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: formName.trim(),
          description: formDescription.trim() || null,
          status: formStatus,
          managerId: formManagerId || null,
          permissions: formPermissions,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        showFeedback("error", json.error?.message || "Failed to update department");
        return;
      }
      showFeedback("success", `Department '${formName}' updated successfully!`);
      setEditingDept(null);
      await fetchData();
    } catch {
      showFeedback("error", "Network error while updating department");
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleDelete() {
    if (!deletingDept) return;
    setIsSubmitting(true);

    try {
      const res = await fetch(`/api/v1/departments/${deletingDept.id}`, { method: "DELETE" });
      const json = await res.json();
      if (!res.ok || !json.success) {
        showFeedback("error", json.error?.message || "Cannot delete department");
        setDeletingDept(null);
        return;
      }
      showFeedback("success", `Department '${deletingDept.name}' was deleted.`);
      setDeletingDept(null);
      await fetchData();
    } catch {
      showFeedback("error", "Network error while deleting department");
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleToggleStatus() {
    if (!togglingDept) return;
    setIsSubmitting(true);
    const newStatus = togglingDept.status === "ACTIVE" ? "INACTIVE" : "ACTIVE";

    try {
      const res = await fetch(`/api/v1/departments/${togglingDept.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: newStatus }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        showFeedback("error", json.error?.message || "Failed to update department status");
        return;
      }
      showFeedback(
        "success",
        `Department '${togglingDept.name}' is now ${newStatus === "ACTIVE" ? "enabled" : "disabled"}.`
      );
      setTogglingDept(null);
      await fetchData();
    } catch {
      showFeedback("error", "Network error while toggling department");
    } finally {
      setIsSubmitting(false);
    }
  }

  // Filtered list
  const filtered = departments.filter((d) => {
    const matchSearch =
      !search || d.name.toLowerCase().includes(search.toLowerCase());
    const matchStatus = statusFilter === "all" || d.status === statusFilter;
    return matchSearch && matchStatus;
  });

  // Department Form (create + edit)
  const DeptForm = ({ onSubmit, title }: { onSubmit: (e: React.FormEvent) => void; title: string }) => (
    <form onSubmit={onSubmit} className="space-y-4 pt-2">
      <div className="space-y-1.5">
        <Label className="text-xs font-semibold text-slate-700">Department Name *</Label>
        <Input
          value={formName}
          onChange={(e) => setFormName(e.target.value)}
          placeholder="e.g. Cardiology, Emergency, Pediatrics..."
          required
        />
      </div>

      <div className="space-y-1.5">
        <Label className="text-xs font-semibold text-slate-700">Description</Label>
        <Textarea
          value={formDescription}
          onChange={(e) => setFormDescription(e.target.value)}
          placeholder="Describe the department's clinical scope and responsibilities..."
          rows={2}
        />
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <Label className="text-xs font-semibold text-slate-700">Status</Label>
          <Select value={formStatus} onValueChange={setFormStatus}>
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {DEPT_STATUS_OPTIONS.map((opt) => (
                <SelectItem key={opt.value} value={opt.value}>{opt.label}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-1.5">
          <Label className="text-xs font-semibold text-slate-700">Department Manager</Label>
          <Select value={formManagerId} onValueChange={setFormManagerId}>
            <SelectTrigger>
              <SelectValue placeholder="Select manager..." />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="none">No manager assigned</SelectItem>
              {allStaff.map((s) => (
                <SelectItem key={s.id} value={s.id}>
                  {s.fullName} · {s.staffId}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Permissions */}
      <div className="space-y-2 pt-1">
        <Label className="text-xs font-semibold text-slate-700 flex items-center gap-1.5">
          <Shield className="h-3.5 w-3.5 text-teal-600" />
          Department Access Permissions
        </Label>
        <div className="flex flex-wrap gap-1.5 max-h-28 overflow-y-auto p-2 border border-slate-200 rounded-lg bg-slate-50">
          {AVAILABLE_PERMISSIONS.map((perm) => (
            <button
              key={perm}
              type="button"
              onClick={() => togglePermission(perm)}
              className={`text-[11px] px-2 py-1 rounded-md border font-mono font-medium transition-all ${
                formPermissions.includes(perm)
                  ? "bg-teal-600 text-white border-teal-600"
                  : "bg-white text-slate-600 border-slate-200 hover:border-teal-300"
              }`}
            >
              {perm}
            </button>
          ))}
        </div>
        <p className="text-[11px] text-slate-400">Click permissions to toggle assignment to this department.</p>
      </div>

      <div className="pt-2 flex justify-end gap-2">
        <Button
          type="button"
          variant="outline"
          onClick={() => {
            setShowCreateModal(false);
            setEditingDept(null);
          }}
        >
          Cancel
        </Button>
        <Button type="submit" disabled={isSubmitting} className="bg-teal-600 hover:bg-teal-700 text-white">
          {isSubmitting ? "Saving..." : title}
        </Button>
      </div>
    </form>
  );

  return (
    <div className="space-y-6 max-w-[1400px]">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Department Management</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            {departments.length} department{departments.length !== 1 ? "s" : ""} · {departments.filter((d) => d.status === "ACTIVE").length} active
          </p>
        </div>
        <Button
          onClick={openCreateModal}
          className="bg-teal-600 hover:bg-teal-700 text-white gap-1.5 shadow-sm"
        >
          <Plus className="h-4 w-4" />
          Create Department
        </Button>
      </div>

      {/* Feedback */}
      {feedback && (
        <div className={`flex items-center gap-2.5 p-3 rounded-xl border text-sm animate-in fade-in-50 ${feedback.type === "success" ? "bg-emerald-50 border-emerald-200 text-emerald-800" : "bg-rose-50 border-rose-200 text-rose-800"}`}>
          {feedback.type === "success"
            ? <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
            : <AlertCircle className="h-4 w-4 text-rose-600 shrink-0" />}
          <p className="font-medium">{feedback.message}</p>
        </div>
      )}

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-3">
        <SearchInput
          placeholder="Search departments by name or description..."
          value={search}
          onChange={setSearch}
          className="max-w-sm"
        />
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-[180px]">
            <SelectValue placeholder="Filter by status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Statuses</SelectItem>
            {DEPT_STATUS_OPTIONS.map((opt) => (
              <SelectItem key={opt.value} value={opt.value}>{opt.label}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {/* Department Grid */}
      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="h-44 bg-slate-100 animate-pulse rounded-xl" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-24 text-center">
          <Building2 className="h-14 w-14 text-slate-200 mb-4" />
          <p className="text-slate-600 font-semibold text-lg">No departments found</p>
          <p className="text-sm text-slate-400 mt-1">
            {search || statusFilter !== "all"
              ? "No departments match your current search or filter."
              : "Create your first department to get started."}
          </p>
          {!search && statusFilter === "all" && (
            <Button onClick={openCreateModal} className="mt-5 bg-teal-600 hover:bg-teal-700 text-white gap-1.5">
              <Plus className="h-4 w-4" />
              Create First Department
            </Button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {filtered.map((dept) => (
            <Card key={dept.id} className="hover:shadow-md transition-all border border-slate-200 group">
              <CardContent className="pt-5 pb-4">
                <div className="flex items-start justify-between gap-2 mb-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className={`flex h-9 w-9 items-center justify-center rounded-xl shrink-0 ${DeptIconBg({ name: dept.name })}`}>
                      <DeptIcon name={dept.name} />
                    </div>
                    <div className="min-w-0">
                      <h3 className="font-semibold text-slate-800 leading-tight text-sm">{dept.name}</h3>
                    </div>
                  </div>
                  <StatusBadge status={dept.status} />
                </div>

                {dept.description && (
                  <p className="text-xs text-slate-500 mb-3 leading-relaxed line-clamp-2 pl-1">{dept.description}</p>
                )}

                <div className="flex items-center gap-4 text-xs text-slate-500 mb-3">
                  <span className="flex items-center gap-1.5">
                    <Users className="h-3.5 w-3.5 text-slate-400" />
                    {dept._count.staff} staff
                  </span>
                  <span className="flex items-center gap-1.5">
                    <Stethoscope className="h-3.5 w-3.5 text-slate-400" />
                    {dept._count.visits} visits
                  </span>
                  {dept.permissions.length > 0 && (
                    <span className="flex items-center gap-1.5">
                      <Shield className="h-3.5 w-3.5 text-teal-400" />
                      {dept.permissions.length} perms
                    </span>
                  )}
                </div>

                {dept.manager && (
                  <div className="flex items-center gap-2 border-t border-slate-100 pt-3 mb-3">
                    <div className="h-6 w-6 rounded-full bg-slate-100 flex items-center justify-center shrink-0">
                      <User className="h-3 w-3 text-slate-500" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-medium text-slate-700 truncate">{dept.manager.fullName}</p>
                      <p className="text-[10px] text-slate-400">Department Manager</p>
                    </div>
                  </div>
                )}

                {/* Action buttons */}
                <div className="flex items-center gap-1.5 pt-2 border-t border-slate-100">
                  <Button
                    size="sm"
                    variant="ghost"
                    className="flex-1 h-7 text-xs gap-1 text-slate-600 hover:text-teal-700 hover:bg-teal-50"
                    onClick={() => openEditModal(dept)}
                  >
                    <Edit3 className="h-3.5 w-3.5" />
                    Edit
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    className="flex-1 h-7 text-xs gap-1 text-slate-600 hover:text-blue-700 hover:bg-blue-50"
                    onClick={() => setViewingDept(dept)}
                  >
                    <Users className="h-3.5 w-3.5" />
                    Staff
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    className={`flex-1 h-7 text-xs gap-1 ${dept.status === "ACTIVE" ? "text-amber-600 hover:bg-amber-50" : "text-emerald-600 hover:bg-emerald-50"}`}
                    onClick={() => setTogglingDept(dept)}
                  >
                    {dept.status === "ACTIVE"
                      ? <><PowerOff className="h-3.5 w-3.5" />Disable</>
                      : <><Power className="h-3.5 w-3.5" />Enable</>}
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    className="h-7 w-7 p-0 text-slate-400 hover:text-rose-600 hover:bg-rose-50"
                    onClick={() => setDeletingDept(dept)}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* ── MODALS ── */}

      {/* Create Modal */}
      <Modal
        open={showCreateModal}
        onOpenChange={setShowCreateModal}
        title="Create New Department"
        description="Add a clinical or operational department to this hospital. Department names must be unique."
        className="max-w-lg"
      >
        <DeptForm onSubmit={handleCreate} title="Create Department" />
      </Modal>

      {/* Edit Modal */}
      <Modal
        open={!!editingDept}
        onOpenChange={(open) => { if (!open) setEditingDept(null); }}
        title={`Edit Department: ${editingDept?.name || ""}`}
        description="Update department details, manager assignment, and access permissions."
        className="max-w-lg"
      >
        {editingDept && <DeptForm onSubmit={handleUpdate} title="Save Changes" />}
      </Modal>

      {/* View Staff Modal */}
      <Modal
        open={!!viewingDept}
        onOpenChange={(open) => { if (!open) setViewingDept(null); }}
        title={`Staff in ${viewingDept?.name || ""}`}
        description={`${viewingDept?._count.staff || 0} staff member(s) currently assigned to this department.`}
        className="max-w-lg"
      >
        {viewingDept && (
          <div className="space-y-3">
            <div className="flex items-center justify-center py-6 flex-col gap-2">
              <div className="h-12 w-12 rounded-full bg-slate-100 flex items-center justify-center">
                <Users className="h-5 w-5 text-slate-400" />
              </div>
              <p className="text-sm font-semibold text-slate-700">
                {viewingDept._count.staff} staff member{viewingDept._count.staff !== 1 ? "s" : ""} assigned
              </p>
              <p className="text-xs text-slate-400 text-center max-w-xs">
                Use the Staff Directory to view detailed staff assignments, manage roles, and update department assignments.
              </p>
            </div>
            <Button
              variant="outline"
              className="w-full"
              onClick={() => {
                setViewingDept(null);
                window.location.href = `/staff?departmentId=${viewingDept.id}`;
              }}
            >
              <Users className="h-3.5 w-3.5 mr-1.5" />
              Open Staff Directory for {viewingDept.name}
            </Button>
          </div>
        )}
      </Modal>

      {/* Confirm Toggle Status */}
      <ConfirmDialog
        open={!!togglingDept}
        onOpenChange={(open) => { if (!open) setTogglingDept(null); }}
        title={`${togglingDept?.status === "ACTIVE" ? "Disable" : "Enable"} Department`}
        description={
          togglingDept?.status === "ACTIVE"
            ? `Disabling '${togglingDept?.name}' will prevent new clinical encounters from being assigned to it. Existing historical records will be preserved.`
            : `Re-enabling '${togglingDept?.name}' will make it available for new clinical encounter assignments.`
        }
        confirmLabel={togglingDept?.status === "ACTIVE" ? "Disable Department" : "Enable Department"}
        variant={togglingDept?.status === "ACTIVE" ? "destructive" : "default"}
        onConfirm={handleToggleStatus}
        isLoading={isSubmitting}
      />

      {/* Confirm Delete */}
      <ConfirmDialog
        open={!!deletingDept}
        onOpenChange={(open) => { if (!open) setDeletingDept(null); }}
        title="Delete Department"
        description={`Permanently delete '${deletingDept?.name}'? This action cannot be undone. Departments with assigned staff or historical clinical encounters cannot be deleted.`}
        confirmLabel="Delete Department"
        variant="destructive"
        onConfirm={handleDelete}
        isLoading={isSubmitting}
      />
    </div>
  );
}
