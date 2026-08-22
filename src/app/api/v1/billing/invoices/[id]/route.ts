import { NextRequest } from "next/server";
import { requirePermission } from "@/server/auth/guards";
import { getInvoiceById } from "@/server/data-access/billing";
import { successResponse, errorResponse } from "@/lib/api-response";

interface RouteParams {
  params: Promise<{ id: string }>;
}

export async function GET(req: NextRequest, { params }: RouteParams) {
  try {
    const { id } = await params;
    const session = await requirePermission("billing.view");
    const hospitalId = session.hospitalId;

    const invoice = await getInvoiceById(hospitalId, id);

    return successResponse(invoice);
  } catch (error) {
    return errorResponse(error);
  }
}
