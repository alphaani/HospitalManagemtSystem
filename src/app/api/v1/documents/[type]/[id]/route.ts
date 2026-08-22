import { NextRequest } from "next/server";
import { requirePermission } from "@/server/auth/guards";
import {
  getReceiptDocumentData,
  getInvoiceDocumentData,
  getPatientStatementDocumentData,
  getMedicalHistoryDocumentData,
  getLaboratoryReportDocumentData,
} from "@/server/data-access/documents";
import { successResponse, errorResponse } from "@/lib/api-response";
import { validateResourceId } from "@/lib/security";
import { PermissionCode } from "@/lib/auth/permissions";

interface RouteParams {
  params: Promise<{ type: string; id: string }>;
}

const DOCUMENT_PERMISSIONS: Record<string, PermissionCode> = {
  receipt: "payments.view",
  invoice: "billing.view",
  "patient-statement": "patients.view",
  "medical-history": "patients.view",
  "lab-report": "laboratory.view",
};

export async function GET(req: NextRequest, { params }: RouteParams) {
  try {
    const { type, id } = await params;
    validateResourceId(id, "Document entity ID");

    const requiredPerm = DOCUMENT_PERMISSIONS[type];
    if (!requiredPerm) {
      return errorResponse(new Error(`Unsupported document type: ${type}`));
    }

    const session = await requirePermission(requiredPerm);
    const hospitalId = session.hospitalId;

    let data: unknown;

    switch (type) {
      case "receipt":
        data = await getReceiptDocumentData(hospitalId, id);
        break;
      case "invoice":
        data = await getInvoiceDocumentData(hospitalId, id);
        break;
      case "patient-statement":
        data = await getPatientStatementDocumentData(hospitalId, id);
        break;
      case "medical-history":
        data = await getMedicalHistoryDocumentData(hospitalId, id);
        break;
      case "lab-report":
        data = await getLaboratoryReportDocumentData(hospitalId, id);
        break;
      default:
        return errorResponse(new Error(`Unsupported document type: ${type}`));
    }

    return successResponse(data);
  } catch (error) {
    return errorResponse(error);
  }
}
