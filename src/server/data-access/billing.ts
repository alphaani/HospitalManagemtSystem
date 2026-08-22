import { prisma } from "@/lib/db";
import { AppError, NotFoundError } from "@/lib/errors";
import { validateTenantOwnership } from "./tenant-validator";
import { z } from "zod";
import {
  CreateInvoiceSchema,
  RecordPaymentSchema,
  CancelInvoiceSchema,
} from "@/lib/validations";
import { InvoiceStatus, PaymentMethod, Prisma } from "@prisma/client";
import { PaginationParams, PaginatedResult } from "@/types";

// ─── Sequence Generators ──────────────────────────────────────────────────────

export async function generateInvoiceNumber(hospitalId: string): Promise<string> {
  const year = new Date().getFullYear();
  const count = await prisma.invoice.count({
    where: { hospitalId },
  });
  const seq = (count + 1).toString().padStart(5, "0");
  return `INV-${year}-${seq}`;
}

export async function generateReceiptNumber(hospitalId: string): Promise<string> {
  const year = new Date().getFullYear();
  const count = await prisma.payment.count({
    where: { hospitalId },
  });
  const seq = (count + 1).toString().padStart(5, "0");
  return `REC-${year}-${seq}`;
}

// ─── Common Include Definitions ───────────────────────────────────────────────

const INVOICE_INCLUDE = {
  patient: {
    select: {
      id: true,
      patientId: true,
      fullName: true,
      phone: true,
      gender: true,
      dateOfBirth: true,
      address: true,
    },
  },
  department: {
    select: { id: true, name: true },
  },
  createdBy: {
    select: { id: true, staffId: true, fullName: true, professionalRole: true },
  },
  visit: {
    select: { id: true, queueNumber: true, visitDate: true, complaint: true, diagnosis: true },
  },
  items: {
    include: {
      department: { select: { id: true, name: true } },
    },
    orderBy: { createdAt: "asc" as const },
  },
  payments: {
    include: {
      receivedBy: { select: { id: true, fullName: true, staffId: true } },
    },
    orderBy: { paymentDate: "desc" as const },
  },
} satisfies Prisma.InvoiceInclude;

// ─── 1. Create Invoice ────────────────────────────────────────────────────────

export async function createInvoice(
  hospitalId: string,
  staffId: string,
  input: z.input<typeof CreateInvoiceSchema>
) {
  const validated = CreateInvoiceSchema.parse(input);

  // Validate patient belongs to this hospital
  const patient = await prisma.patient.findUnique({
    where: { id: validated.patientId },
    select: { id: true, hospitalId: true, fullName: true },
  });
  if (!patient) throw new NotFoundError("Patient");
  validateTenantOwnership(patient, hospitalId, "Patient");

  // Validate visit if provided
  if (validated.visitId) {
    const visit = await prisma.visit.findUnique({
      where: { id: validated.visitId },
      select: { id: true, hospitalId: true },
    });
    if (!visit) throw new NotFoundError("Visit record");
    validateTenantOwnership(visit, hospitalId, "Visit");
  }

  // Calculate financials automatically
  const calculatedItems = validated.items.map((it) => ({
    ...it,
    totalPrice: it.quantity * it.unitPrice,
  }));

  const subtotal = calculatedItems.reduce((sum, it) => sum + it.totalPrice, 0);
  const tax = validated.tax || 0;
  const discount = validated.discount || 0;
  const totalAmount = Math.max(0, subtotal + tax - discount);
  const paidAmount = 0;
  const outstandingBalance = totalAmount;

  const invoiceNumber = await generateInvoiceNumber(hospitalId);

  return prisma.$transaction(async (tx) => {
    return tx.invoice.create({
      data: {
        hospitalId,
        invoiceNumber,
        patientId: validated.patientId,
        visitId: validated.visitId || null,
        departmentId: validated.departmentId || null,
        createdById: staffId,
        status: InvoiceStatus.PENDING,
        subtotal,
        tax,
        discount,
        totalAmount,
        paidAmount,
        outstandingBalance,
        notes: validated.notes || null,
        dueDate: validated.dueDate ? new Date(validated.dueDate) : null,
        items: {
          create: calculatedItems.map((it) => ({
            serviceName: it.serviceName,
            serviceCode: it.serviceCode || null,
            quantity: it.quantity,
            unitPrice: it.unitPrice,
            totalPrice: it.totalPrice,
            departmentId: it.departmentId || null,
            notes: it.notes || null,
          })),
        },
      },
      include: INVOICE_INCLUDE,
    });
  });
}

// ─── 2. Query Invoices (Paginated with Filters) ───────────────────────────────

export async function getInvoices(
  hospitalId: string,
  params: PaginationParams & {
    status?: string;
    patientId?: string;
    departmentId?: string;
    from?: string;
    to?: string;
  } = {}
): Promise<PaginatedResult<unknown>> {
  const { page = 1, limit = 50, search = "", status, patientId, departmentId, from, to } = params;
  const skip = (page - 1) * limit;

  const where: Prisma.InvoiceWhereInput = {
    hospitalId,
    ...(status && status !== "ALL" ? { status: status as InvoiceStatus } : {}),
    ...(patientId ? { patientId } : {}),
    ...(departmentId ? { departmentId } : {}),
    ...(from || to
      ? {
          createdAt: {
            ...(from ? { gte: new Date(from) } : {}),
            ...(to ? { lte: new Date(to) } : {}),
          },
        }
      : {}),
    ...(search
      ? {
          OR: [
            { invoiceNumber: { contains: search, mode: "insensitive" } },
            { patient: { fullName: { contains: search, mode: "insensitive" } } },
            { patient: { patientId: { contains: search, mode: "insensitive" } } },
            { items: { some: { serviceName: { contains: search, mode: "insensitive" } } } },
          ],
        }
      : {}),
  };

  const [total, data] = await Promise.all([
    prisma.invoice.count({ where }),
    prisma.invoice.findMany({
      where,
      skip,
      take: limit,
      orderBy: { createdAt: "desc" },
      include: INVOICE_INCLUDE,
    }),
  ]);

  return {
    data,
    pagination: {
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
      hasNextPage: page * limit < total,
      hasPrevPage: page > 1,
    },
  };
}

// ─── 3. Get Invoice by ID ─────────────────────────────────────────────────────

export async function getInvoiceById(hospitalId: string, invoiceId: string) {
  const invoice = await prisma.invoice.findUnique({
    where: { id: invoiceId },
    include: INVOICE_INCLUDE,
  });

  if (!invoice) throw new NotFoundError("Invoice");
  validateTenantOwnership(invoice, hospitalId, "Invoice");
  return invoice;
}

// ─── 4. Transaction-Safe Record Payment ────────────────────────────────────────

export async function recordPayment(
  hospitalId: string,
  cashierStaffId: string,
  input: z.input<typeof RecordPaymentSchema>
) {
  const validated = RecordPaymentSchema.parse(input);

  const invoice = await getInvoiceById(hospitalId, validated.invoiceId);

  if (invoice.status === InvoiceStatus.CANCELLED) {
    throw new AppError("Cannot record payment for a cancelled invoice.", "CONFLICT", 400);
  }
  if (invoice.status === InvoiceStatus.PAID && invoice.outstandingBalance <= 0) {
    throw new AppError("This invoice is already fully paid.", "CONFLICT", 400);
  }

  // Safety check: Prevent payment exceeding outstanding balance unless explicitly permitted
  if (!validated.allowOverpayment && validated.amount > invoice.outstandingBalance + 0.001) {
    throw new AppError(
      `Payment amount ($${validated.amount.toFixed(2)}) exceeds outstanding balance ($${invoice.outstandingBalance.toFixed(2)}).`,
      "BAD_REQUEST",
      400
    );
  }

  const receiptNumber = await generateReceiptNumber(hospitalId);

  return prisma.$transaction(async (tx) => {
    // 1. Create Payment record
    const payment = await tx.payment.create({
      data: {
        hospitalId,
        invoiceId: invoice.id,
        patientId: invoice.patientId,
        receivedById: cashierStaffId,
        receiptNumber,
        amount: validated.amount,
        paymentMethod: validated.paymentMethod,
        transactionReference: validated.transactionReference || null,
        notes: validated.notes || null,
        paymentDate: new Date(),
      },
      include: {
        receivedBy: { select: { id: true, fullName: true, staffId: true } },
        patient: { select: { id: true, patientId: true, fullName: true } },
      },
    });

    // 2. Recompute paid amount & outstanding balance atomically
    const newPaidAmount = invoice.paidAmount + validated.amount;
    const newOutstanding = Math.max(0, invoice.totalAmount - newPaidAmount);

    let newStatus: InvoiceStatus = InvoiceStatus.PARTIALLY_PAID;
    if (newPaidAmount >= invoice.totalAmount - 0.001) {
      newStatus = InvoiceStatus.PAID;
    } else if (newPaidAmount <= 0) {
      newStatus = InvoiceStatus.PENDING;
    }

    const updatedInvoice = await tx.invoice.update({
      where: { id: invoice.id },
      data: {
        paidAmount: newPaidAmount,
        outstandingBalance: newOutstanding,
        status: newStatus,
      },
      include: INVOICE_INCLUDE,
    });

    return {
      payment,
      invoice: updatedInvoice,
    };
  });
}

// ─── 5. Cancel Invoice ────────────────────────────────────────────────────────

export async function cancelInvoice(
  hospitalId: string,
  invoiceId: string,
  staffId: string,
  input: z.input<typeof CancelInvoiceSchema>
) {
  const invoice = await getInvoiceById(hospitalId, invoiceId);

  if (invoice.status === InvoiceStatus.PAID) {
    throw new AppError("Cannot cancel a fully paid invoice. Issue a refund instead.", "CONFLICT", 400);
  }
  if (invoice.payments.length > 0) {
    throw new AppError("Cannot cancel an invoice with recorded payments. Reverse payments first.", "CONFLICT", 400);
  }

  const validated = CancelInvoiceSchema.parse(input);

  return prisma.invoice.update({
    where: { id: invoiceId },
    data: {
      status: InvoiceStatus.CANCELLED,
      notes: invoice.notes ? `${invoice.notes}\n\n[CANCELLED]: ${validated.reason}` : `[CANCELLED]: ${validated.reason}`,
    },
    include: INVOICE_INCLUDE,
  });
}

// ─── 6. Patient Financial Summary ─────────────────────────────────────────────

export async function getPatientBillingSummary(hospitalId: string, patientId: string) {
  const patient = await prisma.patient.findUnique({
    where: { id: patientId },
    select: { id: true, hospitalId: true, fullName: true, patientId: true },
  });
  if (!patient) throw new NotFoundError("Patient");
  validateTenantOwnership(patient, hospitalId, "Patient");

  const [invoices, payments] = await Promise.all([
    prisma.invoice.findMany({
      where: { hospitalId, patientId },
      orderBy: { createdAt: "desc" },
      include: {
        items: true,
        department: { select: { id: true, name: true } },
      },
    }),
    prisma.payment.findMany({
      where: { hospitalId, patientId },
      orderBy: { paymentDate: "desc" },
      include: {
        invoice: { select: { invoiceNumber: true, totalAmount: true } },
        receivedBy: { select: { fullName: true } },
      },
    }),
  ]);

  const nonCancelledInvoices = invoices.filter((i) => i.status !== InvoiceStatus.CANCELLED);
  const totalInvoiced = nonCancelledInvoices.reduce((sum, i) => sum + i.totalAmount, 0);
  const totalPaid = payments.reduce((sum, p) => sum + p.amount, 0);
  const totalOutstanding = nonCancelledInvoices.reduce((sum, i) => sum + i.outstandingBalance, 0);

  return {
    patient,
    summary: {
      totalInvoiced,
      totalPaid,
      totalOutstanding,
      invoiceCount: invoices.length,
      paymentCount: payments.length,
      hasOutstanding: totalOutstanding > 0,
    },
    invoices,
    payments,
  };
}

// ─── 7. Billing Dashboard & Financial KPI Stats ───────────────────────────────

export async function getBillingDashboardStats(hospitalId: string) {
  const [
    totalInvoices,
    pendingInvoices,
    paidInvoices,
    aggregates,
    paymentAggregates,
    recentPayments,
  ] = await Promise.all([
    prisma.invoice.count({ where: { hospitalId } }),
    prisma.invoice.count({
      where: { hospitalId, status: { in: [InvoiceStatus.PENDING, InvoiceStatus.PARTIALLY_PAID] } },
    }),
    prisma.invoice.count({ where: { hospitalId, status: InvoiceStatus.PAID } }),
    prisma.invoice.aggregate({
      where: { hospitalId, status: { not: InvoiceStatus.CANCELLED } },
      _sum: {
        totalAmount: true,
        paidAmount: true,
        outstandingBalance: true,
      },
    }),
    prisma.payment.groupBy({
      by: ["paymentMethod"],
      where: { hospitalId },
      _sum: { amount: true },
      _count: { id: true },
    }),
    prisma.payment.findMany({
      where: { hospitalId },
      orderBy: { paymentDate: "desc" },
      take: 10,
      include: {
        patient: { select: { fullName: true, patientId: true } },
        invoice: { select: { invoiceNumber: true } },
        receivedBy: { select: { fullName: true } },
      },
    }),
  ]);

  const methodBreakdown = paymentAggregates.reduce((acc, curr) => {
    acc[curr.paymentMethod] = {
      amount: curr._sum.amount || 0,
      count: curr._count.id || 0,
    };
    return acc;
  }, {} as Record<string, { amount: number; count: number }>);

  return {
    totalInvoices,
    pendingInvoices,
    paidInvoices,
    totalInvoiced: aggregates._sum.totalAmount || 0,
    totalCollected: aggregates._sum.paidAmount || 0,
    totalOutstanding: aggregates._sum.outstandingBalance || 0,
    methodBreakdown,
    recentPayments,
  };
}

// ─── 8. Payments Ledger (Paginated) ───────────────────────────────────────────

export async function getPaymentsLedger(
  hospitalId: string,
  params: PaginationParams & {
    paymentMethod?: string;
    patientId?: string;
    from?: string;
    to?: string;
  } = {}
): Promise<PaginatedResult<unknown>> {
  const { page = 1, limit = 50, search = "", paymentMethod, patientId, from, to } = params;
  const skip = (page - 1) * limit;

  const where: Prisma.PaymentWhereInput = {
    hospitalId,
    ...(paymentMethod && paymentMethod !== "ALL" ? { paymentMethod: paymentMethod as PaymentMethod } : {}),
    ...(patientId ? { patientId } : {}),
    ...(from || to
      ? {
          paymentDate: {
            ...(from ? { gte: new Date(from) } : {}),
            ...(to ? { lte: new Date(to) } : {}),
          },
        }
      : {}),
    ...(search
      ? {
          OR: [
            { receiptNumber: { contains: search, mode: "insensitive" } },
            { transactionReference: { contains: search, mode: "insensitive" } },
            { patient: { fullName: { contains: search, mode: "insensitive" } } },
            { patient: { patientId: { contains: search, mode: "insensitive" } } },
            { invoice: { invoiceNumber: { contains: search, mode: "insensitive" } } },
          ],
        }
      : {}),
  };

  const [total, data] = await Promise.all([
    prisma.payment.count({ where }),
    prisma.payment.findMany({
      where,
      skip,
      take: limit,
      orderBy: { paymentDate: "desc" },
      include: {
        patient: { select: { id: true, patientId: true, fullName: true, phone: true } },
        invoice: { select: { id: true, invoiceNumber: true, totalAmount: true, status: true } },
        receivedBy: { select: { id: true, fullName: true, staffId: true } },
      },
    }),
  ]);

  return {
    data,
    pagination: {
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
      hasNextPage: page * limit < total,
      hasPrevPage: page > 1,
    },
  };
}
