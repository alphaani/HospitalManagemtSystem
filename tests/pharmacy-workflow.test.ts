import { prisma } from "../src/lib/db";
import { createConsultation, createPrescription } from "../src/server/data-access/consultations";
import {
  getPrescriptionsQueue,
  getPharmacyDashboardStats,
  getPrescriptionById,
  acceptPrescription,
  dispensePrescription,
  cancelPrescription,
  getPatientPrescriptionHistory,
} from "../src/server/data-access/pharmacy";
import { createVisit, startVisit } from "../src/server/data-access/visits";
import { PrescriptionStatus } from "@prisma/client";

async function runPharmacyWorkflowTests() {
  console.log("\n💊 Running Phase 8: Pharmacy & Prescription Workflow Tests...\n");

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
    // Seed Setup
    const hospitals = await prisma.hospital.findMany({ take: 2 });
    if (hospitals.length < 2) throw new Error("Need 2 seed hospitals.");
    const hospitalA = hospitals[0];
    const hospitalB = hospitals[1];

    const doctorA = await prisma.staff.findFirst({
      where: { hospitalId: hospitalA.id, professionalRole: "DOCTOR" },
    });
    if (!doctorA) throw new Error("Hospital A doctor not found.");

    let pharmacistA = await prisma.staff.findFirst({
      where: { hospitalId: hospitalA.id, professionalRole: "PHARMACIST" },
    });
    if (!pharmacistA) {
      pharmacistA = await prisma.staff.create({
        data: {
          hospitalId: hospitalA.id,
          staffId: "PH-001",
          fullName: "Sophie Chen",
          phone: "555-0177",
          email: "pharmacist@metrogeneral.org",
          gender: "FEMALE",
          professionalRole: "PHARMACIST",
        },
      });
    }

    const patientA = await prisma.patient.findFirst({
      where: { hospitalId: hospitalA.id },
    });
    if (!patientA) throw new Error("Hospital A patient not found.");

    console.log(`[Setup] Hospital: ${hospitalA.name}`);
    console.log(`[Setup] Doctor: ${doctorA.fullName}`);
    console.log(`[Setup] Pharmacist: ${pharmacistA.fullName}`);
    console.log(`[Setup] Patient: ${patientA.fullName}`);

    // 1. Doctor creates visit, consultation, and prescription
    const visit = await createVisit(hospitalA.id, {
      patientId: patientA.id,
      priority: "NORMAL",
      complaint: "Acute upper respiratory tract infection",
      status: "WAITING",
    });
    await startVisit(hospitalA.id, visit.id, doctorA.id);
    const consultation = await createConsultation(hospitalA.id, visit.id, doctorA.id);

    if (!consultation) throw new Error("Consultation creation failed.");

    const prescription = await createPrescription(
      hospitalA.id,
      consultation.id,
      doctorA.id,
      {
        notes: "Take antibiotics with food to reduce GI upset",
        items: [
          {
            drugName: "Amoxicillin-Clavulanate",
            dosage: "875mg/125mg",
            route: "ORAL",
            frequency: "BD (Twice Daily)",
            duration: "7 days",
            quantity: "14 tablets",
            instructions: "Take with food, complete full course",
          },
          {
            drugName: "Ibuprofen",
            dosage: "400mg",
            route: "ORAL",
            frequency: "TID (Three times daily)",
            duration: "5 days",
            quantity: "15 tablets",
            instructions: "Take with food or milk, do not exceed 1200mg/day",
          },
          {
            drugName: "Saline Nasal Spray",
            dosage: "2 sprays",
            route: "NASAL",
            frequency: "QID (Four times daily)",
            duration: "7 days",
            quantity: "1 bottle",
            instructions: null,
          },
        ],
      }
    );


    assert(
      prescription.status === PrescriptionStatus.PENDING && prescription.items.length === 3,
      "Doctor creates prescription with 3 medications, default status PENDING"
    );

    // 2. Pharmacy notification dispatched
    const notification = await prisma.notification.findFirst({
      where: {
        hospitalId: hospitalA.id,
        title: { contains: "New Prescription Arrived" },
      },
      orderBy: { createdAt: "desc" },
    });
    assert(
      notification !== null && notification.title.includes(patientA.fullName),
      "Pharmacy Notification: New prescription arrival notification dispatched to pharmacy queue"
    );

    // 3. Pharmacy Queue — pharmacist sees pending orders
    const queue = await getPrescriptionsQueue(hospitalA.id, {
      status: "ACTIVE_OR_PENDING",
    });
    const queueData = queue.data as Array<{ id: string }>;
    assert(
      queueData.some((rx) => rx.id === prescription.id),
      `Pharmacy queue lists new prescription (queue size: ${queue.data.length})`
    );

    // 4. KPI Stats
    const stats = await getPharmacyDashboardStats(hospitalA.id);
    assert(
      stats.pending >= 1 && stats.totalActive >= 1,
      `Pharmacy workstation KPI stats (pending: ${stats.pending}, active: ${stats.totalActive})`
    );

    // 5. Workflow Step 1: Accept (PENDING -> PROCESSING)
    const accepted = await acceptPrescription(
      hospitalA.id,
      prescription.id,
      pharmacistA.id,
      { pharmacistNotes: "Patient allergy profile checked, no contraindications found" }
    );
    assert(
      accepted.status === PrescriptionStatus.PROCESSING &&
        accepted.pharmacistId === pharmacistA.id &&
        !!accepted.acceptedAt,
      "Workflow 1: Pharmacist accepted prescription (status: PROCESSING with timestamp)"
    );

    // 6. Workflow Step 2: Dispense all items (PROCESSING -> DISPENSED)
    const dispensed = await dispensePrescription(
      hospitalA.id,
      prescription.id,
      pharmacistA.id,
      {
        items: [
          {
            itemId: prescription.items[0].id,
            dispensedQuantity: "14 tablets",
            dispensedDrugName: "Augmentin 875/125 (GlaxoSmithKline)",
            batchNumber: "LOT-GSK-2026-882",
            itemStatus: "DISPENSED",
          },
          {
            itemId: prescription.items[1].id,
            dispensedQuantity: "15 tablets",
            dispensedDrugName: "Brufen 400mg",
            batchNumber: "LOT-BRU-2026-114",
            itemStatus: "DISPENSED",
          },
          {
            itemId: prescription.items[2].id,
            dispensedQuantity: "1 bottle",
            dispensedDrugName: null,
            batchNumber: null,
            itemStatus: "DISPENSED",
          },
        ],
        pharmacistNotes: "Patient counselled: complete antibiotic course, avoid alcohol with ibuprofen",
      }
    );
    assert(
      dispensed.status === PrescriptionStatus.DISPENSED &&
        dispensed.pharmacistId === pharmacistA.id &&
        !!dispensed.dispensedAt,
      "Workflow 2: All medications dispensed (status: DISPENSED with timestamp and batch numbers)"
    );

    // 7. Verify batch/lot numbers persisted on line items
    const updatedItems = await prisma.prescriptionItem.findMany({
      where: { prescriptionId: prescription.id },
    });
    const hasBatchNumbers = updatedItems.every(
      (it) => it.itemStatus === "DISPENSED" && !!it.dispensedQuantity
    );
    assert(
      hasBatchNumbers,
      "Inventory Architecture: Line items have dispensedQuantity and itemStatus recorded"
    );
    assert(
      updatedItems[0].batchNumber === "LOT-GSK-2026-882",
      "Inventory Architecture: Lot/batch number persisted on dispensed item"
    );

    // 8. Patient Prescription History
    const history = await getPatientPrescriptionHistory(hospitalA.id, patientA.id);
    assert(
      history.some((rx) => rx.id === prescription.id),
      "Patient Record Integration: Dispensed prescription visible in patient medication history"
    );

    // 9. Partial Dispense (some items out of stock)
    const visit2 = await createVisit(hospitalA.id, {
      patientId: patientA.id,
      priority: "NORMAL",
      complaint: "Gastroenteritis follow-up",
      status: "WAITING",
    });
    await startVisit(hospitalA.id, visit2.id, doctorA.id);
    const consultation2 = await createConsultation(hospitalA.id, visit2.id, doctorA.id);
    if (!consultation2) throw new Error("Consultation2 creation failed.");
    const prescription2 = await createPrescription(hospitalA.id, consultation2.id, doctorA.id, {
      items: [
        { drugName: "Ondansetron", dosage: "8mg", route: "ORAL", frequency: "BD", duration: "3 days", quantity: "6 tablets" },
        { drugName: "ORS Sachets", dosage: "1 sachet", route: "ORAL", frequency: "After each loose stool", duration: "3 days", quantity: "10 sachets" },
      ],
    });
    await acceptPrescription(hospitalA.id, prescription2.id, pharmacistA.id, {});
    const partialDispensed = await dispensePrescription(
      hospitalA.id,
      prescription2.id,
      pharmacistA.id,
      {
        items: [
          { itemId: prescription2.items[0].id, dispensedQuantity: "6 tablets", itemStatus: "DISPENSED" },
          { itemId: prescription2.items[1].id, dispensedQuantity: "0", itemStatus: "OUT_OF_STOCK" },
        ],
      }
    );
    assert(
      partialDispensed.status === PrescriptionStatus.PARTIALLY_DISPENSED,
      "Partial Dispense: When one item is out of stock, status becomes PARTIALLY_DISPENSED"
    );

    // 10. Cancellation Workflow
    const visit3 = await createVisit(hospitalA.id, {
      patientId: patientA.id,
      priority: "NORMAL",
      complaint: "Hypertension check",
      status: "WAITING",
    });
    await startVisit(hospitalA.id, visit3.id, doctorA.id);
    const consultation3 = await createConsultation(hospitalA.id, visit3.id, doctorA.id);
    if (!consultation3) throw new Error("Consultation3 creation failed.");
    const prescription3 = await createPrescription(hospitalA.id, consultation3.id, doctorA.id, {
      items: [{ drugName: "Amlodipine", dosage: "5mg", route: "ORAL", frequency: "OD", duration: "Ongoing" }],
    });
    const cancelled = await cancelPrescription(hospitalA.id, prescription3.id, pharmacistA.id, {
      reason: "Patient reported history of ankle oedema with calcium channel blockers",
    });
    assert(
      cancelled.status === PrescriptionStatus.CANCELLED &&
        Boolean(cancelled.pharmacistNotes?.includes("ankle oedema")),
      "Cancellation Workflow: Prescription cancelled with documented clinical reason"
    );

    // 11. Multi-Tenant Isolation
    let tenantViolationCaught = false;
    try {
      await getPrescriptionById(hospitalB.id, prescription.id);
    } catch {
      tenantViolationCaught = true;
    }
    assert(
      tenantViolationCaught,
      "Multi-Tenant Isolation: Hospital B cannot access Hospital A prescription orders"
    );

    console.log(`\n=========================================`);
    console.log(`Phase 8 Test Results: ${passed} Passed, ${failed} Failed`);
    console.log(`=========================================\n`);

    if (failed > 0) process.exit(1);
  } catch (error) {
    console.error("Test execution failed:", error);
    process.exit(1);
  }
}

runPharmacyWorkflowTests();
