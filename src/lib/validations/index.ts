import { z } from "zod";

// Common Enums Zod Schemas
export const GenderSchema = z.enum(["MALE", "FEMALE", "OTHER"]);
export const ProfessionalRoleSchema = z.enum([
  "HOSPITAL_ADMIN",
  "DOCTOR",
  "SURGEON",
  "NURSE",
  "LAB_TECHNICIAN",
  "PHARMACIST",
  "RADIOLOGIST",
  "ACCOUNTANT",
  "CASHIER",
  "RECEPTIONIST",
  "DEPARTMENT_MANAGER",
  "SUPPORT_STAFF",
]);

export const StaffStatusSchema = z.enum(["ACTIVE", "ON_LEAVE", "TERMINATED", "SUSPENDED"]);
export const PatientStatusSchema = z.enum(["ACTIVE", "INACTIVE", "ARCHIVED"]);
export const DepartmentStatusSchema = z.enum(["ACTIVE", "INACTIVE", "UNDER_MAINTENANCE"]);
export const VisitStatusSchema = z.enum([
  "WAITING",
  "IN_PROGRESS",
  "COMPLETED",
  "REFERRED",
  "CANCELLED",
  "REGISTERED",
  "TRIAGE",
  "IN_CONSULTATION",
  "ADMITTED",
  "LAB_PENDING",
  "PHARMACY_PENDING",
  "DISCHARGED",
]);

// Hospital Validation Schema
export const BillingSettingsSchema = z.object({
  currency: z.string().default("USD"),
  taxRate: z.number().min(0).max(100).default(0),
  defaultConsultationFee: z.number().min(0).default(50),
  invoicePrefix: z.string().min(1).default("INV-"),
  paymentTerms: z.string().default("Due upon receipt"),
  insuranceAccepted: z.boolean().default(true),
  bankName: z.string().optional(),
  bankAccountNumber: z.string().optional(),
});

export const UpdateHospitalSchema = z.object({
  name: z.string().min(2, "Hospital name must have at least 2 characters"),
  logo: z.string().optional().nullable().or(z.literal("")),
  address: z.string().min(5, "Address is required"),
  phone: z.string().min(6, "Valid contact phone number is required"),
  email: z.string().email("Valid email is required"),
  website: z.string().optional().nullable().or(z.literal("")),
  workingHours: z.string().optional().nullable(),
  services: z.array(z.string()).default([]),
  billingSettings: BillingSettingsSchema.optional().nullable(),
});

export const CreateHospitalSchema = UpdateHospitalSchema;

// Department Validation Schema
export const CreateDepartmentSchema = z.object({
  hospitalId: z.string().min(1, "Hospital ID is required"),
  name: z.string().min(2, "Department name is required"),
  description: z.string().optional().nullable(),
  status: DepartmentStatusSchema.default("ACTIVE"),
  managerId: z.string().optional().nullable(),
  permissions: z.array(z.string()).default([]),
});

export const UpdateDepartmentSchema = z.object({
  name: z.string().min(2, "Department name is required").optional(),
  description: z.string().optional().nullable(),
  status: DepartmentStatusSchema.optional(),
  managerId: z.string().optional().nullable(),
  permissions: z.array(z.string()).optional(),
});

// Staff Validation Schema
export const CreateStaffSchema = z.object({
  hospitalId: z.string().min(1, "Hospital ID is required"),
  staffId: z.string().min(2, "Staff identifier is required (e.g. STF-101)"),
  fullName: z.string().min(2, "Full name is required"),
  phone: z.string().min(6, "Valid phone number is required"),
  email: z.string().email("Valid email is required"),
  gender: GenderSchema,
  professionalRole: ProfessionalRoleSchema,
  departmentId: z.string().optional().nullable(),
  profilePhoto: z.string().optional().nullable(),
  status: StaffStatusSchema.default("ACTIVE"),
  createAccount: z.boolean().default(false),
  accountPassword: z.string().min(8, "Password must be at least 8 characters").optional().or(z.literal("")),
});

export const UpdateStaffSchema = z.object({
  fullName: z.string().min(2, "Full name is required").optional(),
  phone: z.string().min(6, "Valid phone number is required").optional(),
  email: z.string().email("Valid email is required").optional(),
  gender: GenderSchema.optional(),
  professionalRole: ProfessionalRoleSchema.optional(),
  departmentId: z.string().optional().nullable(),
  profilePhoto: z.string().optional().nullable(),
  status: StaffStatusSchema.optional(),
});

export const ResetStaffPasswordSchema = z.object({
  newPassword: z
    .string()
    .min(8, "Password must have at least 8 characters")
    .regex(/[A-Z]/, "Password must contain at least one uppercase letter")
    .regex(/[a-z]/, "Password must contain at least one lowercase letter")
    .regex(/[0-9]/, "Password must contain at least one number")
    .regex(
      /[^A-Za-z0-9]/,
      "Password must contain at least one special character (!@#$%^&*)"
    ),
});

// Patient Validation Schema
export const CreatePatientSchema = z.object({
  hospitalId: z.string().min(1, "Hospital ID is required"),
  patientId: z.string().optional(),
  fullName: z.string().min(2, "Patient full name is required"),
  phone: z.string().min(6, "Valid contact phone number is required"),
  dateOfBirth: z.coerce.date({ required_error: "Date of birth is required" }),
  gender: GenderSchema,
  address: z.string().optional().nullable(),
  emergencyContact: z.string().optional().nullable(),
  medicalHistory: z.string().optional().nullable(),
  status: PatientStatusSchema.default("ACTIVE"),
});

export const UpdatePatientSchema = CreatePatientSchema.partial();

// Visit Validation Schema
export const CreateVisitSchema = z.object({
  hospitalId: z.string().min(1, "Hospital ID is required"),
  patientId: z.string().min(1, "Patient ID is required"),
  departmentId: z.string().optional().nullable(),
  doctorId: z.string().optional().nullable(),
  queueNumber: z.string().optional().nullable(),
  priority: z.enum(["NORMAL", "URGENT", "EMERGENCY"]).default("NORMAL"),
  visitDate: z.coerce.date().default(() => new Date()),
  status: VisitStatusSchema.default("WAITING"),
  complaint: z.string().optional().nullable(),
  symptoms: z.string().optional().nullable(),
  diagnosis: z.string().optional().nullable(),
  treatment: z.string().optional().nullable(),
  prescription: z.string().optional().nullable(),
  notes: z.string().optional().nullable(),
  referralNotes: z.string().optional().nullable(),
  referredDepartmentId: z.string().optional().nullable(),
});

export const UpdateVisitSchema = CreateVisitSchema.partial().extend({
  startedAt: z.coerce.date().optional().nullable(),
  completedAt: z.coerce.date().optional().nullable(),
});

export const StartVisitSchema = z.object({
  doctorId: z.string().optional().nullable(),
});

export const CompleteVisitSchema = z.object({
  diagnosis: z.string().min(1, "Clinical diagnosis is required to complete visit"),
  treatment: z.string().optional().nullable(),
  prescription: z.string().optional().nullable(),
  notes: z.string().optional().nullable(),
});

export const ReferVisitSchema = z.object({
  referredDepartmentId: z.string().min(1, "Target referral department is required"),
  referralNotes: z.string().min(2, "Reason for referral is required"),
  doctorId: z.string().optional().nullable(),
});

export const CancelVisitSchema = z.object({
  notes: z.string().optional().nullable(),
});

// Audit Log Schema
export const CreateAuditLogSchema = z.object({
  hospitalId: z.string().min(1, "Hospital ID is required"),
  userId: z.string().optional().nullable(),
  action: z.string().min(1, "Action is required"),
  entity: z.string().min(1, "Entity name is required"),
  entityId: z.string().optional().nullable(),
  description: z.string().optional().nullable(),
  ipAddress: z.string().optional().nullable(),
  userAgent: z.string().optional().nullable(),
});

// Login Schema — deliberately loose to not reveal which field failed
export const LoginSchema = z.object({
  email: z
    .string()
    .email("Valid email address is required")
    .max(254, "Email address is too long")
    .transform((v) => v.toLowerCase().trim()),
  password: z
    .string()
    .min(6, "Password is required")
    .max(128, "Password is too long"),
  hospitalId: z.string().optional(),
});

// ─────────────────────────────────────────────────────────────────────────────
// Phase 6: Doctor Consultation Schemas
// ─────────────────────────────────────────────────────────────────────────────

export const ConsultationDraftSchema = z.object({
  chiefComplaint: z.string().optional().nullable(),
  symptoms: z.string().optional().nullable(),
  observations: z.string().optional().nullable(),
  diagnosis: z.string().optional().nullable(),
  treatmentPlan: z.string().optional().nullable(),
  notes: z.string().optional().nullable(),
});

export const ConsultationSignOffSchema = z.object({
  chiefComplaint: z.string().min(1, "Chief complaint is required to sign off"),
  symptoms: z.string().optional().nullable(),
  observations: z.string().optional().nullable(),
  diagnosis: z.string().min(1, "Clinical diagnosis is required to sign off"),
  treatmentPlan: z.string().optional().nullable(),
  notes: z.string().optional().nullable(),
});

export const OrderPrioritySchema = z.enum(["ROUTINE", "URGENT", "STAT"]);

export const LabRequestItemSchema = z.object({
  testName: z.string().min(1, "Test name is required"),
  testCode: z.string().optional().nullable(),
  priority: OrderPrioritySchema.default("ROUTINE"),
  clinicalNotes: z.string().optional().nullable(),
});

export const CreateLabRequestsSchema = z.object({
  items: z.array(LabRequestItemSchema).min(1, "At least one lab test must be selected"),
});

export const AcceptLabRequestSchema = z.object({
  technicianNotes: z.string().optional().nullable(),
});

export const CollectLabSampleSchema = z.object({
  sampleType: z.string().min(1, "Sample type (e.g. Blood, Urine, Serum, Stool) is required"),
  sampleNotes: z.string().optional().nullable(),
});

export const ProcessLabTestSchema = z.object({
  technicianNotes: z.string().optional().nullable(),
});

export const CompleteLabTestSchema = z.object({
  result: z.string().min(1, "Diagnostic test findings and result values are required"),
  resultFlag: z.enum(["NORMAL", "ABNORMAL", "CRITICAL"]).default("NORMAL"),
  technicianNotes: z.string().optional().nullable(),
});

export const CancelLabRequestSchema = z.object({
  reason: z.string().min(1, "Reason for laboratory order cancellation is required"),
});

export const RadiologyRequestItemSchema = z.object({
  studyType: z.string().min(1, "Study type is required (e.g. X-RAY, CT, MRI)"),
  bodyPart: z.string().min(1, "Body part / anatomical region is required"),
  clinicalInfo: z.string().optional().nullable(),
  priority: OrderPrioritySchema.default("ROUTINE"),
});

export const CreateRadiologyRequestsSchema = z.object({
  items: z.array(RadiologyRequestItemSchema).min(1, "At least one radiology study must be specified"),
});

export const MedicationRouteSchema = z.enum([
  "ORAL", "IV", "IM", "SC", "TOPICAL", "INHALATION",
  "SUBLINGUAL", "RECTAL", "NASAL", "OPHTHALMIC", "OTIC", "OTHER",
]);

export const PrescriptionItemSchema = z.object({
  drugName: z.string().min(1, "Drug name is required"),
  dosage: z.string().min(1, "Dosage is required (e.g. 500mg)"),
  route: MedicationRouteSchema.default("ORAL"),
  frequency: z.string().min(1, "Dosing frequency is required (e.g. TID, BD)"),
  duration: z.string().min(1, "Treatment duration is required (e.g. 7 days)"),
  quantity: z.string().optional().nullable(),
  instructions: z.string().optional().nullable(),
});

export const CreatePrescriptionSchema = z.object({
  notes: z.string().optional().nullable(),
  items: z.array(PrescriptionItemSchema).min(1, "At least one medication must be prescribed"),
});

export const AcceptPrescriptionSchema = z.object({
  pharmacistNotes: z.string().optional().nullable(),
});

export const DispensePrescriptionItemSchema = z.object({
  itemId: z.string().min(1, "Item ID is required"),
  dispensedQuantity: z.string().min(1, "Dispensed quantity is required"),
  dispensedDrugName: z.string().optional().nullable(),
  batchNumber: z.string().optional().nullable(),
  itemStatus: z.enum(["DISPENSED", "OUT_OF_STOCK"]).default("DISPENSED"),
});

export const DispensePrescriptionSchema = z.object({
  items: z.array(DispensePrescriptionItemSchema).min(1, "At least one medication must be dispensed"),
  pharmacistNotes: z.string().optional().nullable(),
});

export const CancelPrescriptionSchema = z.object({
  reason: z.string().min(1, "Reason for prescription cancellation is required"),
});

// ─── Billing & Invoicing (Phase 9) ──────────────────────────────────────────

export const PaymentMethodSchema = z.enum(["CASH", "CARD", "BANK", "MOBILE_MONEY", "OTHER"]);

export const InvoiceItemInputSchema = z.object({
  serviceName: z.string().min(1, "Service / item name is required"),
  serviceCode: z.string().optional().nullable(),
  quantity: z.number().int().min(1, "Quantity must be at least 1").default(1),
  unitPrice: z.number().min(0, "Unit price cannot be negative"),
  departmentId: z.string().optional().nullable(),
  notes: z.string().optional().nullable(),
});

export const CreateInvoiceSchema = z.object({
  patientId: z.string().min(1, "Patient ID is required"),
  visitId: z.string().optional().nullable(),
  departmentId: z.string().optional().nullable(),
  tax: z.number().min(0).optional().default(0),
  discount: z.number().min(0).optional().default(0),
  notes: z.string().optional().nullable(),
  dueDate: z.string().optional().nullable(),
  items: z.array(InvoiceItemInputSchema).min(1, "At least one billing item is required"),
});

export const RecordPaymentSchema = z.object({
  invoiceId: z.string().min(1, "Invoice ID is required"),
  amount: z.number().positive("Payment amount must be greater than zero"),
  paymentMethod: PaymentMethodSchema.default("CASH"),
  transactionReference: z.string().optional().nullable(),
  notes: z.string().optional().nullable(),
  allowOverpayment: z.boolean().optional().default(false),
});

export const CancelInvoiceSchema = z.object({
  reason: z.string().min(1, "Reason for invoice cancellation is required"),
});
