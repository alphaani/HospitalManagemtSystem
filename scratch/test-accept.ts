import { prisma } from "../src/lib/db";
import { acceptLabRequest } from "../src/server/data-access/laboratory";
import { getOrCreateStaffIdForSession } from "../src/server/data-access/staff-resolver";

async function main() {
  const labUser = await prisma.user.findFirst({ where: { systemRole: "LAB_TECHNICIAN" } });
  const pendingLab = await prisma.labRequest.findFirst({ where: { status: { in: ["PENDING", "REQUESTED"] } } });

  if (!labUser || !pendingLab) {
    console.log("No labUser or pendingLab found");
    return;
  }

  console.log("Lab User:", labUser.email);
  console.log("Lab Order:", pendingLab.testName, "ID:", pendingLab.id);

  const staffId = await getOrCreateStaffIdForSession({
    sub: labUser.id,
    email: labUser.email,
    name: labUser.name,
    role: labUser.systemRole,
    hospitalId: labUser.hospitalId,
  });

  console.log("Resolved Staff ID:", staffId);
  const result = await acceptLabRequest(pendingLab.hospitalId, pendingLab.id, staffId, {});
  console.log("✅ ACCEPTED! New Status:", result.status);

  // Revert back
  await prisma.labRequest.update({
    where: { id: pendingLab.id },
    data: { status: "PENDING", technicianId: null, acceptedAt: null },
  });
  console.log("✅ Reverted back to PENDING successfully.");
  await prisma.$disconnect();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
