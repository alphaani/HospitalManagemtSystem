import { prisma } from "../src/lib/db";

async function checkUsersAndStaff() {
  const users = await prisma.user.findMany({
    include: {
      staff: true,
      hospital: { select: { name: true } },
    },
  });

  console.log("=== USERS AND THEIR LINKED STAFF PROFILES ===");
  for (const u of users) {
    console.log(`User: ${u.email} | Role: ${u.systemRole} | Hospital: ${u.hospital.name} | Staff linked: ${u.staff ? u.staff.fullName + " (ID: " + u.staff.id + ")" : "❌ NO STAFF PROFILE LINKED!"}`);
  }

  const labRequests = await prisma.labRequest.findMany({
    take: 5,
    include: {
      patient: { select: { fullName: true } },
    },
  });

  console.log("\n=== LAB REQUESTS STATUS ===");
  for (const lr of labRequests) {
    console.log(`Lab ID: ${lr.id} | Test: ${lr.testName} | Status: ${lr.status} | Hospital: ${lr.hospitalId}`);
  }
}

checkUsersAndStaff().then(() => prisma.$disconnect());
