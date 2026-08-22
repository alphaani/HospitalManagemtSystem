export type PermissionCode =
  // Patients
  | "patients.view"
  | "patients.create"
  | "patients.update"
  | "patients.delete"
  // Visits & Consultations
  | "visits.view"
  | "visits.create"
  | "visits.update"
  | "consultation.view"
  | "consultation.create"
  | "consultation.update"
  | "consultation.sign"
  // Laboratory orders
  | "laboratory.view"
  | "laboratory.update"
  | "orders.lab"
  // Radiology orders
  | "radiology.view"
  | "radiology.update"
  | "orders.radiology"
  // Pharmacy
  | "pharmacy.view"
  | "pharmacy.dispense"
  // Prescriptions
  | "prescriptions.view"
  | "prescriptions.create"
  // Billing & Payments
  | "billing.view"
  | "billing.create"
  | "billing.update"
  | "payments.view"
  | "payments.create"
  // Reports
  | "reports.view"
  | "reports.export"
  // Staff & HR
  | "staff.view"
  | "staff.manage"
  // Departments
  | "departments.view"
  | "departments.manage"
  // Hospital settings
  | "hospital.view"
  | "hospital.manage"
  // Audit logs
  | "audit.view"
  // Notifications
  | "notifications.view";

export type SystemRole =
  | "HOSPITAL_ADMIN"
  | "RECEPTIONIST"
  | "DOCTOR"
  | "NURSE"
  | "LAB_TECHNICIAN"
  | "PHARMACIST"
  | "ACCOUNTANT"
  | "CASHIER"
  | "DEPARTMENT_MANAGER";

/** Canonical role-to-permissions mapping */
export const ROLE_PERMISSIONS: Record<SystemRole, PermissionCode[]> = {
  HOSPITAL_ADMIN: [
    "patients.view", "patients.create", "patients.update", "patients.delete",
    "visits.view", "visits.create", "visits.update",
    "consultation.view", "consultation.create", "consultation.update", "consultation.sign",
    "laboratory.view", "laboratory.update", "orders.lab",
    "pharmacy.view", "pharmacy.dispense", "prescriptions.view",
    "radiology.view", "radiology.update", "orders.radiology",
    "prescriptions.view", "prescriptions.create",
    "billing.view", "billing.create", "billing.update",
    "payments.view", "payments.create",
    "reports.view", "reports.export",
    "staff.view", "staff.manage",
    "departments.view", "departments.manage",
    "hospital.view", "hospital.manage",
    "audit.view",
    "notifications.view",
  ],
  RECEPTIONIST: [
    "patients.view", "patients.create", "patients.update",
    "visits.view", "visits.create",
    "billing.view",
    "notifications.view",
  ],
  DOCTOR: [
    "patients.view", "patients.update",
    "visits.view", "visits.create", "visits.update",
    "consultation.view", "consultation.create", "consultation.update", "consultation.sign",
    "orders.lab", "laboratory.view",
    "orders.radiology", "radiology.view",
    "prescriptions.create", "prescriptions.view",
    "pharmacy.view",
    "reports.view",
    "notifications.view",
  ],
  NURSE: [
    "patients.view", "patients.update",
    "visits.view", "visits.update",
    "consultation.view",
    "laboratory.view",
    "pharmacy.view",
    "prescriptions.view",
    "notifications.view",
  ],
  LAB_TECHNICIAN: [
    "patients.view",
    "laboratory.view", "laboratory.update",
    "orders.lab",
    "notifications.view",
  ],
  PHARMACIST: [
    "patients.view",
    "pharmacy.view", "pharmacy.dispense",
    "prescriptions.view",
    "visits.view",
    "notifications.view",
  ],
  ACCOUNTANT: [
    "billing.view", "billing.create", "billing.update",
    "payments.view",
    "reports.view", "reports.export",
    "notifications.view",
  ],
  CASHIER: [
    "billing.view",
    "payments.view", "payments.create",
    "notifications.view",
  ],
  DEPARTMENT_MANAGER: [
    "patients.view",
    "visits.view",
    "consultation.view",
    "staff.view", "staff.manage",
    "departments.view", "departments.manage",
    "reports.view",
    "notifications.view",
  ],
};

export function getRolePermissions(role: SystemRole): PermissionCode[] {
  return ROLE_PERMISSIONS[role] ?? [];
}

export function hasPermission(
  userPermissions: PermissionCode[],
  required: PermissionCode
): boolean {
  return userPermissions.includes(required);
}

export function hasAnyPermission(
  userPermissions: PermissionCode[],
  required: PermissionCode[]
): boolean {
  return required.some((p) => userPermissions.includes(p));
}

export function hasAllPermissions(
  userPermissions: PermissionCode[],
  required: PermissionCode[]
): boolean {
  return required.every((p) => userPermissions.includes(p));
}
