import { prisma } from "../src/lib/db";
import {
  createConsultation,
  saveDraft,
  signOffConsultation,
  requestLabTests,
  requestRadiology,
  createPrescription,
  getConsultationByVisit,
  getConsultationsByPatient,
  getLabRequests,
  getRadiologyRequests,
} from "../src/server/data-access/consultations";
import { createVisit, startVisit } from "../src/server/data-access/visits";
import { ConsultationStatus, VisitStatus } from "@prisma/client";

async function runConsultationsTests() {
  console.log("\n🧪 Running Phase 6: Doctor Consultation Module Tests...\n");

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
    // 1. Fetch seed test hospitals, departments, staff, and patients
    const hospitals = await prisma.hospital.findMany({ take: 2 });
    if (hospitals.length < 2) throw new Error("Need 2 seed hospitals for testing.");
    const hospitalA = hospitals[0];
    const hospitalB = hospitals[1];

    const doctorA = await prisma.staff.findFirst({
      where: { hospitalId: hospitalA.id, professionalRole: "DOCTOR" },
    });
    if (!doctorA) throw new Error("Hospital A doctor staff record not found.");

    const patientA = await prisma.patient.findFirst({
      where: { hospitalId: hospitalA.id },
    });
    if (!patientA) throw new Error("Hospital A patient record not found.");

    const departmentA = await prisma.department.findFirst({
      where: { hospitalId: hospitalA.id },
    });

    console.log(`[Setup] Hospital: ${hospitalA.name}`);
    console.log(`[Setup] Doctor: ${doctorA.fullName}`);
    console.log(`[Setup] Patient: ${patientA.fullName}`);

    // 2. Create Visit and Start it (WAITING -> IN_PROGRESS)
    const visit = await createVisit(hospitalA.id, {
      patientId: patientA.id,
      departmentId: departmentA?.id,
      priority: "URGENT",
      complaint: "Acute abdominal pain and nausea",
      status: "WAITING",
    });

    await startVisit(hospitalA.id, visit.id, doctorA.id);

    // 3. Create Consultation Draft
    const consultation = await createConsultation(hospitalA.id, visit.id, doctorA.id);
    assert(
      consultation !== null &&
        consultation.status === ConsultationStatus.DRAFT &&
        consultation.visitId === visit.id &&
        consultation.doctorId === doctorA.id,
      "Create consultation initialized DRAFT record linked 1:1 to visit"
    );

    if (!consultation) throw new Error("Consultation creation failed.");

    // 4. Save Draft (Autosave SOAP notes)
    const updatedDraft = await saveDraft(hospitalA.id, consultation.id, doctorA.id, {
      chiefComplaint: "Severe right lower quadrant pain x 24h",
      symptoms: "Nausea, low-grade fever, anorexia",
      observations: "BP 125/80, HR 88, Temp 37.8C. Tender at McBurney's point, Rovsing sign positive.",
      diagnosis: "Suspected Acute Appendicitis",
      treatmentPlan: "NPO, IV fluids, urgent ultrasound and surgical consult",
      notes: "Patient counseled on surgical intervention.",
    });

    assert(
      updatedDraft.chiefComplaint === "Severe right lower quadrant pain x 24h" &&
        updatedDraft.diagnosis === "Suspected Acute Appendicitis" &&
        updatedDraft.status === ConsultationStatus.DRAFT,
      "Autosave draft updated SOAP notes while keeping DRAFT status"
    );

    // 5. Order Laboratory Tests (Phase 7 ready)
    const labResult = await requestLabTests(hospitalA.id, consultation.id, doctorA.id, {
      items: [
        { testName: "Full Blood Count", testCode: "FBC", priority: "URGENT", clinicalNotes: "Leukocytosis check" },
        { testName: "C-Reactive Protein", testCode: "CRP", priority: "URGENT" },
        { testName: "Serum Electrolytes", testCode: "U&E", priority: "ROUTINE" },
      ],
    });

    assert(
      labResult.count === 3,
      `Ordered 3 laboratory diagnostic tests with PENDING status (count: ${labResult.count})`
    );

    const queuedLabs = await getLabRequests(hospitalA.id, { patientId: patientA.id });
    assert(
      queuedLabs.data.length >= 3 && queuedLabs.data[0].status === "PENDING",
      "Lab requests queryable for Phase 7 Laboratory processing queue"
    );

    // 6. Order Radiology Imaging Studies (Phase 7 ready)
    const radResult = await requestRadiology(hospitalA.id, consultation.id, doctorA.id, {
      items: [
        {
          studyType: "ULTRASOUND",
          bodyPart: "Appendix & Whole Abdomen",
          clinicalInfo: "Evaluate appendiceal diameter and free fluid",
          priority: "URGENT",
        },
      ],
    });

    assert(
      radResult.count === 1,
      `Ordered 1 radiology study request with PENDING status (count: ${radResult.count})`
    );

    const queuedRad = await getRadiologyRequests(hospitalA.id, { patientId: patientA.id });
    assert(
      queuedRad.data.length >= 1 && queuedRad.data[0].status === "PENDING",
      "Radiology requests queryable for Phase 7 Radiology processing queue"
    );

    // 7. Create Electronic Prescription (E-Prescribe)
    const prescription = await createPrescription(hospitalA.id, consultation.id, doctorA.id, {
      notes: "Give IV analgesia prior to surgical review",
      items: [
        {
          drugName: "Paracetamol IV",
          dosage: "1000mg",
          route: "IV",
          frequency: "Q6H",
          duration: "24 hours",
          instructions: "Infuse over 15 minutes",
        },
        {
          drugName: "Cefuroxime IV",
          dosage: "750mg",
          route: "IV",
          frequency: "TID",
          duration: "3 days",
          instructions: "Administer slow IV push",
        },
      ],
    });

    assert(
      prescription.items.length === 2 &&
        prescription.items[0].drugName === "Paracetamol IV" &&
        prescription.status === "ACTIVE",
      `Prescription created with ${prescription.items.length} line items ready for pharmacy dispensing`
    );

    // 8. Sign Off Consultation (Atomic lock + Visit COMPLETED)
    const signedOff = await signOffConsultation(hospitalA.id, consultation.id, doctorA.id, {
      chiefComplaint: "Severe right lower quadrant pain x 24h",
      symptoms: "Nausea, low-grade fever, anorexia",
      observations: "BP 125/80, HR 88, Temp 37.8C. Tender at McBurney point.",
      diagnosis: "Acute Appendicitis (Confirmed on Clinical Assessment)",
      treatmentPlan: "Admitted for appendectomy; IV antibiotics initiated",
      notes: "Consent taken.",
    });

    assert(
      signedOff.status === ConsultationStatus.SIGNED_OFF &&
        !!signedOff.signedAt,
      "Sign-off permanently locked consultation to SIGNED_OFF with signedAt timestamp"
    );

    // Verify linked visit transitioned to COMPLETED
    const linkedVisit = await prisma.visit.findUnique({ where: { id: visit.id } });
    assert(
      linkedVisit?.status === VisitStatus.COMPLETED &&
        linkedVisit.diagnosis === "Acute Appendicitis (Confirmed on Clinical Assessment)",
      "Sign-off automatically transitioned linked visit to COMPLETED with final diagnosis"
    );

    // 9. Verify Immutability Lock: Cannot edit after sign-off
    let lockEnforced = false;
    try {
      await saveDraft(hospitalA.id, consultation.id, doctorA.id, {
        diagnosis: "Modified after signoff",
      });
    } catch {
      lockEnforced = true;
    }
    assert(lockEnforced, "Consultation record is strictly immutable after physician sign-off");

    // 10. Patient Permanent Medical History Integration
    const history = await getConsultationsByPatient(hospitalA.id, patientA.id);
    const inHistory = history.some((h) => h.id === consultation.id);
    assert(
      inHistory,
      "Signed-off consultation is permanently integrated into patient medical history"
    );

    // 11. Multi-Tenant Isolation
    let tenantAccessDenied = false;
    try {
      await getConsultationByVisit(hospitalB.id, visit.id);
    } catch {
      tenantAccessDenied = true;
    }
    assert(
      tenantAccessDenied,
      "Tenant Isolation: Hospital B is strictly denied access to Hospital A consultation records"
    );

    console.log(`\n========================================`);
    console.log(`Phase 6 Test Results: ${passed} Passed, ${failed} Failed`);
    console.log(`========================================\n`);

    if (failed > 0) process.exit(1);
  } catch (error) {
    console.error("Test execution failed:", error);
    process.exit(1);
  }
}

runConsultationsTests();
