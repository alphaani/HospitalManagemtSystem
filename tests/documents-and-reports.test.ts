import { prisma } from "../src/lib/db";
import {
  getReceiptDocumentData,
  getInvoiceDocumentData,
  getPatientStatementDocumentData,
  getMedicalHistoryDocumentData,
  getLaboratoryReportDocumentData,
  getPaymentReportDocumentData,
  getDebtReportDocumentData,
  getHospitalReportDocumentData,
} from "../src/server/data-access/documents";
import { createInvoice, recordPayment } from "../src/server/data-access/billing";
import { createVisit, startVisit } from "../src/server/data-access/visits";
import { createConsultation, requestLabTests, createPrescription } from "../src/server/data-access/consultations";
import { acceptLabRequest, collectLabSample, completeLabTest } from "../src/server/data-access/laboratory";

async function runDocumentGenerationTests() {
  console.log("\n📄 Running Phase 10: PDF & Document Generation Tests...\n");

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
    // 1. Setup Data
    const hospitals = await prisma.hospital.findMany({ take: 2 });
    if (hospitals.length < 2) throw new Error("Need 2 seed hospitals.");
    const hospitalA = hospitals[0];
    const hospitalB = hospitals[1];

    const doctorA = await prisma.staff.findFirst({
      where: { hospitalId: hospitalA.id, professionalRole: "DOCTOR" },
    });
    if (!doctorA) throw new Error("Doctor not found.");

    const patientA = await prisma.patient.findFirst({
      where: { hospitalId: hospitalA.id },
    });
    if (!patientA) throw new Error("Patient not found.");

    let cashierA = await prisma.staff.findFirst({
      where: { hospitalId: hospitalA.id, professionalRole: "CASHIER" },
    });
    if (!cashierA) {
      cashierA = await prisma.staff.create({
        data: {
          hospitalId: hospitalA.id,
          staffId: "CSH-991",
          fullName: "Emily Davis",
          phone: "555-0199",
          email: "cashier2@metrogeneral.org",
          gender: "FEMALE",
          professionalRole: "CASHIER",
        },
      });
    }

    let labTechA = await prisma.staff.findFirst({
      where: { hospitalId: hospitalA.id, professionalRole: "LAB_TECHNICIAN" },
    });
    if (!labTechA) {
      labTechA = await prisma.staff.create({
        data: {
          hospitalId: hospitalA.id,
          staffId: "LAB-991",
          fullName: "Marcus Vance",
          phone: "555-0188",
          email: "tech2@metrogeneral.org",
          gender: "MALE",
          professionalRole: "LAB_TECHNICIAN",
        },
      });
    }

    // Create a complete clinical and financial encounter for comprehensive document testing
    const visit = await createVisit(hospitalA.id, {
      patientId: patientA.id,
      priority: "NORMAL",
      complaint: "Routine Executive Health Checkup",
      status: "WAITING",
    });
    await startVisit(hospitalA.id, visit.id, doctorA.id);
    const consultation = await createConsultation(hospitalA.id, visit.id, doctorA.id);
    if (!consultation) throw new Error("Consultation failed");

    await requestLabTests(hospitalA.id, consultation.id, doctorA.id, {
      items: [
        {
          testName: "Lipid Profile Panel",
          testCode: "LAB-LIPID",
          priority: "ROUTINE",
          clinicalNotes: "Cardiovascular risk evaluation",
        },
      ],
    });
    const labRequest = await prisma.labRequest.findFirst({
      where: { consultationId: consultation.id },
    });
    if (!labRequest) throw new Error("Lab request not found");
    await acceptLabRequest(hospitalA.id, labRequest.id, labTechA.id);
    await collectLabSample(hospitalA.id, labRequest.id, labTechA.id, { sampleType: "Venous Blood" });
    await completeLabTest(hospitalA.id, labRequest.id, labTechA.id, {
      result: "Cholesterol: 185 mg/dL (Normal < 200)\nTriglycerides: 140 mg/dL (Normal < 150)\nHDL: 55 mg/dL",
      resultFlag: "NORMAL",
    });

    const prescription = await createPrescription(hospitalA.id, consultation.id, doctorA.id, {
      items: [
        { drugName: "Atorvastatin", dosage: "20mg", route: "ORAL", frequency: "OD (Nightly)", duration: "30 days" },
      ],
    });

    const invoice = await createInvoice(hospitalA.id, cashierA.id, {
      patientId: patientA.id,
      visitId: visit.id,
      notes: "Health package and lipid panel",
      items: [
        { serviceName: "Executive Health Consultation", quantity: 1, unitPrice: 150 },
        { serviceName: "Lipid Profile Panel", quantity: 1, unitPrice: 85 },
      ],
    });

    const payment = await recordPayment(hospitalA.id, cashierA.id, {
      invoiceId: invoice.id,
      amount: 235,
      paymentMethod: "CARD",
      transactionReference: "POS-AUTH-991204",
      notes: "Visa settlement at cashier counter",
    });

    // ─── Test 1: Payment Receipt Document Data ────────────────────────────────
    const receiptDoc = await getReceiptDocumentData(hospitalA.id, payment.payment.id);
    assert(
      receiptDoc.documentType === "PAYMENT_RECEIPT" &&
        receiptDoc.hospital.name === hospitalA.name &&
        receiptDoc.patient.fullName === patientA.fullName &&
        receiptDoc.patient.patientId === patientA.patientId &&
        receiptDoc.receiptNumber === payment.payment.receiptNumber &&
        receiptDoc.amount === 235 &&
        receiptDoc.paymentMethod === "CARD" &&
        receiptDoc.cashier.name === cashierA.fullName &&
        receiptDoc.invoice.services.length === 2,
      "Document 1: Payment Receipt contains hospital branding, patient info, services, receipt #, payment method, and cashier"
    );

    // ─── Test 2: Invoice Document Data ────────────────────────────────────────
    const invoiceDoc = await getInvoiceDocumentData(hospitalA.id, invoice.id);
    assert(
      invoiceDoc.documentType === "INVOICE" &&
        invoiceDoc.hospital.name === hospitalA.name &&
        invoiceDoc.invoiceNumber === invoice.invoiceNumber &&
        invoiceDoc.patient.fullName === patientA.fullName &&
        invoiceDoc.totalAmount === 235 &&
        invoiceDoc.paidAmount === 235 &&
        invoiceDoc.outstandingBalance === 0 &&
        invoiceDoc.items.length === 2 &&
        invoiceDoc.billedBy.name === cashierA.fullName,
      "Document 2: Invoice contains hospital branding, invoice #, patient details, itemized table, total, and balance"
    );

    // ─── Test 3: Patient Statement Document Data ──────────────────────────────
    const statementDoc = await getPatientStatementDocumentData(hospitalA.id, patientA.id);
    assert(
      statementDoc.documentType === "PATIENT_STATEMENT" &&
        statementDoc.patient.fullName === patientA.fullName &&
        statementDoc.visits.length >= 1 &&
        statementDoc.labTests.length >= 1 &&
        statementDoc.prescriptions.length >= 1 &&
        statementDoc.invoices.length >= 1 &&
        statementDoc.payments.length >= 1 &&
        statementDoc.financialSummary.totalInvoiced >= 235,
      "Document 3: Patient Statement compiles visits, lab tests, prescriptions, invoices, payments, and balances"
    );

    // ─── Test 4: Medical Health Record Document Data ───────────────────────────
    const medHistoryDoc = await getMedicalHistoryDocumentData(hospitalA.id, patientA.id);
    assert(
      medHistoryDoc.documentType === "MEDICAL_HISTORY" &&
        medHistoryDoc.patient.fullName === patientA.fullName &&
        medHistoryDoc.clinicalEncounters.length >= 1 &&
        medHistoryDoc.laboratoryReports.length >= 1 &&
        medHistoryDoc.medicationRegimens.length >= 1,
      "Document 4: Medical History compiles clinical encounters, observations, diagnoses, lab reports, and medication regimens"
    );

    // ─── Test 5: Laboratory Report Document Data ──────────────────────────────
    const labDoc = await getLaboratoryReportDocumentData(hospitalA.id, labRequest.id);
    assert(
      labDoc.documentType === "LABORATORY_REPORT" &&
        labDoc.hospital.name === hospitalA.name &&
        labDoc.testName === "Lipid Profile Panel" &&
        labDoc.sampleType === "Venous Blood" &&
        labDoc.resultFlag === "NORMAL" &&
        labDoc.orderingDoctor.name === doctorA.fullName &&
        labDoc.technician?.name === labTechA.fullName,
      "Document 5: Laboratory Report contains hospital branding, specimen type, test findings, panic flags, and analyst details"
    );

    // ─── Test 6: Payment Revenue Report Document Data ─────────────────────────
    const paymentReportDoc = await getPaymentReportDocumentData(hospitalA.id);
    assert(
      paymentReportDoc.documentType === "PAYMENT_REPORT" &&
        paymentReportDoc.hospital.name === hospitalA.name &&
        paymentReportDoc.summary.totalCollected >= 235 &&
        paymentReportDoc.summary.transactionCount >= 1 &&
        "CARD" in paymentReportDoc.summary.methodBreakdown,
      "Document 6: Payment Revenue Report aggregates collections, transaction counts, and payment method breakdowns"
    );

    // ─── Test 7: Debt & Accounts Receivable Report Document Data ───────────────
    // Create an unsettled invoice to test debt report
    const debtInvoice = await createInvoice(hospitalA.id, cashierA.id, {
      patientId: patientA.id,
      items: [{ serviceName: "Pending Surgery Co-Pay", quantity: 1, unitPrice: 400 }],
    });
    const debtReportDoc = await getDebtReportDocumentData(hospitalA.id);
    assert(
      debtReportDoc.documentType === "DEBT_REPORT" &&
        debtReportDoc.summary.totalOutstanding >= 400 &&
        debtReportDoc.unsettledInvoices.some((i) => i.id === debtInvoice.id),
      "Document 7: Debt Report itemizes unsettled invoices, patient details, and outstanding balances"
    );

    // ─── Test 8: Executive Hospital Operations Report Document Data ───────────
    const hospitalReportDoc = await getHospitalReportDocumentData(hospitalA.id);
    assert(
      hospitalReportDoc.documentType === "HOSPITAL_REPORT" &&
        hospitalReportDoc.operationalMetrics.totalRegisteredPatients >= 1 &&
        hospitalReportDoc.operationalMetrics.totalClinicalEncounters >= 1 &&
        hospitalReportDoc.operationalMetrics.totalCompletedConsultations >= 1 &&
        hospitalReportDoc.operationalMetrics.totalDiagnosticLabTests >= 1 &&
        hospitalReportDoc.departments.length >= 1,
      "Document 8: Hospital Executive Operations Report compiles patient counts, consultations, labs, and department stats"
    );

    // ─── Test 9: Multi-Tenant Cross-Hospital Isolation ────────────────────────
    let tenantViolationCaught = false;
    try {
      await getReceiptDocumentData(hospitalB.id, payment.payment.id);
    } catch {
      tenantViolationCaught = true;
    }
    assert(
      tenantViolationCaught,
      "Multi-Tenant Isolation: Hospital B cannot access or generate document records for Hospital A"
    );

    console.log(`\n=========================================`);
    console.log(`Phase 10 Test Results: ${passed} Passed, ${failed} Failed`);
    console.log(`=========================================\n`);

    if (failed > 0) process.exit(1);
  } catch (error) {
    console.error("Test execution failed:", error);
    process.exit(1);
  }
}

runDocumentGenerationTests();
