import { prisma } from "../src/lib/db";
import { createPatient, getPatientById } from "../src/server/data-access/patients";
import { createVisit, startVisit, completeVisit } from "../src/server/data-access/visits";
import {
  createConsultation,
  saveDraft,
  signOffConsultation,
  requestLabTests,
  createPrescription,
  getConsultationById,
} from "../src/server/data-access/consultations";
import {
  acceptLabRequest,
  collectLabSample,
  startProcessingLabTest,
  completeLabTest,
} from "../src/server/data-access/laboratory";
import {
  acceptPrescription,
  dispensePrescription,
} from "../src/server/data-access/pharmacy";
import { createInvoice, recordPayment, getInvoiceById } from "../src/server/data-access/billing";
import {
  getReceiptDocumentData,
  getPatientStatementDocumentData,
  getMedicalHistoryDocumentData,
} from "../src/server/data-access/documents";
import { getNotifications } from "../src/server/data-access/notifications";
import { executeGlobalSearch } from "../src/server/data-access/search";
import { TenantMismatchError } from "../src/lib/errors";

async function runEndToEndPatientJourneyTest() {
  console.log("\n🏥 ==========================================================================");
  console.log("   FULL INTEGRATION TEST: COMPLETE END-TO-END PATIENT LIFECYCLE");
  console.log("   Reception → Consultation → Laboratory → Doctor → Pharmacy → Billing → Payment → Record");
  console.log("==========================================================================\n");

  let passed = 0;
  let failed = 0;

  function assert(condition: boolean, stepName: string, detail?: string) {
    if (condition) {
      console.log(`  ✅ [PASS] ${stepName}`);
      if (detail) console.log(`     ↳ ${detail}`);
      passed++;
    } else {
      console.error(`  ❌ [FAIL] ${stepName}`);
      if (detail) console.error(`     ↳ ${detail}`);
      failed++;
    }
  }

  try {
    // ─── 0. Multi-Hospital Setup ──────────────────────────────────────────────
    const hospitals = await prisma.hospital.findMany({ take: 2 });
    if (hospitals.length < 2) throw new Error("Need at least 2 seed hospitals");
    const hospitalA = hospitals[0];
    const hospitalB = hospitals[1];

    const uniqueId = `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

    // Retrieve staff roles in Hospital A
    const [doctorA, labTechA, pharmacistA, cashierA] = await Promise.all([
      prisma.staff.findFirst({ where: { hospitalId: hospitalA.id, professionalRole: "DOCTOR" } }),
      prisma.staff.findFirst({ where: { hospitalId: hospitalA.id, professionalRole: "LAB_TECHNICIAN" } }),
      prisma.staff.findFirst({ where: { hospitalId: hospitalA.id, professionalRole: "PHARMACIST" } }),
      prisma.staff.findFirst({ where: { hospitalId: hospitalA.id, professionalRole: "CASHIER" } }),
    ]);

    if (!doctorA || !labTechA || !pharmacistA || !cashierA) {
      throw new Error("Hospital A missing required clinical/financial staff");
    }

    const cardiologyDept = await prisma.department.findFirst({
      where: { hospitalId: hospitalA.id, name: { contains: "Cardiology" } },
    });

    console.log(`[SETUP] Hospital A (${hospitalA.name}) Staff & Departments Initialized.`);

    // ─── STEP 1: RECEPTION (Patient Registration & Visit Triage) ──────────────
    console.log("\n[STEP 1: RECEPTION] Registering Patient & Creating Visit Encounter...");

    const patient = await createPatient(hospitalA.id, {
      fullName: `Eleanor Vance ${uniqueId}`,
      phone: `555-44${uniqueId}`,
      gender: "FEMALE",
      dateOfBirth: new Date("1990-08-24"),
      address: "742 Evergreen Terrace",
      emergencyContact: "Hugh Vance (555-4499)",
      medicalHistory: "Penicillin allergy, mild asthma",
    });

    assert(
      !!patient.patientId && patient.patientId.startsWith("PT-"),
      "Reception: Patient Registered with Sequential Hospital ID",
      `Assigned Patient ID: ${patient.patientId}`
    );

    const visit = await createVisit(hospitalA.id, {
      patientId: patient.id,
      departmentId: cardiologyDept?.id || null,
      doctorId: doctorA.id,
      priority: "URGENT",
      complaint: "Acute episodic palpitations and dizziness for 3 days",
      status: "WAITING",
    });

    assert(
      visit.status === "WAITING" && !!visit.queueNumber,
      "Reception: Visit Created & Triage Queue Number Issued",
      `Queue Number: ${visit.queueNumber}, Priority: ${visit.priority}`
    );

    // ─── STEP 2: CONSULTATION (Doctor Starts Encounter & Orders Diagnostics) ──
    console.log("\n[STEP 2: CLINICAL CONSULTATION] Doctor Calls Patient & Commences Exam...");

    const activeVisit = await startVisit(hospitalA.id, visit.id, doctorA.id);
    assert(
      activeVisit.status === "IN_PROGRESS" && !!activeVisit.startedAt,
      "Consultation: Doctor Initiated Clinical Encounter",
      `Status changed to ${activeVisit.status}`
    );

    // Doctor creates consultation encounter & saves draft exam notes
    const consultation = await createConsultation(hospitalA.id, visit.id, doctorA.id);
    if (!consultation) throw new Error("Failed to create consultation");

    const drafted = await saveDraft(hospitalA.id, consultation.id, doctorA.id, {
      chiefComplaint: "Acute episodic palpitations, HR 115 bpm",
      symptoms: "Tachycardia, diaphoresis, lightheadedness",
      observations: "BP 135/88 mmHg, SpO2 98%, regular rhythm on auscultation",
      diagnosis: "Supraventricular Tachycardia (Provisional)",
      treatmentPlan: "Order Cardiac Biomarkers and Electrolytes Panel. Defer oral antiarrhythmic pending labs.",
    });

    assert(
      drafted.status === "DRAFT" && drafted.doctorId === doctorA.id,
      "Consultation: Doctor Saved Clinical Notes & Differential Diagnosis",
      `Diagnosis: ${drafted.diagnosis}`
    );

    // Doctor orders diagnostic laboratory tests
    const labOrders = await requestLabTests(hospitalA.id, consultation.id, doctorA.id, {
      items: [
        { testName: "High-Sensitivity Troponin I", testCode: "TROP-I", priority: "URGENT", clinicalNotes: "Rule out acute coronary syndrome" },
        { testName: "Comprehensive Metabolic & Electrolyte Panel", testCode: "CMP", priority: "URGENT", clinicalNotes: "Check K+ and Mg2+ levels" },
      ],
    });

    assert(
      labOrders.count === 2,
      "Consultation: Doctor Dispatched 2 Diagnostic Lab Orders",
      "Ordered TROP-I and CMP with URGENT priority"
    );

    // ─── STEP 3: LABORATORY WORKFLOW (Specimen Collection → Findings) ─────────
    console.log("\n[STEP 3: LABORATORY] Laboratory Staff Accepts Order, Collects Sample & Tests...");

    const pendingLabs = await prisma.labRequest.findMany({
      where: { consultationId: consultation.id },
    });
    const tropTest = pendingLabs.find((l) => l.testCode === "TROP-I")!;

    // Lab staff accepts
    const acceptedLab = await acceptLabRequest(hospitalA.id, tropTest.id, labTechA.id);
    assert(acceptedLab.status === "ACCEPTED", "Laboratory: Order Accepted by Technician");

    // Phlebotomist collects blood specimen
    const sampledLab = await collectLabSample(hospitalA.id, tropTest.id, labTechA.id, {
      sampleType: "Venous Whole Blood (EDTA Tube)",
      sampleNotes: "Drawn from left antecubital fossa without hemolysis",
    });
    assert(
      sampledLab.status === "SAMPLE_COLLECTED" && Boolean(sampledLab.sampleType?.includes("Venous")),
      "Laboratory: Specimen Collected & Barcoded",
      `Sample: ${sampledLab.sampleType}`
    );

    // Technician processes on analyzer
    const processingLab = await startProcessingLabTest(hospitalA.id, tropTest.id, labTechA.id);
    assert(processingLab.status === "PROCESSING", "Laboratory: Specimen Placed on Automated Analyzer");

    // Technician records diagnostic findings
    const completedLab = await completeLabTest(hospitalA.id, tropTest.id, labTechA.id, {
      result: "Troponin I: 0.012 ng/mL (Reference Range: <0.04 ng/mL - Negative for Myocardial Infarction)",
      resultFlag: "NORMAL",
      technicianNotes: "Quality control validated. Calibrators within acceptable range.",
    });

    assert(
      completedLab.status === "COMPLETED" && completedLab.resultFlag === "NORMAL",
      "Laboratory: Results Verified & Diagnostic Report Signed Off",
      `Findings: ${completedLab.result}`
    );

    // ─── STEP 4: DOCTOR REVIEWS RESULTS & PRESCRIBES MEDICATIONS ──────────────
    console.log("\n[STEP 4: CLINICAL COMPLETION] Doctor Reviews Lab & Signs Off Consultation...");

    // Doctor checks updated consultation with embedded lab result
    const doctorConsultationView = await getConsultationById(hospitalA.id, consultation.id);
    const completedLabInRecord = doctorConsultationView.labRequests.find((l: any) => l.id === tropTest.id);

    assert(
      completedLabInRecord?.status === "COMPLETED" && !!completedLabInRecord?.result,
      "Doctor: Verified Completed Laboratory Findings Directly in Patient Encounter",
      `Lab Result visible: ${completedLabInRecord?.result}`
    );

    // Doctor creates prescription
    const createdRx = await createPrescription(hospitalA.id, consultation.id, doctorA.id, {
      notes: "Take with food in the morning. Avoid high caffeine intake.",
      items: [
        {
          drugName: "Metoprolol Succinate ER",
          dosage: "25mg",
          route: "ORAL",
          frequency: "Once Daily (OD)",
          duration: "30 Days",
          quantity: "30 Tablets",
          instructions: "Take 1 tablet every morning with breakfast",
        },
        {
          drugName: "Oral Rehydration Salts (ORS)",
          dosage: "1 Sachet",
          route: "ORAL",
          frequency: "Twice Daily (BD)",
          duration: "5 Days",
          quantity: "10 Sachets",
          instructions: "Dissolve 1 sachet in 1 liter of water",
        },
      ],
    });

    assert(
      createdRx.items.length === 2 && createdRx.status === "PENDING",
      "Doctor: Prescribed Medications Dispatched to Hospital Pharmacy",
      `Rx ID: ${createdRx.id}`
    );

    // Doctor signs off consultation
    const signedConsultation = await signOffConsultation(hospitalA.id, consultation.id, doctorA.id, {
      chiefComplaint: "Acute episodic palpitations (Resolved)",
      diagnosis: "Benign Paroxysmal Sinus Tachycardia (Non-ischemic)",
      treatmentPlan: "Low-dose Beta-Blocker therapy, hydration, and lifestyle modification.",
    });

    assert(
      signedConsultation.status === "SIGNED_OFF" && !!signedConsultation.signedAt,
      "Doctor: Consultation Signed Off & Encounter Sealed",
      `Permanent Record Status: ${signedConsultation.status}`
    );

    // ─── STEP 5: PHARMACY WORKFLOW (Acceptance & Dispensing) ───────────────────
    console.log("\n[STEP 5: PHARMACY] Pharmacist Reviews, Fulfills & Dispenses Medication...");

    // Pharmacist accepts Rx
    const acceptedRx = await acceptPrescription(hospitalA.id, createdRx.id, pharmacistA.id);
    assert(acceptedRx.status === "PROCESSING", "Pharmacy: Prescription Accepted by Pharmacist");

    // Pharmacist dispenses items with batch tracking
    const dispensedRx = await dispensePrescription(hospitalA.id, createdRx.id, pharmacistA.id, {
      items: createdRx.items.map((item: any) => ({
        itemId: item.id,
        dispensedQuantity: "Full quantity",
        dispensedDrugName: item.drugName,
        batchNumber: `BATCH-${uniqueId}-A`,
        itemStatus: "DISPENSED",
      })),
      pharmacistNotes: "Patient counseled on adherence and pulse rate monitoring.",
    });

    assert(
      dispensedRx.status === "DISPENSED" && !!dispensedRx.dispensedAt,
      "Pharmacy: All Prescribed Medications Successfully Dispensed",
      `Prescription Status: ${dispensedRx.status}`
    );

    // ─── STEP 6: BILLING & INVOICING (Multi-Item Clinical Ledger) ─────────────
    console.log("\n[STEP 6: BILLING] Generating Itemized Multi-Service Invoice...");

    const invoice = await createInvoice(hospitalA.id, cashierA.id, {
      patientId: patient.id,
      visitId: visit.id,
      departmentId: cardiologyDept?.id || null,
      tax: 0,
      discount: 0,
      notes: "Standard Cardiology outpatient encounter, diagnostic panels, and pharmacy fulfillment.",
      items: [
        { serviceName: "Specialist Cardiology Consultation", quantity: 1, unitPrice: 500 },
        { serviceName: "High-Sensitivity Troponin I Diagnostic Panel", quantity: 1, unitPrice: 350 },
        { serviceName: "Comprehensive Metabolic & Electrolyte Panel", quantity: 1, unitPrice: 250 },
        { serviceName: "Metoprolol Succinate ER 25mg (30 Tablets)", quantity: 1, unitPrice: 45 },
        { serviceName: "Oral Rehydration Salts (10 Sachets)", quantity: 1, unitPrice: 15 },
      ],
    });

    assert(
      invoice.totalAmount === 1160 && invoice.outstandingBalance === 1160 && invoice.status === "PENDING",
      "Billing: Invoice Generated with Correct Auto-Calculated Totals ($1,160.00)",
      `Invoice #${invoice.invoiceNumber}, Items: ${invoice.items.length}, Outstanding: $${invoice.outstandingBalance}`
    );

    // ─── STEP 7: PAYMENT & RECEIPT ISSUANCE ───────────────────────────────────
    console.log("\n[STEP 7: PAYMENT & SETTLEMENT] Recording Multi-Method Payment...");

    // Patient pays initial partial payment via Mobile Money ($660)
    const payment1 = await recordPayment(hospitalA.id, cashierA.id, {
      invoiceId: invoice.id,
      amount: 660,
      paymentMethod: "MOBILE_MONEY",
      transactionReference: `MM-TXN-${uniqueId}`,
      notes: "Primary partial deposit via Mobile Money",
    });

    assert(
      payment1.invoice.paidAmount === 660 && payment1.invoice.outstandingBalance === 500 && payment1.invoice.status === "PARTIALLY_PAID",
      "Payment: Recorded Initial Partial Payment ($660.00) → Status: PARTIALLY_PAID",
      `Receipt #${payment1.payment.receiptNumber}, Remaining Balance: $${payment1.invoice.outstandingBalance}`
    );

    // Patient settles remaining balance via Card ($500)
    const payment2 = await recordPayment(hospitalA.id, cashierA.id, {
      invoiceId: invoice.id,
      amount: 500,
      paymentMethod: "CARD",
      transactionReference: `POS-TXN-${uniqueId}`,
      notes: "Full settlement via POS Card Terminal",
    });

    assert(
      payment2.invoice.paidAmount === 1160 && payment2.invoice.outstandingBalance === 0 && payment2.invoice.status === "PAID",
      "Payment: Recorded Settlement Payment ($500.00) → Status: FULLY PAID ($0.00 Balance)",
      `Receipt #${payment2.payment.receiptNumber}, Total Collected: $${payment2.invoice.paidAmount}`
    );

    // ─── STEP 8: OFFICIAL DOCUMENTS & PERMANENT PATIENT RECORD ────────────────
    console.log("\n[STEP 8: PATIENT RECORD & DOCUMENTS] Compiling Clinical & Financial Dossiers...");

    // 8.1 Official Payment Receipt Document
    const receiptDoc = await getReceiptDocumentData(hospitalA.id, payment2.payment.id);
    assert(
      receiptDoc.patient.fullName === patient.fullName &&
      receiptDoc.hospital.name === hospitalA.name &&
      receiptDoc.amount === 500,
      "Documents: Generated Official Hospital Payment Receipt with Branding"
    );

    // 8.2 Comprehensive Patient Statement (Ledger of Encounters, Labs, Rx & Billing)
    const patientStatement = await getPatientStatementDocumentData(hospitalA.id, patient.id);
    assert(
      patientStatement.visits.length >= 1 &&
      patientStatement.labTests.length >= 1 &&
      patientStatement.prescriptions.length >= 1 &&
      patientStatement.invoices.length >= 1 &&
      patientStatement.financialSummary.totalInvoiced >= 1160 &&
      patientStatement.financialSummary.totalOutstanding === 0,
      "Patient Record: Comprehensive Statement Ledger Accurately Reflects Complete Patient Journey"
    );

    // 8.3 Permanent Medical History
    const medicalHistoryDoc = await getMedicalHistoryDocumentData(hospitalA.id, patient.id);
    assert(
      medicalHistoryDoc.clinicalEncounters.length >= 1 &&
      Boolean(medicalHistoryDoc.clinicalEncounters[0]?.diagnosis?.includes("Sinus Tachycardia")),
      "Patient Record: Permanent Medical History Contains Signed Diagnosis & Treatment Plan"
    );

    // ─── STEP 9: NOTIFICATIONS & GLOBAL SEARCH AUDIT ──────────────────────────
    console.log("\n[STEP 9: NOTIFICATIONS & SEARCH] Verifying System Events & Discovery...");

    const doctorNotifications = await getNotifications(hospitalA.id, {
      userId: doctorA.userId || "",
      role: "DOCTOR",
      permissions: ["consultation.view", "laboratory.view"],
    });
    assert(
      doctorNotifications.length > 0,
      "Notifications: Clinical Events Dispatched to Ordering Clinician"
    );

    const searchResults = await executeGlobalSearch(hospitalA.id, patient.patientId, {
      userId: doctorA.userId || "",
      role: "DOCTOR",
      permissions: ["patients.view", "visits.view"],
    });
    assert(
      searchResults.patients.some((p: any) => p.id === patient.id),
      "Global Search: Instant Discovery of Patient by Unique ID Across System",
      `Search query '${patient.patientId}' found 1 match`
    );

    // ─── STEP 10: CONCURRENT MULTI-HOSPITAL ISOLATION TEST ────────────────────
    console.log("\n[STEP 10: CONCURRENT TENANT ISOLATION] Verifying Hospital B Cannot Access Hospital A Journey...");

    let crossTenantBlocked = false;
    try {
      await getPatientById(hospitalB.id, patient.id);
    } catch (err) {
      if (err instanceof TenantMismatchError) crossTenantBlocked = true;
    }
    assert(
      crossTenantBlocked,
      "Tenant Isolation: Hospital B is Strictly Forbidden from Viewing Patient Record Journey"
    );

    let crossTenantInvoiceBlocked = false;
    try {
      await getInvoiceById(hospitalB.id, invoice.id);
    } catch (err) {
      if (err instanceof TenantMismatchError) crossTenantInvoiceBlocked = true;
    }
    assert(
      crossTenantInvoiceBlocked,
      "Tenant Isolation: Hospital B is Strictly Forbidden from Accessing Financial Invoices & Receipts"
    );

    console.log(`\n==========================================================================`);
    console.log(`E2E PATIENT JOURNEY TEST RESULTS: ${passed} Passed, ${failed} Failed`);
    console.log(`==========================================================================\n`);

    if (failed > 0) process.exit(1);
  } catch (error) {
    console.error("E2E Journey test execution failed:", error);
    process.exit(1);
  }
}

runEndToEndPatientJourneyTest();
