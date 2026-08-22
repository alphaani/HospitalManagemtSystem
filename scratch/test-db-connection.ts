import { prisma } from "../src/lib/db";

async function main() {
  console.log("--------------------------------------------------");
  console.log("🔍 Testing PostgreSQL Database Connection...");
  console.log("--------------------------------------------------");

  try {
    await prisma.$connect();
    console.log("✅ SUCCESS: Database is connected!\n");

    const [
      hospitals,
      users,
      staff,
      departments,
      patients,
      visits,
      consultations,
      labRequests,
      prescriptions,
      invoices,
      payments,
    ] = await Promise.all([
      prisma.hospital.count(),
      prisma.user.count(),
      prisma.staff.count(),
      prisma.department.count(),
      prisma.patient.count(),
      prisma.visit.count(),
      prisma.consultation.count(),
      prisma.labRequest.count(),
      prisma.prescription.count(),
      prisma.invoice.count(),
      prisma.payment.count(),
    ]);

    console.log("📊 Database Record Summary (hms_db):");
    console.log(` • Hospitals: ${hospitals}`);
    console.log(` • Users: ${users}`);
    console.log(` • Staff Profiles: ${staff}`);
    console.log(` • Departments: ${departments}`);
    console.log(` • Patients: ${patients}`);
    console.log(` • Clinical Visits: ${visits}`);
    console.log(` • Consultations: ${consultations}`);
    console.log(` • Laboratory Requests: ${labRequests}`);
    console.log(` • Prescriptions: ${prescriptions}`);
    console.log(` • Billing Invoices: ${invoices}`);
    console.log(` • Payments Recorded: ${payments}`);
    console.log("--------------------------------------------------");
    console.log("🚀 Project-ga iyo Database-ku 100% si toos ah ayay isu xiran yihiin!");
  } catch (error) {
    console.error("❌ Database Connection Failed:", error);
    process.exit(1);
  } finally {
    await prisma.$disconnect();
  }
}

main();
