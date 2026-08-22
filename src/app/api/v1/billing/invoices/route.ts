import { NextRequest } from "next/server";
import { requirePermission } from "@/server/auth/guards";
import { getInvoices, createInvoice } from "@/server/data-access/billing";
import { logAuditEvent } from "@/server/data-access/audit-logs";
import { paginatedResponse, successResponse, errorResponse } from "@/lib/api-response";
import { prisma } from "@/lib/db";

export async function GET(req: NextRequest) {
  try {
    const session = await requirePermission("billing.view");
    const hospitalId = session.hospitalId;

    const { searchParams } = new URL(req.url);
    const page = parseInt(searchParams.get("page") || "1", 10);
    const limit = parseInt(searchParams.get("limit") || "50", 10);
    const search = searchParams.get("search") || "";
    const status = searchParams.get("status") || undefined;
    const patientId = searchParams.get("patientId") || undefined;
    const departmentId = searchParams.get("departmentId") || undefined;
    const from = searchParams.get("from") || undefined;
    const to = searchParams.get("to") || undefined;

    const result = await getInvoices(hospitalId, {
      page,
      limit,
      search,
      status,
      patientId,
      departmentId,
      from,
      to,
    });

    return paginatedResponse(
      result.data,
      result.pagination.total,
      result.pagination.page,
      result.pagination.limit
    );
  } catch (error) {
    return errorResponse(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await requirePermission("billing.create");
    const hospitalId = session.hospitalId;

    const staffRecord = await prisma.staff.findFirst({
      where: { userId: session.sub, hospitalId },
      select: { id: true },
    });

    if (!staffRecord) {
      return errorResponse(new Error("No staff profile associated with current account"));
    }

    const body = await req.json();
    const invoice = await createInvoice(hospitalId, staffRecord.id, body);

    await logAuditEvent(hospitalId, {
      userId: session.sub,
      action: "INVOICE_CREATED",
      entity: "Invoice",
      entityId: invoice.id,
      description: `Created invoice ${invoice.invoiceNumber} for patient ${invoice.patient.fullName} ($${invoice.totalAmount.toFixed(2)})`,
      ipAddress: req.headers.get("x-forwarded-for") || req.headers.get("x-real-ip"),
      userAgent: req.headers.get("user-agent"),
    });

    return successResponse(invoice, `Invoice ${invoice.invoiceNumber} created successfully`);
  } catch (error) {
    return errorResponse(error);
  }
}
