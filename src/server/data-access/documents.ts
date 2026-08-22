import { prisma } from "@/lib/db";
import { NotFoundError } from "@/lib/errors";
import { validateTenantOwnership } from "./tenant-validator";

export interface HospitalBranding {
  id: string;
  name: string;
  logo: string | null;
  address: string;
  phone: string;
  email: string;
  website: string | null;
  workingHours: string | null;
}

async function getHospitalBranding(hospitalId: string): Promise<HospitalBranding> {
  const hospital = await prisma.hospital.findUnique({
    where: { id: hospitalId },
    select: {
      id: true,
      name: true,
      logo: true,
      address: true,
      phone: true,
      email: true,
      website: true,
      workingHours: true,
    },
  });
  if (!hospital) throw new NotFoundError("Hospital");
  return hospital;
}

// ─── 1. Payment Receipt Document Data ─────────────────────────────────────────

export async function getReceiptDocumentData(hospitalId: string, paymentId: string) {
  const hospital = await getHospitalBranding(hospitalId);

  const payment = await prisma.payment.findUnique({
    where: { id: paymentId },
    include: {
      patient: true,
      receivedBy: { select: { id: true, staffId: true, fullName: true, professionalRole: true } },
      invoice: {
        include: {
          items: true,
          department: { select: { id: true, name: true } },
        },
      },
    },
  });

  if (!payment) throw new NotFoundError("Payment record");
  validateTenantOwnership(payment, hospitalId, "Payment receipt");

  return {
    documentType: "PAYMENT_RECEIPT" as const,
    title: `Payment Receipt #${payment.receiptNumber}`,
    generatedAt: new Date().toISOString(),
    hospital,
    receiptNumber: payment.receiptNumber,
    paymentDate: payment.paymentDate,
    amount: payment.amount,
    paymentMethod: payment.paymentMethod,
    transactionReference: payment.transactionReference,
    notes: payment.notes,
    cashier: {
      name: payment.receivedBy.fullName,
      staffId: payment.receivedBy.staffId,
      role: payment.receivedBy.professionalRole,
    },
    patient: {
      id: payment.patient.id,
      patientId: payment.patient.patientId,
      fullName: payment.patient.fullName,
      phone: payment.patient.phone,
      gender: payment.patient.gender,
      dateOfBirth: payment.patient.dateOfBirth,
      address: payment.patient.address,
    },
    invoice: {
      id: payment.invoice.id,
      invoiceNumber: payment.invoice.invoiceNumber,
      totalAmount: payment.invoice.totalAmount,
      paidAmount: payment.invoice.paidAmount,
      outstandingBalance: payment.invoice.outstandingBalance,
      status: payment.invoice.status,
      services: payment.invoice.items.map((it) => ({
        id: it.id,
        serviceName: it.serviceName,
        quantity: it.quantity,
        unitPrice: it.unitPrice,
        totalPrice: it.totalPrice,
      })),
    },
  };
}

// ─── 2. Invoice Document Data ─────────────────────────────────────────────────

export async function getInvoiceDocumentData(hospitalId: string, invoiceId: string) {
  const hospital = await getHospitalBranding(hospitalId);

  const invoice = await prisma.invoice.findUnique({
    where: { id: invoiceId },
    include: {
      patient: true,
      department: { select: { id: true, name: true } },
      createdBy: { select: { id: true, staffId: true, fullName: true, professionalRole: true } },
      items: {
        include: { department: { select: { name: true } } },
      },
      payments: {
        include: { receivedBy: { select: { fullName: true } } },
        orderBy: { paymentDate: "desc" },
      },
    },
  });

  if (!invoice) throw new NotFoundError("Invoice");
  validateTenantOwnership(invoice, hospitalId, "Invoice");

  return {
    documentType: "INVOICE" as const,
    title: `Medical Invoice #${invoice.invoiceNumber}`,
    generatedAt: new Date().toISOString(),
    hospital,
    invoiceNumber: invoice.invoiceNumber,
    status: invoice.status,
    createdAt: invoice.createdAt,
    dueDate: invoice.dueDate,
    subtotal: invoice.subtotal,
    tax: invoice.tax,
    discount: invoice.discount,
    totalAmount: invoice.totalAmount,
    paidAmount: invoice.paidAmount,
    outstandingBalance: invoice.outstandingBalance,
    notes: invoice.notes,
    department: invoice.department?.name || "General Hospital Services",
    billedBy: {
      name: invoice.createdBy.fullName,
      staffId: invoice.createdBy.staffId,
      role: invoice.createdBy.professionalRole,
    },
    patient: {
      id: invoice.patient.id,
      patientId: invoice.patient.patientId,
      fullName: invoice.patient.fullName,
      phone: invoice.patient.phone,
      gender: invoice.patient.gender,
      dateOfBirth: invoice.patient.dateOfBirth,
      address: invoice.patient.address,
    },
    items: invoice.items.map((it) => ({
      id: it.id,
      serviceName: it.serviceName,
      serviceCode: it.serviceCode,
      departmentName: it.department?.name,
      quantity: it.quantity,
      unitPrice: it.unitPrice,
      totalPrice: it.totalPrice,
    })),
    payments: invoice.payments.map((p) => ({
      id: p.id,
      receiptNumber: p.receiptNumber,
      amount: p.amount,
      paymentMethod: p.paymentMethod,
      paymentDate: p.paymentDate,
      receivedBy: p.receivedBy.fullName,
    })),
  };
}

// ─── 3. Patient Statement Document Data ───────────────────────────────────────

export async function getPatientStatementDocumentData(hospitalId: string, patientId: string) {
  const hospital = await getHospitalBranding(hospitalId);

  const patient = await prisma.patient.findUnique({
    where: { id: patientId },
    include: {
      visits: {
        include: {
          doctor: { select: { fullName: true, professionalRole: true } },
          department: { select: { name: true } },
        },
        orderBy: { visitDate: "desc" },
      },
      labRequests: {
        include: {
          requestedBy: { select: { fullName: true } },
          technician: { select: { fullName: true } },
        },
        orderBy: { createdAt: "desc" },
      },
      prescriptions: {
        include: {
          prescribedBy: { select: { fullName: true } },
          items: true,
        },
        orderBy: { createdAt: "desc" },
      },
      invoices: {
        include: { items: true },
        orderBy: { createdAt: "desc" },
      },
      payments: {
        include: { receivedBy: { select: { fullName: true } } },
        orderBy: { paymentDate: "desc" },
      },
    },
  });

  if (!patient) throw new NotFoundError("Patient");
  validateTenantOwnership(patient, hospitalId, "Patient statement");

  const totalInvoiced = patient.invoices
    .filter((i) => i.status !== "CANCELLED")
    .reduce((sum, i) => sum + i.totalAmount, 0);
  const totalPaid = patient.payments.reduce((sum, p) => sum + p.amount, 0);
  const totalOutstanding = patient.invoices
    .filter((i) => i.status !== "CANCELLED")
    .reduce((sum, i) => sum + i.outstandingBalance, 0);

  return {
    documentType: "PATIENT_STATEMENT" as const,
    title: `Comprehensive Patient Statement — ${patient.fullName}`,
    generatedAt: new Date().toISOString(),
    hospital,
    patient: {
      id: patient.id,
      patientId: patient.patientId,
      fullName: patient.fullName,
      gender: patient.gender,
      dateOfBirth: patient.dateOfBirth,
      phone: patient.phone,
      address: patient.address,
      emergencyContact: patient.emergencyContact,
      medicalHistory: patient.medicalHistory,
      registrationDate: patient.registrationDate,
    },
    financialSummary: {
      totalInvoiced,
      totalPaid,
      totalOutstanding,
      invoiceCount: patient.invoices.length,
      paymentCount: patient.payments.length,
    },
    visits: patient.visits.map((v) => ({
      id: v.id,
      visitDate: v.visitDate,
      queueNumber: v.queueNumber,
      status: v.status,
      doctorName: v.doctor?.fullName,
      departmentName: v.department?.name,
      complaint: v.complaint,
      diagnosis: v.diagnosis,
      treatment: v.treatment,
    })),
    labTests: patient.labRequests.map((l) => ({
      id: l.id,
      testName: l.testName,
      status: l.status,
      sampleType: l.sampleType,
      result: l.result,
      resultFlag: l.resultFlag,
      technicianNotes: l.technicianNotes,
      completedAt: l.completedAt,
      requestedBy: l.requestedBy.fullName,
    })),
    prescriptions: patient.prescriptions.map((rx) => ({
      id: rx.id,
      status: rx.status,
      createdAt: rx.createdAt,
      prescribedBy: rx.prescribedBy.fullName,
      items: rx.items.map((it) => ({
        drugName: it.drugName,
        dosage: it.dosage,
        frequency: it.frequency,
        duration: it.duration,
        dispensedQuantity: it.dispensedQuantity,
        itemStatus: it.itemStatus,
      })),
    })),
    invoices: patient.invoices.map((i) => ({
      id: i.id,
      invoiceNumber: i.invoiceNumber,
      status: i.status,
      createdAt: i.createdAt,
      totalAmount: i.totalAmount,
      paidAmount: i.paidAmount,
      outstandingBalance: i.outstandingBalance,
      items: i.items.map((it) => ({
        serviceName: it.serviceName,
        quantity: it.quantity,
        unitPrice: it.unitPrice,
        totalPrice: it.totalPrice,
      })),
    })),
    payments: patient.payments.map((p) => ({
      id: p.id,
      receiptNumber: p.receiptNumber,
      amount: p.amount,
      paymentMethod: p.paymentMethod,
      transactionReference: p.transactionReference,
      paymentDate: p.paymentDate,
      cashier: p.receivedBy.fullName,
    })),
  };
}

// ─── 4. Medical History Document Data ─────────────────────────────────────────

export async function getMedicalHistoryDocumentData(hospitalId: string, patientId: string) {
  const hospital = await getHospitalBranding(hospitalId);

  const patient = await prisma.patient.findUnique({
    where: { id: patientId },
    include: {
      visits: {
        include: {
          doctor: { select: { fullName: true, professionalRole: true } },
          department: { select: { name: true } },
          consultation: true,
        },
        orderBy: { visitDate: "desc" },
      },
      labRequests: {
        where: { status: "COMPLETED" },
        include: {
          requestedBy: { select: { fullName: true } },
          technician: { select: { fullName: true } },
        },
        orderBy: { completedAt: "desc" },
      },
      prescriptions: {
        include: {
          prescribedBy: { select: { fullName: true } },
          dispensedBy: { select: { fullName: true } },
          items: true,
        },
        orderBy: { createdAt: "desc" },
      },
    },
  });

  if (!patient) throw new NotFoundError("Patient");
  validateTenantOwnership(patient, hospitalId, "Medical history");

  return {
    documentType: "MEDICAL_HISTORY" as const,
    title: `Official Medical Health Record — ${patient.fullName}`,
    generatedAt: new Date().toISOString(),
    hospital,
    patient: {
      id: patient.id,
      patientId: patient.patientId,
      fullName: patient.fullName,
      gender: patient.gender,
      dateOfBirth: patient.dateOfBirth,
      phone: patient.phone,
      address: patient.address,
      emergencyContact: patient.emergencyContact,
      medicalHistory: patient.medicalHistory,
      registrationDate: patient.registrationDate,
    },
    clinicalEncounters: patient.visits.map((v) => ({
      id: v.id,
      visitDate: v.visitDate,
      doctor: v.doctor ? `${v.doctor.professionalRole} ${v.doctor.fullName}` : "Duty Doctor",
      department: v.department?.name || "General OPD",
      chiefComplaint: v.complaint || v.consultation?.chiefComplaint,
      symptoms: v.symptoms || v.consultation?.symptoms,
      observations: v.consultation?.observations,
      diagnosis: v.diagnosis || v.consultation?.diagnosis,
      treatment: v.treatment || v.consultation?.treatmentPlan,
      notes: v.notes || v.consultation?.notes,
    })),
    laboratoryReports: patient.labRequests.map((l) => ({
      id: l.id,
      testName: l.testName,
      sampleType: l.sampleType,
      result: l.result,
      resultFlag: l.resultFlag,
      technicianNotes: l.technicianNotes,
      completedAt: l.completedAt,
      requestedBy: l.requestedBy.fullName,
      verifiedBy: l.technician?.fullName || "Laboratory Analyst",
    })),
    medicationRegimens: patient.prescriptions.map((rx) => ({
      id: rx.id,
      status: rx.status,
      prescribedAt: rx.createdAt,
      dispensedAt: rx.dispensedAt,
      prescribedBy: rx.prescribedBy.fullName,
      dispensedBy: rx.dispensedBy?.fullName,
      items: rx.items.map((it) => ({
        drugName: it.drugName,
        dosage: it.dosage,
        frequency: it.frequency,
        duration: it.duration,
        quantity: it.quantity,
        instructions: it.instructions,
        dispensedQuantity: it.dispensedQuantity,
      })),
    })),
  };
}

// ─── 5. Laboratory Report Document Data ───────────────────────────────────────

export async function getLaboratoryReportDocumentData(hospitalId: string, labRequestId: string) {
  const hospital = await getHospitalBranding(hospitalId);

  const labRequest = await prisma.labRequest.findUnique({
    where: { id: labRequestId },
    include: {
      patient: true,
      requestedBy: {
        select: { id: true, staffId: true, fullName: true, professionalRole: true, department: { select: { name: true } } },
      },
      technician: {
        select: { id: true, staffId: true, fullName: true, professionalRole: true },
      },
      consultation: { select: { id: true, diagnosis: true } },
    },
  });

  if (!labRequest) throw new NotFoundError("Laboratory request");
  validateTenantOwnership(labRequest, hospitalId, "Laboratory report");

  return {
    documentType: "LABORATORY_REPORT" as const,
    title: `Diagnostic Pathology Report — ${labRequest.testName}`,
    generatedAt: new Date().toISOString(),
    hospital,
    reportNumber: `LAB-${labRequest.id.slice(-6).toUpperCase()}`,
    testName: labRequest.testName,
    testCode: labRequest.testCode,
    status: labRequest.status,
    priority: labRequest.priority,
    clinicalNotes: labRequest.clinicalNotes,
    sampleType: labRequest.sampleType,
    sampleCollectedAt: labRequest.sampleCollectedAt,
    sampleNotes: labRequest.sampleNotes,
    result: labRequest.result,
    resultFlag: labRequest.resultFlag || "NORMAL",
    technicianNotes: labRequest.technicianNotes,
    acceptedAt: labRequest.acceptedAt,
    processedAt: labRequest.processedAt,
    completedAt: labRequest.completedAt,
    orderingDoctor: {
      name: labRequest.requestedBy.fullName,
      staffId: labRequest.requestedBy.staffId,
      role: labRequest.requestedBy.professionalRole,
      department: labRequest.requestedBy.department?.name,
    },
    technician: labRequest.technician
      ? {
          name: labRequest.technician.fullName,
          staffId: labRequest.technician.staffId,
          role: labRequest.technician.professionalRole,
        }
      : null,
    patient: {
      id: labRequest.patient.id,
      patientId: labRequest.patient.patientId,
      fullName: labRequest.patient.fullName,
      gender: labRequest.patient.gender,
      dateOfBirth: labRequest.patient.dateOfBirth,
      phone: labRequest.patient.phone,
    },
  };
}

// ─── 6. Payment Revenue Report Document Data ──────────────────────────────────

export async function getPaymentReportDocumentData(
  hospitalId: string,
  params: { from?: string; to?: string; paymentMethod?: string } = {}
) {
  const hospital = await getHospitalBranding(hospitalId);

  const where = {
    hospitalId,
    ...(params.paymentMethod && params.paymentMethod !== "ALL" ? { paymentMethod: params.paymentMethod as import("@prisma/client").PaymentMethod } : {}),
    ...(params.from || params.to
      ? {
          paymentDate: {
            ...(params.from ? { gte: new Date(params.from) } : {}),
            ...(params.to ? { lte: new Date(params.to) } : {}),
          },
        }
      : {}),
  };

  const payments = await prisma.payment.findMany({
    where,
    orderBy: { paymentDate: "desc" },
    include: {
      patient: { select: { fullName: true, patientId: true, phone: true } },
      invoice: { select: { invoiceNumber: true, totalAmount: true } },
      receivedBy: { select: { fullName: true, staffId: true } },
    },
  });

  const totalAmount = payments.reduce((sum, p) => sum + p.amount, 0);

  const methodBreakdown = payments.reduce((acc, curr) => {
    acc[curr.paymentMethod] = (acc[curr.paymentMethod] || 0) + curr.amount;
    return acc;
  }, {} as Record<string, number>);

  return {
    documentType: "PAYMENT_REPORT" as const,
    title: "Hospital Revenue & Payment Receipts Report",
    generatedAt: new Date().toISOString(),
    hospital,
    period: {
      from: params.from || "All Time",
      to: params.to || "Present",
      paymentMethod: params.paymentMethod || "ALL",
    },
    summary: {
      totalCollected: totalAmount,
      transactionCount: payments.length,
      methodBreakdown,
    },
    transactions: payments.map((p) => ({
      id: p.id,
      receiptNumber: p.receiptNumber,
      paymentDate: p.paymentDate,
      patientName: p.patient.fullName,
      patientId: p.patient.patientId,
      invoiceNumber: p.invoice.invoiceNumber,
      paymentMethod: p.paymentMethod,
      transactionReference: p.transactionReference,
      amount: p.amount,
      cashierName: p.receivedBy.fullName,
    })),
  };
}

// ─── 7. Debt & Accounts Receivable Report Document Data ────────────────────────

export async function getDebtReportDocumentData(
  hospitalId: string,
  params: { departmentId?: string } = {}
) {
  const hospital = await getHospitalBranding(hospitalId);

  const unsettledInvoices = await prisma.invoice.findMany({
    where: {
      hospitalId,
      status: { in: ["PENDING", "PARTIALLY_PAID"] },
      outstandingBalance: { gt: 0 },
      ...(params.departmentId && params.departmentId !== "ALL" ? { departmentId: params.departmentId } : {}),
    },
    orderBy: { createdAt: "asc" },
    include: {
      patient: { select: { fullName: true, patientId: true, phone: true } },
      department: { select: { name: true } },
      items: { select: { serviceName: true, totalPrice: true } },
    },
  });

  const totalOutstanding = unsettledInvoices.reduce((sum, i) => sum + i.outstandingBalance, 0);
  const totalInvoiced = unsettledInvoices.reduce((sum, i) => sum + i.totalAmount, 0);
  const totalPaid = unsettledInvoices.reduce((sum, i) => sum + i.paidAmount, 0);

  return {
    documentType: "DEBT_REPORT" as const,
    title: "Accounts Receivable & Patient Debt Aging Report",
    generatedAt: new Date().toISOString(),
    hospital,
    summary: {
      totalOutstanding,
      totalInvoiced,
      totalPaid,
      unsettledInvoiceCount: unsettledInvoices.length,
    },
    unsettledInvoices: unsettledInvoices.map((inv) => ({
      id: inv.id,
      invoiceNumber: inv.invoiceNumber,
      createdAt: inv.createdAt,
      dueDate: inv.dueDate,
      status: inv.status,
      patientName: inv.patient.fullName,
      patientId: inv.patient.patientId,
      patientPhone: inv.patient.phone,
      departmentName: inv.department?.name || "General",
      totalAmount: inv.totalAmount,
      paidAmount: inv.paidAmount,
      outstandingBalance: inv.outstandingBalance,
      servicesSummary: inv.items.map((it) => it.serviceName).join(", "),
    })),
  };
}

// ─── 8. Hospital Operational Summary Report Document Data ─────────────────────

export async function getHospitalReportDocumentData(hospitalId: string) {
  const hospital = await getHospitalBranding(hospitalId);

  const [
    patientCount,
    visitCount,
    consultationCount,
    labCount,
    prescriptionCount,
    invoiceCount,
    financialAggregates,
    departments,
    staffMembers,
  ] = await Promise.all([
    prisma.patient.count({ where: { hospitalId } }),
    prisma.visit.count({ where: { hospitalId } }),
    prisma.consultation.count({ where: { hospitalId } }),
    prisma.labRequest.count({ where: { hospitalId } }),
    prisma.prescription.count({ where: { hospitalId } }),
    prisma.invoice.count({ where: { hospitalId } }),
    prisma.invoice.aggregate({
      where: { hospitalId, status: { not: "CANCELLED" } },
      _sum: { totalAmount: true, paidAmount: true, outstandingBalance: true },
    }),
    prisma.department.findMany({
      where: { hospitalId },
      include: {
        _count: { select: { staff: true, visits: true } },
      },
    }),
    prisma.staff.groupBy({
      by: ["professionalRole"],
      where: { hospitalId },
      _count: { id: true },
    }),
  ]);

  return {
    documentType: "HOSPITAL_REPORT" as const,
    title: "Executive Hospital Operational & Clinical Returns Summary",
    generatedAt: new Date().toISOString(),
    hospital,
    operationalMetrics: {
      totalRegisteredPatients: patientCount,
      totalClinicalEncounters: visitCount,
      totalCompletedConsultations: consultationCount,
      totalDiagnosticLabTests: labCount,
      totalPharmacyPrescriptions: prescriptionCount,
      totalInvoicesIssued: invoiceCount,
    },
    financialMetrics: {
      grossBilledRevenue: financialAggregates._sum.totalAmount || 0,
      totalCollectedRevenue: financialAggregates._sum.paidAmount || 0,
      totalOutstandingReceivables: financialAggregates._sum.outstandingBalance || 0,
    },
    departments: departments.map((d) => ({
      name: d.name,
      staffCount: d._count.staff,
      visitCount: d._count.visits,
      status: d.status,
    })),
    staffRoster: staffMembers.reduce((acc, curr) => {
      acc[curr.professionalRole] = curr._count.id;
      return acc;
    }, {} as Record<string, number>),
  };
}
