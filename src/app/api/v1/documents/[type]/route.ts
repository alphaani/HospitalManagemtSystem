import { NextRequest } from "next/server";
import { requirePermission } from "@/server/auth/guards";
import {
  getPaymentReportDocumentData,
  getDebtReportDocumentData,
  getHospitalReportDocumentData,
} from "@/server/data-access/documents";
import { successResponse, errorResponse } from "@/lib/api-response";
import { PermissionCode } from "@/lib/auth/permissions";

interface RouteParams {
  params: Promise<{ type: string }>;
}

const REPORT_PERMISSIONS: Record<string, PermissionCode> = {
  "payment-report": "reports.view",
  "debt-report": "reports.view",
  "hospital-report": "reports.view",
};

export async function GET(req: NextRequest, { params }: RouteParams) {
  try {
    const { type } = await params;
    const requiredPerm = REPORT_PERMISSIONS[type];
    if (!requiredPerm) {
      return errorResponse(new Error(`Unsupported report document type: ${type}`));
    }

    const session = await requirePermission(requiredPerm);
    const hospitalId = session.hospitalId;

    const { searchParams } = new URL(req.url);
    const from = searchParams.get("from") || undefined;
    const to = searchParams.get("to") || undefined;
    const paymentMethod = searchParams.get("paymentMethod") || undefined;
    const departmentId = searchParams.get("departmentId") || undefined;

    let data: unknown;

    switch (type) {
      case "payment-report":
        data = await getPaymentReportDocumentData(hospitalId, { from, to, paymentMethod });
        break;
      case "debt-report":
        data = await getDebtReportDocumentData(hospitalId, { departmentId });
        break;
      case "hospital-report":
        data = await getHospitalReportDocumentData(hospitalId);
        break;
      default:
        return errorResponse(new Error(`Unsupported report document type: ${type}`));
    }

    return successResponse(data);
  } catch (error) {
    return errorResponse(error);
  }
}
