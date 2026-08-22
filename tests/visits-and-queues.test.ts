import { prisma } from "../src/lib/db";
import {
  generateNextQueueNumber,
  createVisit,
  getDepartmentQueue,
  startVisit,
  completeVisit,
  referVisit,
  cancelVisit,
  getVisitById,
} from "../src/server/data-access/visits";
import { getNotifications } from "../src/server/data-access/notifications";
import { VisitStatus } from "@prisma/client";

async function runVisitsAndQueuesTests() {
  console.log("\n🧪 Running Phase 5: Patient Visits and Department Queues Tests...\n");

  let passed = 0;
  let failed = 0;

  function assert(condition: boolean, testName: string) {
    if (condition) {
      console.log(`  ✅ PASS: ${testName}`);
      passed++;
    } else {
      console.error(`  ❌ FAIL: ${testName}`);
      failed++;
    }
  }

  try {
    // 1. Fetch test hospitals and departments
    const hospitals = await prisma.hospital.findMany({ take: 2 });
    if (hospitals.length < 2) {
      throw new Error("Seed hospitals not found. Please run seed script first.");
    }
    const hospitalA = hospitals[0];
    const hospitalB = hospitals[1];

    const departmentsA = await prisma.department.findMany({
      where: { hospitalId: hospitalA.id },
      take: 2,
    });
    if (departmentsA.length < 2) {
      throw new Error("Hospital A needs at least 2 departments for referral tests.");
    }
    const dept1 = departmentsA[0];
    const dept2 = departmentsA[1];

    const patientA = await prisma.patient.findFirst({
      where: { hospitalId: hospitalA.id },
    });
    if (!patientA) {
      throw new Error("Hospital A patient not found.");
    }

    const doctorA = await prisma.staff.findFirst({
      where: { hospitalId: hospitalA.id, professionalRole: "DOCTOR" },
    });

    console.log(`[Setup] Hospital: ${hospitalA.name}`);
    console.log(`[Setup] Dept 1: ${dept1.name}, Dept 2: ${dept2.name}`);
    console.log(`[Setup] Patient: ${patientA.fullName} (${patientA.patientId})`);

    // 2. Test Queue Number Generation
    const queueNum = await generateNextQueueNumber(hospitalA.id, dept1.id);
    assert(
      /^Q-\d{3}$/.test(queueNum),
      `Auto queue number generation matches Q-XXX format (${queueNum})`
    );

    // 3. Test Create Visit (Reception Workflow)
    const visit = await createVisit(hospitalA.id, {
      patientId: patientA.id,
      departmentId: dept1.id,
      priority: "URGENT",
      complaint: "Severe migraine and fever",
      symptoms: "Temp 38.5C, Photophobia",
      status: "WAITING",
    });

    assert(
      visit.status === VisitStatus.WAITING &&
        visit.priority === "URGENT" &&
        visit.hospitalId === hospitalA.id &&
        !!visit.queueNumber,
      `Successfully created visit with queue ticket ${visit.queueNumber} and status WAITING`
    );

    // 4. Test Department Queue Fetching
    const queue = await getDepartmentQueue(hospitalA.id, dept1.id);
    const inQueue = queue.some((q) => q.id === visit.id);
    assert(inQueue, `Department queue for '${dept1.name}' includes newly registered visit`);

    // 5. Test Staff Action: Start Patient (WAITING -> IN_PROGRESS)
    const started = await startVisit(hospitalA.id, visit.id, doctorA?.id);
    assert(
      started.status === VisitStatus.IN_PROGRESS && !!started.startedAt,
      `Staff start action transitioned visit to IN_PROGRESS with startedAt timestamp`
    );

    // 6. Test Staff Action: Complete Patient (IN_PROGRESS -> COMPLETED)
    const completed = await completeVisit(hospitalA.id, visit.id, {
      diagnosis: "Acute Migraine with Aura",
      treatment: "IV analgesics administered, dark room observation",
      prescription: "Sumatriptan 50mg PRN; Paracetamol 1g QID",
      notes: "Symptoms resolved. Discharged home.",
    });

    assert(
      completed.status === VisitStatus.COMPLETED &&
        completed.diagnosis === "Acute Migraine with Aura" &&
        !!completed.completedAt,
      `Staff complete action signed off visit with diagnosis and prescription placeholder`
    );

    // 7. Test Staff Action: Refer Patient (Spawns linked visit in target department queue)
    // Create another visit to test referral
    const visitToRefer = await createVisit(hospitalA.id, {
      patientId: patientA.id,
      departmentId: dept1.id,
      priority: "NORMAL",
      complaint: "Chest palpitations",
      status: "WAITING",
    });

    const referralResult = await referVisit(hospitalA.id, visitToRefer.id, {
      referredDepartmentId: dept2.id,
      referralNotes: "Requires specialist cardiology evaluation and ECG",
    });

    assert(
      referralResult.originalVisit.status === VisitStatus.REFERRED &&
        referralResult.referredVisit.departmentId === dept2.id &&
        referralResult.referredVisit.status === VisitStatus.WAITING,
      `Referral action marked source visit as REFERRED and created new ticket in ${dept2.name} queue`
    );

    // 8. Test Notifications Architecture
    const notifs = await getNotifications(hospitalA.id, {
      departmentId: dept2.id,
    });
    const referralNotif = notifs.some(
      (n) => n.type === "VISIT_REFERRED" && n.title.includes(patientA.fullName)
    );
    assert(
      referralNotif,
      `Notifications system dispatched real-time referral alert to target department`
    );

    // 9. Test Cancel Visit Action
    const visitToCancel = await createVisit(hospitalA.id, {
      patientId: patientA.id,
      departmentId: dept1.id,
      complaint: "Routine checkup",
      status: "WAITING",
    });

    const cancelled = await cancelVisit(hospitalA.id, visitToCancel.id, "Patient left clinic");
    assert(
      cancelled.status === VisitStatus.CANCELLED,
      `Cancel action transitioned visit to CANCELLED`
    );

    // 10. Test Multi-Tenant Isolation for Department Queues
    const hospitalBQueue = await getDepartmentQueue(hospitalB.id);
    const leaked = hospitalBQueue.some((q) => q.patient.id === patientA.id);
    assert(
      !leaked,
      `Tenant Isolation: Hospital B department queue is completely isolated from Hospital A visits`
    );

    console.log(`\n========================================`);
    console.log(`Phase 5 Test Results: ${passed} Passed, ${failed} Failed`);
    console.log(`========================================\n`);

    if (failed > 0) process.exit(1);
  } catch (error) {
    console.error("Test execution failed:", error);
    process.exit(1);
  }
}

runVisitsAndQueuesTests();
