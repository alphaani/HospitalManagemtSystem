import { NextRequest } from "next/server";
import { requirePermission } from "@/server/auth/guards";
import { getPaymentsLedger, recordPayment } from "@/server/data-access/billing";
import { logAuditEvent } from "@/server/data-access/audit-logs";
import { paginatedResponse, successResponse, errorResponse } from "@/lib/api-response";
import { prisma } from "@/lib/db";

export async function GET(req: NextRequest) {
  try {
    const session = await requirePermission("payments.view");
    const hospitalId = session.hospitalId;

    const { searchParams } = new URL(req.url);
    const page = parseInt(searchParams.get("page") || "1", 10);
    const limit = parseInt(searchParams.get("limit") || "50", 10);
    const search = searchParams.get("search") || "";
    const paymentMethod = searchParams.get("paymentMethod") || undefined;
    const patientId = searchParams.get("patientId") || undefined;
    const from = searchParams.get("from") || undefined;
    const to = searchParams.get("to") || undefined;

    const result = await getPaymentsLedger(hospitalId, {
      page,
      limit,
      search,
      paymentMethod,
      patientId,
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
    const session = await requirePermission("payments.create");
    const hospitalId = session.hospitalId;

    const staffRecord = await prisma.staff.findFirst({
      where: { userId: session.sub, hospitalId },
      select: { id: true },
    });

    if (!staffRecord) {
      return errorResponse(new Error("No cashier profile associated with current account"));
    }

    const body = await req.json();
    const result = await recordPayment(hospitalId, staffRecord.id, body);

    await logAuditEvent(hospitalId, {
      userId: session.sub,
      action: "PAYMENT_RECORDED",
      entity: "Payment",
      entityId: result.payment.id,
      description: `Cashier recorded payment ${result.payment.receiptNumber} of $${result.payment.amount.toFixed(2)} (${result.payment.paymentMethod}) for Invoice ${result.invoice.invoiceNumber}`,
      ipAddress: req.headers.get("x-forwarded-for") || req.headers.get("x-real-ip"),
      userAgent: req.headers.get("user-agent"),
    });

    return successResponse(
      result,
      `Payment of $${result.payment.amount.toFixed(2)} recorded. Receipt #${result.payment.receiptNumber} issued.`
    );
  } catch (error) {
    return errorResponse(error);
  }
}
