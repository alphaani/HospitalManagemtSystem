import { prisma } from "@/lib/db";
import { SystemRole } from "@prisma/client";

export interface SearchResultItem {
  id: string;
  category: "PATIENT" | "STAFF" | "VISIT" | "LAB_REQUEST" | "INVOICE" | "PAYMENT";
  title: string;
  subtitle: string;
  meta: string;
  link: string;
  badge?: string;
}

export interface GlobalSearchResults {
  query: string;
  totalResults: number;
  patients: SearchResultItem[];
  staff: SearchResultItem[];
  visits: SearchResultItem[];
  labRequests: SearchResultItem[];
  invoices: SearchResultItem[];
  payments: SearchResultItem[];
}

export interface SearchUserContext {
  userId: string;
  role: SystemRole;
  permissions?: string[];
}

export async function executeGlobalSearch(
  hospitalId: string,
  query: string,
  userContext?: SearchUserContext,
  limitPerCategory = 5
): Promise<GlobalSearchResults> {
  const trimmed = query.trim();
  if (!trimmed) {
    return {
      query: "",
      totalResults: 0,
      patients: [],
      staff: [],
      visits: [],
      labRequests: [],
      invoices: [],
      payments: [],
    };
  }

  const permissions = userContext?.permissions || [];
  const isAdmin = userContext?.role === "HOSPITAL_ADMIN";

  // If no user context is provided, search all authorized hospital records
  const canSearchPatients =
    !userContext ||
    isAdmin ||
    permissions.includes("patients.view") ||
    permissions.includes("patients:read");
  const canSearchStaff =
    !userContext ||
    isAdmin ||
    permissions.includes("staff.view") ||
    permissions.includes("staff.manage") ||
    permissions.includes("hospital.manage") ||
    permissions.includes("staff:read") ||
    permissions.includes("hospital:manage");
  const canSearchVisits =
    !userContext ||
    isAdmin ||
    permissions.includes("visits.view") ||
    permissions.includes("consultation.view") ||
    permissions.includes("visits:read") ||
    permissions.includes("consultation:read");
  const canSearchLabs =
    !userContext ||
    isAdmin ||
    permissions.includes("laboratory.view") ||
    permissions.includes("consultation.view") ||
    permissions.includes("lab:read") ||
    permissions.includes("consultation:read");
  const canSearchBilling =
    !userContext ||
    isAdmin ||
    permissions.includes("billing.view") ||
    permissions.includes("payments.view") ||
    permissions.includes("billing.create") ||
    permissions.includes("billing:read") ||
    permissions.includes("billing:create");

  const searchPromises = [];

  // 1. Search Patients
  if (canSearchPatients) {
    searchPromises.push(
      prisma.patient.findMany({
        where: {
          hospitalId,
          OR: [
            { fullName: { contains: trimmed, mode: "insensitive" } },
            { patientId: { contains: trimmed, mode: "insensitive" } },
            { phone: { contains: trimmed, mode: "insensitive" } },
          ],
        },
        take: limitPerCategory,
        select: {
          id: true,
          patientId: true,
          fullName: true,
          phone: true,
          gender: true,
          dateOfBirth: true,
        },
      }).then((results) =>
        results.map((p) => ({
          id: p.id,
          category: "PATIENT" as const,
          title: p.fullName,
          subtitle: `Patient ID: ${p.patientId} • Phone: ${p.phone || "N/A"}`,
          meta: `${p.gender} • DOB: ${p.dateOfBirth ? new Date(p.dateOfBirth).toLocaleDateString() : "N/A"}`,
          link: `/patients/${p.id}`,
          badge: "Patient",
        }))
      )
    );
  } else {
    searchPromises.push(Promise.resolve([]));
  }

  // 2. Search Staff
  if (canSearchStaff) {
    searchPromises.push(
      prisma.staff.findMany({
        where: {
          hospitalId,
          OR: [
            { fullName: { contains: trimmed, mode: "insensitive" } },
            { staffId: { contains: trimmed, mode: "insensitive" } },
            { email: { contains: trimmed, mode: "insensitive" } },
            { phone: { contains: trimmed, mode: "insensitive" } },
          ],
        },
        take: limitPerCategory,
        select: {
          id: true,
          staffId: true,
          fullName: true,
          professionalRole: true,
          department: { select: { name: true } },
          phone: true,
        },
      }).then((results) =>
        results.map((s) => ({
          id: s.id,
          category: "STAFF" as const,
          title: s.fullName,
          subtitle: `${s.professionalRole.replace("_", " ")} • ID: ${s.staffId}`,
          meta: s.department?.name || "General Roster",
          link: `/staff`,
          badge: "Staff",
        }))
      )
    );
  } else {
    searchPromises.push(Promise.resolve([]));
  }

  // 3. Search Visits
  if (canSearchVisits) {
    searchPromises.push(
      prisma.visit.findMany({
        where: {
          hospitalId,
          OR: [
            { queueNumber: { contains: trimmed, mode: "insensitive" } },
            { complaint: { contains: trimmed, mode: "insensitive" } },
            { diagnosis: { contains: trimmed, mode: "insensitive" } },
            { patient: { fullName: { contains: trimmed, mode: "insensitive" } } },
          ],
        },
        take: limitPerCategory,
        select: {
          id: true,
          queueNumber: true,
          visitDate: true,
          status: true,
          complaint: true,
          diagnosis: true,
          patient: { select: { id: true, fullName: true, patientId: true } },
          department: { select: { name: true } },
        },
      }).then((results) =>
        results.map((v) => ({
          id: v.id,
          category: "VISIT" as const,
          title: `Visit ${v.queueNumber || ""} — ${v.patient.fullName}`,
          subtitle: `Dept: ${v.department?.name || "OPD"} • Status: ${v.status}`,
          meta: v.complaint || v.diagnosis || "Clinical encounter",
          link: `/visits`,
          badge: v.status,
        }))
      )
    );
  } else {
    searchPromises.push(Promise.resolve([]));
  }

  // 4. Search Laboratory Requests
  if (canSearchLabs) {
    searchPromises.push(
      prisma.labRequest.findMany({
        where: {
          hospitalId,
          OR: [
            { testName: { contains: trimmed, mode: "insensitive" } },
            { testCode: { contains: trimmed, mode: "insensitive" } },
            { clinicalNotes: { contains: trimmed, mode: "insensitive" } },
            { result: { contains: trimmed, mode: "insensitive" } },
            { patient: { fullName: { contains: trimmed, mode: "insensitive" } } },
          ],
        },
        take: limitPerCategory,
        select: {
          id: true,
          testName: true,
          testCode: true,
          status: true,
          resultFlag: true,
          patient: { select: { fullName: true, patientId: true } },
        },
      }).then((results) =>
        results.map((l) => ({
          id: l.id,
          category: "LAB_REQUEST" as const,
          title: `${l.testName} (${l.testCode || "LAB"})`,
          subtitle: `Patient: ${l.patient.fullName} (${l.patient.patientId})`,
          meta: `Status: ${l.status} • Flag: ${l.resultFlag || "NORMAL"}`,
          link: `/laboratory`,
          badge: l.status,
        }))
      )
    );
  } else {
    searchPromises.push(Promise.resolve([]));
  }

  // 5. Search Invoices
  if (canSearchBilling) {
    searchPromises.push(
      prisma.invoice.findMany({
        where: {
          hospitalId,
          OR: [
            { invoiceNumber: { contains: trimmed, mode: "insensitive" } },
            { patient: { fullName: { contains: trimmed, mode: "insensitive" } } },
            { patient: { patientId: { contains: trimmed, mode: "insensitive" } } },
          ],
        },
        take: limitPerCategory,
        select: {
          id: true,
          invoiceNumber: true,
          status: true,
          totalAmount: true,
          outstandingBalance: true,
          patient: { select: { fullName: true, patientId: true } },
        },
      }).then((results) =>
        results.map((inv) => ({
          id: inv.id,
          category: "INVOICE" as const,
          title: `Invoice ${inv.invoiceNumber}`,
          subtitle: `Patient: ${inv.patient.fullName} (${inv.patient.patientId})`,
          meta: `Total: $${inv.totalAmount.toFixed(2)} • Due: $${inv.outstandingBalance.toFixed(2)}`,
          link: `/billing`,
          badge: inv.status,
        }))
      )
    );
  } else {
    searchPromises.push(Promise.resolve([]));
  }

  // 6. Search Payments & Receipts
  if (canSearchBilling) {
    searchPromises.push(
      prisma.payment.findMany({
        where: {
          hospitalId,
          OR: [
            { receiptNumber: { contains: trimmed, mode: "insensitive" } },
            { transactionReference: { contains: trimmed, mode: "insensitive" } },
            { patient: { fullName: { contains: trimmed, mode: "insensitive" } } },
          ],
        },
        take: limitPerCategory,
        select: {
          id: true,
          receiptNumber: true,
          amount: true,
          paymentMethod: true,
          transactionReference: true,
          patient: { select: { fullName: true, patientId: true } },
        },
      }).then((results) =>
        results.map((p) => ({
          id: p.id,
          category: "PAYMENT" as const,
          title: `Receipt ${p.receiptNumber}`,
          subtitle: `Patient: ${p.patient.fullName} • Method: ${p.paymentMethod}`,
          meta: `Paid: $${p.amount.toFixed(2)}${p.transactionReference ? ` • Ref: ${p.transactionReference}` : ""}`,
          link: `/payments`,
          badge: "Paid",
        }))
      )
    );
  } else {
    searchPromises.push(Promise.resolve([]));
  }

  const [patients, staff, visits, labRequests, invoices, payments] = await Promise.all(searchPromises);

  const totalResults =
    patients.length + staff.length + visits.length + labRequests.length + invoices.length + payments.length;

  return {
    query: trimmed,
    totalResults,
    patients,
    staff,
    visits,
    labRequests,
    invoices,
    payments,
  };
}
