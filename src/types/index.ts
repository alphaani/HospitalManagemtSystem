export type HospitalStatus = "ACTIVE" | "INACTIVE" | "SUSPENDED";
export type UserStatus = "ACTIVE" | "INACTIVE" | "SUSPENDED" | "PENDING_VERIFICATION";
export type DepartmentStatus = "ACTIVE" | "INACTIVE" | "UNDER_MAINTENANCE";
export type StaffStatus = "ACTIVE" | "ON_LEAVE" | "TERMINATED" | "SUSPENDED";
export type Gender = "MALE" | "FEMALE" | "OTHER";
export type ProfessionalRole =
  | "HOSPITAL_ADMIN"
  | "DOCTOR"
  | "SURGEON"
  | "NURSE"
  | "LAB_TECHNICIAN"
  | "PHARMACIST"
  | "RADIOLOGIST"
  | "ACCOUNTANT"
  | "RECEPTIONIST"
  | "SUPPORT_STAFF";

export type PatientStatus = "ACTIVE" | "INACTIVE" | "ARCHIVED";
export type VisitStatus =
  | "REGISTERED"
  | "TRIAGE"
  | "IN_CONSULTATION"
  | "ADMITTED"
  | "LAB_PENDING"
  | "PHARMACY_PENDING"
  | "DISCHARGED"
  | "CANCELLED";

export interface PaginationParams {
  page?: number;
  limit?: number;
  search?: string;
  sortBy?: string;
  sortOrder?: "asc" | "desc";
}

export interface PaginatedResult<T> {
  data: T[];
  pagination: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
    hasNextPage: boolean;
    hasPrevPage: boolean;
  };
}

export interface HospitalContext {
  hospitalId: string;
  userId?: string;
  userRole?: string;
  userEmail?: string;
}

export interface NavigationItem {
  title: string;
  href: string;
  icon: string;
  badge?: string;
  module?: string;
  category?: "Clinical" | "Administrative" | "Diagnostics & Pharmacy" | "Financial" | "System";
  isImplemented?: boolean;
}
