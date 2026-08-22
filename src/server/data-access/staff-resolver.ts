import { prisma } from "@/lib/db";
import { JWTPayload } from "@/lib/auth/jwt";
import { ProfessionalRole, Gender } from "@prisma/client";

/**
 * Resolves the Staff record ID for the authenticated user session.
 * If not linked yet, it attempts to link by email or creates a fallback profile
 * so clinical workflows (Laboratory, Pharmacy, Consultation, Billing) never crash.
 */
export async function getOrCreateStaffIdForSession(session: JWTPayload): Promise<string> {
  const hospitalId = session.hospitalId;
  const userId = session.sub;

  // 1. Direct link by userId
  const staffByUserId = await prisma.staff.findFirst({
    where: { userId, hospitalId },
    select: { id: true },
  });
  if (staffByUserId) return staffByUserId.id;

  // 2. Lookup by email in the same hospital and link userId
  if (session.email) {
    const staffByEmail = await prisma.staff.findFirst({
      where: { email: session.email, hospitalId },
      select: { id: true },
    });
    if (staffByEmail) {
      await prisma.staff.update({
        where: { id: staffByEmail.id },
        data: { userId },
      });
      return staffByEmail.id;
    }
  }

  // 3. Fallback: Determine appropriate ProfessionalRole from SystemRole
  let role: ProfessionalRole = ProfessionalRole.LAB_TECHNICIAN;
  if (session.role === "DOCTOR") role = ProfessionalRole.DOCTOR;
  else if (session.role === "NURSE") role = ProfessionalRole.NURSE;
  else if (session.role === "PHARMACIST") role = ProfessionalRole.PHARMACIST;
  else if (session.role === "CASHIER") role = ProfessionalRole.CASHIER;
  else if (session.role === "ACCOUNTANT") role = ProfessionalRole.ACCOUNTANT;
  else if (session.role === "RECEPTIONIST") role = ProfessionalRole.RECEPTIONIST;
  else if (session.role === "HOSPITAL_ADMIN") role = ProfessionalRole.HOSPITAL_ADMIN;
  else if (session.role === "DEPARTMENT_MANAGER") role = ProfessionalRole.DEPARTMENT_MANAGER;

  const newStaff = await prisma.staff.create({
    data: {
      hospitalId,
      userId,
      staffId: `STF-${Math.floor(10000 + Math.random() * 90000)}`,
      fullName: session.name || "Staff Member",
      email: session.email,
      gender: Gender.MALE,
      professionalRole: role,
      phone: "+252 61 0000000",
    },
    select: { id: true },
  });

  return newStaff.id;
}
