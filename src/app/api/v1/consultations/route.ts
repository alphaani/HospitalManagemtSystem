import { NextRequest } from "next/server";
import { requirePermission } from "@/server/auth/guards";
import { getConsultationsByDoctor, createConsultation } from "@/server/data-access/consultations";
import { logAuditEvent } from "@/server/data-access/audit-logs";
import { successResponse, paginatedResponse, errorResponse } from "@/lib/api-response";
import { prisma } from "@/lib/db";

export async function GET(req: NextRequest) {
  try {
    const session = await requirePermission("consultation.view");
    const hospitalId = session.hospitalId;
    const { searchParams } = new URL(req.url);

    const page = parseInt(searchParams.get("page") || "1", 10);
    const limit = parseInt(searchParams.get("limit") || "20", 10);
    const search = searchParams.get("search") || "";
    const status = searchParams.get("status") || undefined;

    // Doctors see only their own consultations; admins/nurses see all
    const isDoctor = session.role === "DOCTOR";
    let doctorId = searchParams.get("doctorId") || undefined;

    if (isDoctor) {
      // Resolve doctor's own Staff record from their user account
      const staffRecord = await prisma.staff.findFirst({
        where: { userId: session.sub, hospitalId },
        select: { id: true },
      });
      if (staffRecord) doctorId = staffRecord.id;
    }

    if (!doctorId) {
      // For admins without doctorId filter — return all hospital consultations
      const data = await prisma.consultation.findMany({
        where: {
          hospitalId,
          ...(status ? { status: status as "DRAFT" | "SIGNED_OFF" } : {}),
        },
        orderBy: { createdAt: "desc" },
        take: limit,
        skip: (page - 1) * limit,
        include: {
          patient: { select: { id: true, patientId: true, fullName: true, gender: true, dateOfBirth: true } },
          doctor: { select: { id: true, fullName: true, professionalRole: true } },
          visit: { select: { id: true, queueNumber: true, visitDate: true, status: true, department: { select: { id: true, name: true } } } },
          _count: { select: { labRequests: true, radiologyRequests: true, prescriptions: true } },
        },
      });
      const total = await prisma.consultation.count({ where: { hospitalId } });
      return paginatedResponse(data, total, page, limit);
    }

    const result = await getConsultationsByDoctor(hospitalId, doctorId, { page, limit, search, status });
    return paginatedResponse(result.data, result.pagination.total, result.pagination.page, result.pagination.limit);
  } catch (error) {
    return errorResponse(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await requirePermission("consultation.create");
    const hospitalId = session.hospitalId;
    const body = await req.json();
    const { visitId } = body;

    if (!visitId) {
      return errorResponse(new Error("visitId is required"));
    }

    // Resolve the requesting user's staff record
    const staffRecord = await prisma.staff.findFirst({
      where: { userId: session.sub, hospitalId },
      select: { id: true },
    });

    if (!staffRecord) {
      return errorResponse(new Error("No staff profile found for this user account. Please contact admin."));
    }

    const consultation = await createConsultation(hospitalId, visitId, staffRecord.id);

    await logAuditEvent(hospitalId, {
      userId: session.sub,
      action: "CONSULTATION_STARTED",
      entity: "Consultation",
      entityId: consultation?.id,
      description: `Dr. ${session.name} started consultation for visit ${visitId}`,
      ipAddress: req.headers.get("x-forwarded-for") || req.headers.get("x-real-ip"),
      userAgent: req.headers.get("user-agent"),
    });

    return successResponse(consultation, "Consultation draft created successfully", undefined, 201);
  } catch (error) {
    return errorResponse(error);
  }
}
