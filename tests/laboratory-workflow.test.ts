import { prisma } from "../src/lib/db";
import {
  createConsultation,
  requestLabTests,
} from "../src/server/data-access/consultations";
import {
  getLabRequestsQueue,
  getLabRequestById,
  getLabDashboardStats,
  acceptLabRequest,
  collectLabSample,
  startProcessingLabTest,
  completeLabTest,
  cancelLabRequest,
  getPatientCompletedLabResults,
} from "../src/server/data-access/laboratory";
import { createVisit, startVisit } from "../src/server/data-access/visits";
import { LabRequestStatus } from "@prisma/client";

async function runLaboratoryWorkflowTests() {
  console.log("\n🧪 Running Phase 7: Laboratory Workflow Module Tests...\n");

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
    // 1. Fetch seed test hospitals, staff, and patients
    const hospitals = await prisma.hospital.findMany({ take: 2 });
    if (hospitals.length < 2) throw new Error("Need 2 seed hospitals for testing.");
    const hospitalA = hospitals[0];
    const hospitalB = hospitals[1];

    const doctorA = await prisma.staff.findFirst({
      where: { hospitalId: hospitalA.id, professionalRole: "DOCTOR" },
    });
    if (!doctorA) throw new Error("Hospital A doctor not found.");

    let labTechA = await prisma.staff.findFirst({
      where: { hospitalId: hospitalA.id, professionalRole: "LAB_TECHNICIAN" },
    });

    if (!labTechA) {
      // Create lab tech if not present in seed
      labTechA = await prisma.staff.create({
        data: {
          hospitalId: hospitalA.id,
          staffId: "LT-001",
          fullName: "Alex Rivera",
          phone: "555-0199",
          email: "labtech@metrogeneral.org",
          gender: "MALE",
          professionalRole: "LAB_TECHNICIAN",
        },
      });
    }

    const patientA = await prisma.patient.findFirst({
      where: { hospitalId: hospitalA.id },
    });
    if (!patientA) throw new Error("Hospital A patient not found.");

    console.log(`[Setup] Hospital: ${hospitalA.name}`);
    console.log(`[Setup] Doctor: ${doctorA.fullName}`);
    console.log(`[Setup] Lab Tech: ${labTechA.fullName}`);
    console.log(`[Setup] Patient: ${patientA.fullName}`);

    // 2. Doctor creates encounter and requests lab tests
    const visit = await createVisit(hospitalA.id, {
      patientId: patientA.id,
      priority: "URGENT",
      complaint: "Persistent fever and fatigue",
      status: "WAITING",
    });
    await startVisit(hospitalA.id, visit.id, doctorA.id);

    const consultation = await createConsultation(hospitalA.id, visit.id, doctorA.id);
    if (!consultation) throw new Error("Consultation creation failed.");

    await requestLabTests(hospitalA.id, consultation.id, doctorA.id, {
      items: [
        {
          testName: "Full Blood Count (FBC)",
          testCode: "FBC",
          priority: "STAT",
          clinicalNotes: "Rule out sepsis and leukocytosis",
        },
        {
          testName: "Blood Culture & Sensitivity",
          testCode: "BCX",
          priority: "URGENT",
          clinicalNotes: "Fever spikes x 3 days",
        },
      ],
    });

    // 3. Laboratory Staff views queue & dashboard stats
    const queue = await getLabRequestsQueue(hospitalA.id, {
      status: "PENDING_OR_REQUESTED",
    });
    assert(
      queue.data.length >= 2,
      `Lab queue retrieved pending requisitions (count: ${queue.data.length})`
    );

    const stats = await getLabDashboardStats(hospitalA.id);
    assert(
      stats.requested >= 2 && stats.totalActive >= 2,
      `Lab dashboard KPI stats calculated correctly (requested: ${stats.requested}, active: ${stats.totalActive})`
    );

    // Get the FBC request ID
    const fbcRequest = (queue.data as Array<{ id: string; testName: string }>).find(
      (r) => r.testName === "Full Blood Count (FBC)"
    );
    if (!fbcRequest) throw new Error("FBC request not found in queue.");

    // 4. Step 1 of Workflow: Accept Request (REQUESTED -> ACCEPTED)
    const accepted = await acceptLabRequest(hospitalA.id, fbcRequest.id, labTechA.id, {
      technicianNotes: "Requisition verified; preparing lavender tube",
    });

    assert(
      accepted.status === LabRequestStatus.ACCEPTED &&
        accepted.technicianId === labTechA.id &&
        !!accepted.acceptedAt,
      "Workflow 1: Lab technician accepted request (status: ACCEPTED with timestamp)"
    );

    // 5. Step 2 of Workflow: Collect Specimen (ACCEPTED -> SAMPLE_COLLECTED)
    const sampleCollected = await collectLabSample(hospitalA.id, fbcRequest.id, labTechA.id, {
      sampleType: "Whole Blood (EDTA / Lavender Top)",
      sampleNotes: "3ml blood drawn from left antecubital vein; no hemolysis",
    });

    assert(
      sampleCollected.status === LabRequestStatus.SAMPLE_COLLECTED &&
        sampleCollected.sampleType === "Whole Blood (EDTA / Lavender Top)" &&
        !!sampleCollected.sampleCollectedAt,
      "Workflow 2: Specimen collected and logged with sampleType and timestamp"
    );

    // 6. Step 3 of Workflow: Start Processing (SAMPLE_COLLECTED -> PROCESSING)
    const processing = await startProcessingLabTest(hospitalA.id, fbcRequest.id, labTechA.id, {
      technicianNotes: "Loaded onto Sysmex XN-1000 automated hematology analyzer",
    });

    assert(
      processing.status === LabRequestStatus.PROCESSING && !!processing.processedAt,
      "Workflow 3: Analysis processing started (status: PROCESSING with timestamp)"
    );

    // 7. Step 4 of Workflow: Enter Result & Complete (PROCESSING -> COMPLETED)
    const completed = await completeLabTest(hospitalA.id, fbcRequest.id, labTechA.id, {
      result:
        "Hemoglobin: 13.8 g/dL (Ref: 13.5-17.5)\nWBC: 16.4 x10^9/L [HIGH] (Ref: 4.0-11.0)\nPlatelets: 240 x10^9/L (Ref: 150-450)\nNeutrophils: 84% [HIGH] (Ref: 40-75%)",
      resultFlag: "ABNORMAL",
      technicianNotes: "Marked leukocytosis with neutrophilia noted. Verified by automated repeat.",
    });

    assert(
      completed.status === LabRequestStatus.COMPLETED &&
        completed.resultFlag === "ABNORMAL" &&
        Boolean(completed.result?.includes("WBC: 16.4")) &&
        !!completed.completedAt,
      "Workflow 4: Laboratory test completed with diagnostic findings, resultFlag, and timestamp"
    );

    // 8. Notification Event: LAB_RESULT_COMPLETED
    const notification = await prisma.notification.findFirst({
      where: {
        hospitalId: hospitalA.id,
        type: "QUEUE_ALERT",
        title: { contains: "Lab Result Ready" },
      },
      orderBy: { createdAt: "desc" },
    });

    assert(
      notification !== null && notification.title.includes("Full Blood Count"),
      "Workflow Notification: Ordering doctor received instant notification of completed lab result"
    );

    // 9. Patient Record Integration: Result appears in patient profile lab history
    const patientLabHistory = await getPatientCompletedLabResults(hospitalA.id, patientA.id);
    const inPatientHistory = patientLabHistory.some((r) => r.id === fbcRequest.id);
    assert(
      inPatientHistory,
      "Patient Record Integration: Completed lab report is accessible inside the patient profile"
    );

    // 10. Cancellation Workflow (REQUESTED -> CANCELLED)
    const bcxRequest = (queue.data as Array<{ id: string; testName: string }>).find(
      (r) => r.testName === "Blood Culture & Sensitivity"
    );
    if (bcxRequest) {
      const cancelled = await cancelLabRequest(hospitalA.id, bcxRequest.id, labTechA.id, {
        reason: "Duplicate test ordered within 24 hours",
      });

      assert(
        cancelled.status === LabRequestStatus.CANCELLED &&
          Boolean(cancelled.technicianNotes?.includes("Duplicate test")),
        "Cancellation Workflow: Lab request successfully cancelled with documented reason"
      );
    }

    // 11. Security Data Minimization: Lab request payload does not expose financial or unrelated history
    const labDetail = await getLabRequestById(hospitalA.id, fbcRequest.id);
    const hasAuthorizedFieldsOnly =
      "fullName" in labDetail.patient &&
      "patientId" in labDetail.patient &&
      !("billingSettings" in labDetail.patient) &&
      !("outstandingBalance" in labDetail.patient);

    assert(
      hasAuthorizedFieldsOnly,
      "Security Data Minimization: Laboratory views contain only authorized demographic data"
    );

    // 12. Multi-Tenant Cross-Hospital Isolation
    let tenantViolationCaught = false;
    try {
      await getLabRequestById(hospitalB.id, fbcRequest.id);
    } catch {
      tenantViolationCaught = true;
    }

    assert(
      tenantViolationCaught,
      "Multi-Tenant Isolation: Hospital B cannot access Hospital A laboratory specimens or diagnostic reports"
    );

    console.log(`\n========================================`);
    console.log(`Phase 7 Test Results: ${passed} Passed, ${failed} Failed`);
    console.log(`========================================\n`);

    if (failed > 0) process.exit(1);
  } catch (error) {
    console.error("Test execution failed:", error);
    process.exit(1);
  }
}

runLaboratoryWorkflowTests();
