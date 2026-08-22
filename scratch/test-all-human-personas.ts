import { prisma } from "../src/lib/db";
import { loginUser } from "../src/server/auth/service";
import { getOrCreateStaffIdForSession } from "../src/server/data-access/staff-resolver";
import { createPatient, getPatients } from "../src/server/data-access/patients";
import { createVisit, getDepartmentQueue, startVisit } from "../src/server/data-access/visits";
import {
  createConsultation,
  saveDraft,
  requestLabTests,
  createPrescription,
  signOffConsultation,
} from "../src/server/data-access/consultations";
import {
  acceptLabRequest,
  collectLabSample,
  startProcessingLabTest,
  completeLabTest,
  getLabRequestsQueue,
} from "../src/server/data-access/laboratory";
import {
  acceptPrescription,
  dispensePrescription,
  getPrescriptionsQueue,
} from "../src/server/data-access/pharmacy";
import {
  createInvoice,
  recordPayment,
  getInvoices,
  getPatientBillingSummary,
} from "../src/server/data-access/billing";
import { getReceiptDocumentData, getInvoiceDocumentData } from "../src/server/data-access/documents";
import { getHospitalDashboardData } from "../src/server/data-access/dashboard";
import { getAuditLogsByHospital } from "../src/server/data-access/audit-logs";

async function testAllHumanPersonas() {
  console.log("==========================================================================");
  console.log("🏥 SIMULATING COMPLETE HUMAN USER PERSONA WORKFLOWS & TASKS");
  console.log("==========================================================================\n");

  let totalTests = 0;
  let passedTests = 0;
  let failedTests = 0;

  function assertTask(step: string, success: boolean, detail: string) {
    totalTests++;
    if (success) {
      passedTests++;
      console.log(`  ✅ [PASS] ${step}`);
      console.log(`     └─ ${detail}`);
    } else {
      failedTests++;
      console.error(`  ❌ [FAIL] ${step}`);
      console.error(`     └─ ${detail}`);
    }
  }

  try {
    // ══════════════════════════════════════════════════════════════════════════
    // PERSONA 1: RECEPTIONIST (Marcus Holloway - reception@apexhealth.org)
    // ══════════════════════════════════════════════════════════════════════════
    console.log("👤 PERSONA 1: RECEPTIONIST (Marcus Holloway)");
    console.log("   Tasks: Login, Register Patient, Check Queue, Issue Visit Ticket\n");

    const receptionLogin = await loginUser({
      email: "reception@apexhealth.org",
      password: "Recept@Apex2025!",
    });
    assertTask(
      "Receptionist Authentication",
      receptionLogin.user.role === "RECEPTIONIST",
      `Authenticated as ${receptionLogin.user.name} (${receptionLogin.user.email})`
    );

    const hospitalId = receptionLogin.user.hospitalId;

    // 1.1 Register a new patient
    const uniquePhone = `+252 61 ${Math.floor(1000000 + Math.random() * 9000000)}`;
    const newPatient = await createPatient(hospitalId, {
      fullName: "Faadumo Axmed Cali",
      phone: uniquePhone,
      gender: "FEMALE",
      dateOfBirth: "1994-06-15",
      address: "Hodan District, Mogadishu",
      emergencyContact: "Axmed Cali (Aabe) - +252 61 5551122",
      medicalHistory: "No known drug allergies. Mild seasonal asthma.",
    });

    assertTask(
      "Patient Registration",
      Boolean(newPatient.id && newPatient.patientId.startsWith("PT-")),
      `Created patient record ${newPatient.fullName} (${newPatient.patientId})`
    );

    // 1.2 Find Emergency / OPD Department
    const opdDept = await prisma.department.findFirst({
      where: { hospitalId, name: { contains: "Emergency" } },
    });
    const doctorStaff = await prisma.staff.findFirst({
      where: { hospitalId, professionalRole: "DOCTOR" },
    });

    // 1.3 Create Visit & Ticket
    const newVisit = await createVisit(hospitalId, {
      patientId: newPatient.id,
      departmentId: opdDept?.id || null,
      doctorId: doctorStaff?.id || null,
      priority: "URGENT",
      complaint: "Dhibaatada neefsashada iyo qandho daran (Severe fever & dyspnea)",
      symptoms: "Qandho 39°C, qufac qalalan, iyo daal",
    });

    assertTask(
      "Visit & Queue Ticket Generation",
      Boolean(newVisit.id && newVisit.queueNumber.startsWith("Q-")),
      `Issued Ticket ${newVisit.queueNumber} with priority ${newVisit.priority} for Dept: ${opdDept?.name || "OPD"}`
    );

    // ══════════════════════════════════════════════════════════════════════════
    // PERSONA 2: DOCTOR (Dr. Alexander Hayes - dr.hayes@apexhealth.org)
    // ══════════════════════════════════════════════════════════════════════════
    console.log("\n👤 PERSONA 2: PHYSICIAN / DOCTOR (Dr. Alexander Hayes)");
    console.log("   Tasks: View Queue, Start Consultation, Order Labs, e-Prescribe, Sign Off\n");

    const doctorLogin = await loginUser({
      email: "dr.hayes@apexhealth.org",
      password: "Doctor@Apex2025!",
    });
    assertTask(
      "Doctor Authentication",
      doctorLogin.user.role === "DOCTOR",
      `Authenticated as ${doctorLogin.user.name} (${doctorLogin.user.email})`
    );

    // 2.1 Doctor starts visit
    const startedVisit = await startVisit(hospitalId, newVisit.id, doctorStaff!.id);
    assertTask(
      "Doctor Starts Clinical Encounter",
      startedVisit.status === "IN_PROGRESS",
      `Visit status changed to ${startedVisit.status}`
    );

    // 2.2 Create Consultation & Draft Notes
    const consultation = await createConsultation(hospitalId, newVisit.id, doctorStaff!.id);
    const draftConsultation = await saveDraft(hospitalId, consultation!.id, doctorStaff!.id, {
      chiefComplaint: "High fever (39.2°C), productive cough, shortness of breath",
      symptoms: "Chills, chest discomfort on inspiration, tachypnea",
      observations: "BP 125/82 mmHg, HR 104 bpm, SpO2 94% on room air, bronchial breath sounds right base",
      diagnosis: "Community-Acquired Pneumonia (Provisional)",
      treatmentPlan: "Order CBC and CRP labs. Start empirical antibiotic therapy and bronchodilator.",
    });

    assertTask(
      "Doctor Saves Examination Draft",
      draftConsultation.status === "DRAFT" && Boolean(draftConsultation.diagnosis),
      `Saved diagnosis: ${draftConsultation.diagnosis}`
    );

    // 2.3 Order Lab Tests
    const labOrder = await requestLabTests(hospitalId, consultation!.id, doctorStaff!.id, {
      items: [
        { testName: "Complete Blood Count (CBC with Diff)", testCode: "CBC", priority: "URGENT", clinicalNotes: "Evaluate leukocytosis and left shift" },
        { testName: "C-Reactive Protein (Quantitative)", testCode: "CRP", priority: "URGENT", clinicalNotes: "Assess inflammatory response" },
      ],
    });

    assertTask(
      "Doctor Dispatches Lab Investigation Order",
      labOrder.count === 2,
      "Dispatched 2 urgent diagnostic orders (CBC, CRP) to Laboratory Workstation"
    );

    // ══════════════════════════════════════════════════════════════════════════
    // PERSONA 3: LAB TECHNICIAN (Priya Sharma - p.sharma@apexhealth.org)
    // ══════════════════════════════════════════════════════════════════════════
    console.log("\n👤 PERSONA 3: LABORATORY TECHNICIAN (Priya Sharma, MLS)");
    console.log("   Tasks: View Lab Queue, Accept Requisition, Collect Sample, Enter Findings\n");

    const labLogin = await loginUser({
      email: "p.sharma@apexhealth.org",
      password: "LabTech@Apex2025!",
    });
    assertTask(
      "Lab Technician Authentication",
      labLogin.user.role === "LAB_TECHNICIAN",
      `Authenticated as ${labLogin.user.name} (${labLogin.user.email})`
    );

    const labStaffId = await getOrCreateStaffIdForSession({
      sub: labLogin.user.id,
      email: labLogin.user.email,
      name: labLogin.user.name,
      role: labLogin.user.role,
      hospitalId,
    });

    // 3.1 Fetch pending lab tests for our patient
    const pendingLabs = await prisma.labRequest.findMany({
      where: { consultationId: consultation!.id },
    });
    const cbcTest = pendingLabs.find((l) => l.testCode === "CBC")!;
    const crpTest = pendingLabs.find((l) => l.testCode === "CRP")!;

    // 3.2 Accept CBC test
    const acceptedCbc = await acceptLabRequest(hospitalId, cbcTest.id, labStaffId, {
      technicianNotes: "Specimen tube barcoded and assigned to Sysmex XN analyzer",
    });
    assertTask(
      "Lab Tech Accepts Requisition",
      acceptedCbc.status === "ACCEPTED",
      `Requisition ${acceptedCbc.testName} status: ${acceptedCbc.status}`
    );

    // 3.3 Collect Blood Specimen
    const sampledCbc = await collectLabSample(hospitalId, cbcTest.id, labStaffId, {
      sampleType: "Venous Whole Blood (K2-EDTA Purple Top)",
      sampleNotes: "Clean draw from right cephalic vein, no clotting observed",
    });
    assertTask(
      "Specimen Collection & Barcode",
      sampledCbc.status === "SAMPLE_COLLECTED",
      `Sample logged: ${sampledCbc.sampleType}`
    );

    // 3.4 Start Processing
    const processingCbc = await startProcessingLabTest(hospitalId, cbcTest.id, labStaffId, {
      technicianNotes: "Automated 5-part differential run",
    });
    assertTask(
      "Analyzer Processing Started",
      processingCbc.status === "PROCESSING",
      `Status: ${processingCbc.status}`
    );

    // 3.5 Record Diagnostic Results
    const completedCbc = await completeLabTest(hospitalId, cbcTest.id, labStaffId, {
      result: "WBC: 16.4 x10^3/uL (High), Neutrophils: 84% (High), Hemoglobin: 13.8 g/dL, Platelets: 285 x10^3/uL",
      resultFlag: "ABNORMAL",
      technicianNotes: "Leukocytosis with neutrophilia consistent with acute bacterial infection.",
    });
    assertTask(
      "Lab Result Verified & Signed Off",
      completedCbc.status === "COMPLETED" && completedCbc.resultFlag === "ABNORMAL",
      `Findings: ${completedCbc.result}`
    );

    // Also complete CRP quickly
    await acceptLabRequest(hospitalId, crpTest.id, labStaffId);
    await collectLabSample(hospitalId, crpTest.id, labStaffId, { sampleType: "Serum Gel Tube" });
    await startProcessingLabTest(hospitalId, crpTest.id, labStaffId);
    await completeLabTest(hospitalId, crpTest.id, labStaffId, {
      result: "CRP: 68 mg/L (Reference: <5.0 mg/L - Markedly Elevated)",
      resultFlag: "ABNORMAL",
    });

    // ══════════════════════════════════════════════════════════════════════════
    // DOCTOR COMPLETES ENCOUNTER & PRESCRIBES
    // ══════════════════════════════════════════════════════════════════════════
    console.log("\n👤 DOCTOR RESUMES (Reviews Labs & Signs Off Prescription)");

    const createdRx = await createPrescription(hospitalId, consultation!.id, doctorStaff!.id, {
      notes: "Complete full 7-day course of antibiotics. Drink plenty of warm fluids.",
      items: [
        {
          drugName: "Amoxicillin-Clavulanate (Augmentin)",
          dosage: "1000mg (875/125)",
          route: "ORAL",
          frequency: "Twice Daily (BD)",
          duration: "7 Days",
          quantity: "14 Tablets",
          instructions: "Take 1 tablet every 12 hours with meals",
        },
        {
          drugName: "Salbutamol Inhaler (Ventolin)",
          dosage: "100mcg/puff",
          route: "INHALATION",
          frequency: "As Needed (PRN)",
          duration: "30 Days",
          quantity: "1 Inhaler",
          instructions: "Inhale 2 puffs every 4-6 hours as needed for wheezing",
        },
      ],
    });

    assertTask(
      "Doctor Prescribes Medication (e-Prescription)",
      createdRx.items.length === 2 && createdRx.status === "PENDING",
      `Dispatched e-Prescription (ID: ${createdRx.id}) to Hospital Pharmacy`
    );

    const signedConsult = await signOffConsultation(hospitalId, consultation!.id, doctorStaff!.id, {
      chiefComplaint: "High fever and productive cough",
      diagnosis: "Right Lower Lobe Bacterial Pneumonia",
      treatmentPlan: "Oral Amoxicillin-Clavulanate 1g BD x 7 days, Salbutamol PRN, follow up in 5 days if not improving.",
      notes: "Patient educated on warning signs (worsening dyspnea, blue lips).",
    });

    assertTask(
      "Doctor Signs Off Consultation Encounter",
      signedConsult.status === "SIGNED_OFF",
      `Consultation permanently sealed and signed at ${signedConsult.signedAt?.toISOString()}`
    );

    // ══════════════════════════════════════════════════════════════════════════
    // PERSONA 4: PHARMACIST (David Chen - d.chen@apexhealth.org)
    // ══════════════════════════════════════════════════════════════════════════
    console.log("\n👤 PERSONA 4: PHARMACIST (David Chen, PharmD)");
    console.log("   Tasks: View Pharmacy Queue, Accept Prescription, Dispense Medication\n");

    const pharmacyLogin = await loginUser({
      email: "d.chen@apexhealth.org",
      password: "Pharma@Apex2025!",
    });
    assertTask(
      "Pharmacist Authentication",
      pharmacyLogin.user.role === "PHARMACIST",
      `Authenticated as ${pharmacyLogin.user.name} (${pharmacyLogin.user.email})`
    );

    const pharmStaffId = await getOrCreateStaffIdForSession({
      sub: pharmacyLogin.user.id,
      email: pharmacyLogin.user.email,
      name: pharmacyLogin.user.name,
      role: pharmacyLogin.user.role,
      hospitalId,
    });

    // 4.1 Accept prescription
    const acceptedRx = await acceptPrescription(hospitalId, createdRx.id, pharmStaffId, {
      pharmacistNotes: "Verified no penicillin allergy in medical history. Ready to dispense.",
    });
    assertTask(
      "Pharmacist Accepts Prescription",
      acceptedRx.status === "PROCESSING" || acceptedRx.status === "ACTIVE",
      `Prescription status: ${acceptedRx.status}`
    );

    // 4.2 Dispense prescription with batch numbers
    const dispensedRx = await dispensePrescription(hospitalId, createdRx.id, pharmStaffId, {
      pharmacistNotes: "Dispensed Augmentin Lot#AUG-2026-904 and Ventolin Lot#VEN-8812. Counselled patient on usage.",
      items: acceptedRx.items.map((it) => ({
        itemId: it.id,
        dispensedQuantity: it.quantity,
        batchNumber: `LOT-2026-${Math.floor(1000 + Math.random() * 9000)}`,
        itemStatus: "DISPENSED" as const,
      })),
    });
    assertTask(
      "Pharmacist Dispenses Medications",
      dispensedRx.status === "DISPENSED",
      `All ${dispensedRx.items.length} items dispensed with batch numbers`
    );

    // ══════════════════════════════════════════════════════════════════════════
    // PERSONA 5: CASHIER & ACCOUNTANT (James Okoro & Clara Oswald)
    // ══════════════════════════════════════════════════════════════════════════
    console.log("\n👤 PERSONA 5: CASHIER & BILLING (James Okoro - j.okoro@apexhealth.org)");
    console.log("   Tasks: Issue Multi-Service Bill, Record Payment, Generate Receipt\n");

    const cashierLogin = await loginUser({
      email: "j.okoro@apexhealth.org",
      password: "Cashier@Apex2025!",
    });
    assertTask(
      "Cashier Authentication",
      cashierLogin.user.role === "CASHIER",
      `Authenticated as ${cashierLogin.user.name} (${cashierLogin.user.email})`
    );

    const cashierStaffId = await getOrCreateStaffIdForSession({
      sub: cashierLogin.user.id,
      email: cashierLogin.user.email,
      name: cashierLogin.user.name,
      role: cashierLogin.user.role,
      hospitalId,
    });

    // 5.1 Create itemized invoice for consultation + labs + medications
    const newInvoice = await createInvoice(hospitalId, cashierStaffId, {
      patientId: newPatient.id,
      visitId: newVisit.id,
      tax: 0,
      discount: 0,
      notes: "Standard clinical care package: Emergency consultation, bloodwork, and 7-day antibiotic course",
      items: [
        { serviceName: "Emergency Physician Consultation", serviceCode: "CONS-ER", quantity: 1, unitPrice: 50 },
        { serviceName: "Complete Blood Count (CBC)", serviceCode: "LAB-CBC", quantity: 1, unitPrice: 30 },
        { serviceName: "C-Reactive Protein (CRP)", serviceCode: "LAB-CRP", quantity: 1, unitPrice: 25 },
        { serviceName: "Amoxicillin-Clavulanate 1g (14 Tabs)", serviceCode: "PHARM-AUG", quantity: 1, unitPrice: 35 },
        { serviceName: "Salbutamol Inhaler 100mcg", serviceCode: "PHARM-VENT", quantity: 1, unitPrice: 20 },
      ],
    });

    assertTask(
      "Cashier Generates Itemized Invoice",
      newInvoice.totalAmount === 160 && newInvoice.status === "PENDING",
      `Invoice #${newInvoice.invoiceNumber} total: $${newInvoice.totalAmount.toFixed(2)}, Outstanding: $${newInvoice.outstandingBalance.toFixed(2)}`
    );

    // 5.2 Record full payment via Mobile Money (EVC Plus)
    const paymentResult = await recordPayment(hospitalId, cashierStaffId, {
      invoiceId: newInvoice.id,
      amount: 160,
      paymentMethod: "MOBILE_MONEY",
      transactionReference: "EVC-TXN-99882314",
      notes: "Settled in full via EVC Plus (+252 61 5551122)",
    });

    assertTask(
      "Cashier Records Payment & Settles Bill",
      paymentResult.invoice.status === "PAID" && paymentResult.invoice.outstandingBalance === 0,
      `Receipt #${paymentResult.payment.receiptNumber} issued for $${paymentResult.payment.amount.toFixed(2)} (${paymentResult.payment.paymentMethod})`
    );

    // 5.3 Verify Official PDF Receipt Generation
    const receiptDoc = await getReceiptDocumentData(hospitalId, paymentResult.payment.id);
    assertTask(
      "Official Branded PDF Receipt Ready",
      Boolean(receiptDoc.hospital.name && receiptDoc.receiptNumber),
      `Hospital: ${receiptDoc.hospital.name} | Total Paid: $${receiptDoc.amount.toFixed(2)}`
    );

    // ══════════════════════════════════════════════════════════════════════════
    // PERSONA 6: HOSPITAL ADMIN (Dr. Eleanor Vance - admin@apexhealth.org)
    // ══════════════════════════════════════════════════════════════════════════
    console.log("\n👤 PERSONA 6: HOSPITAL ADMIN (Dr. Eleanor Vance, MD, MHA)");
    console.log("   Tasks: Executive Analytics, Revenue KPIs, Department Volumes, Audit Logs\n");

    const adminLogin = await loginUser({
      email: "admin@apexhealth.org",
      password: "Admin@Apex2025!",
    });
    assertTask(
      "Hospital Admin Authentication",
      adminLogin.user.role === "HOSPITAL_ADMIN",
      `Authenticated as ${adminLogin.user.name} (${adminLogin.user.email})`
    );

    // 6.1 Executive Analytics
    const dashboardData = await getHospitalDashboardData(hospitalId);
    assertTask(
      "Executive Dashboard Analytics",
      dashboardData.metrics.totalPatients > 0 && dashboardData.metrics.totalRevenue > 0,
      `Total Patients: ${dashboardData.metrics.totalPatients} | Total Revenue: $${dashboardData.metrics.totalRevenue.toFixed(2)} | Consultations Today: ${dashboardData.metrics.consultationsToday}`
    );

    // 6.2 Audit Logs
    const auditLogs = await getAuditLogsByHospital(hospitalId, { limit: 10 });
    assertTask(
      "Security & Audit Trail Verification",
      auditLogs.pagination.total > 0,
      `Captured ${auditLogs.pagination.total} security-audited transactions in immutable audit log`
    );

    // ══════════════════════════════════════════════════════════════════════════
    // SUMMARY
    // ══════════════════════════════════════════════════════════════════════════
    console.log("\n==========================================================================");
    console.log(`🎉 ALL PERSONA WORKFLOW TESTS COMPLETE: ${passedTests} Passed, ${failedTests} Failed (Total: ${totalTests})`);
    console.log("==========================================================================");

    if (failedTests === 0) {
      console.log("🌟 RESULT: Every user persona and their entire workflow operates flawlessly!");
    }
  } catch (error) {
    console.error("FATAL ERROR DURING SIMULATION:", error);
    process.exit(1);
  } finally {
    await prisma.$disconnect();
  }
}

testAllHumanPersonas();
