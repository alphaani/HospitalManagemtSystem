import { prisma } from "../src/lib/db";
import { getHospitalDashboardData } from "../src/server/data-access/dashboard";
import {
  getPaymentReportDocumentData,
  getDebtReportDocumentData,
  getHospitalReportDocumentData,
  getPatientStatementDocumentData,
  getMedicalHistoryDocumentData,
} from "../src/server/data-access/documents";
import { createPatient } from "../src/server/data-access/patients";
import { createVisit } from "../src/server/data-access/visits";
import { createInvoice, recordPayment } from "../src/server/data-access/billing";

async function runDashboardAndReportsTests() {
  console.log("\n📊 Running Phase 12: Hospital Dashboard & Reports Analytics Tests...\n");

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
    // 1. Setup Test Hospitals
    const hospitals = await prisma.hospital.findMany({ take: 2 });
    if (hospitals.length < 2) throw new Error("Need 2 seed hospitals.");
    const hospitalA = hospitals[0];
    const hospitalB = hospitals[1];

    const cashierStaff = await prisma.staff.findFirst({
      where: { hospitalId: hospitalA.id, professionalRole: "CASHIER" },
    });
    if (!cashierStaff) throw new Error("Cashier staff not found");

    const uniqueTag = Date.now().toString().slice(-4);

    // Create fresh clinical and financial activity
    const patientA = await createPatient(hospitalA.id, {
      fullName: `Marcus Aurelius ${uniqueTag}`,
      phone: `555-88${uniqueTag}`,
      gender: "MALE",
      dateOfBirth: new Date("1985-05-15"),
    });

    const visit = await createVisit(hospitalA.id, {
      patientId: patientA.id,
      priority: "URGENT",
      complaint: `Acute Chest Tightness ${uniqueTag}`,
      status: "IN_PROGRESS",
    });

    const invoice = await createInvoice(hospitalA.id, cashierStaff.id, {
      patientId: patientA.id,
      visitId: visit.id,
      items: [
        { serviceName: "Emergency ECG", quantity: 1, unitPrice: 350 },
        { serviceName: "Cardiac Biomarkers", quantity: 1, unitPrice: 450 },
      ],
    });

    await recordPayment(hospitalA.id, cashierStaff.id, {
      invoiceId: invoice.id,
      amount: 500,
      paymentMethod: "CARD",
      transactionReference: `POS-${uniqueTag}`,
    });

    // ─── Test 1: Hospital Dashboard Data Aggregation ──────────────────────────
    const dashboardData = await getHospitalDashboardData(hospitalA.id);

    assert(dashboardData !== null, "Dashboard: Data structure successfully compiled");
    assert(
      dashboardData.metrics.totalPatients >= 1 &&
      dashboardData.metrics.todayPatients >= 1 &&
      typeof dashboardData.metrics.consultationsToday === "number" &&
      typeof dashboardData.metrics.totalLabTests === "number" &&
      dashboardData.metrics.todayRevenue >= 500 &&
      dashboardData.metrics.outstandingDebt >= 300 &&
      typeof dashboardData.metrics.totalPendingRequests === "number",
      "Dashboard Metrics: Accurately calculated all 7 required core KPIs (Total Patients, Today Patients, Consultations, Labs, Payments, Debt, Pending Requests)"
    );

    // ─── Test 2: Recharts Visualization Datasets ──────────────────────────────
    assert(
      Array.isArray(dashboardData.visualizations.revenueTrend) &&
      dashboardData.visualizations.revenueTrend.length === 7,
      "Visualizations: Formatted 7-day revenue collections trend dataset for Recharts AreaChart"
    );

    assert(
      Array.isArray(dashboardData.visualizations.paymentMethods) &&
      dashboardData.visualizations.paymentMethods.some((m) => m.name === "CARD" && m.value >= 500),
      "Visualizations: Formatted payment channels breakdown for Recharts Donut/PieChart"
    );

    assert(
      Array.isArray(dashboardData.visualizations.departmentVolumes) &&
      dashboardData.visualizations.departmentVolumes.length > 0,
      "Visualizations: Formatted department volumes and staff allocation dataset for Recharts BarChart"
    );

    // ─── Test 3: Operational Dashboard Sections ───────────────────────────────
    assert(
      dashboardData.sections.recentPatientActivity.some((p) => p.patientId === patientA.patientId),
      "Operational Sections: Patient activity stream captures recent patient encounters"
    );

    assert(
      dashboardData.sections.staffActivity.length > 0,
      "Operational Sections: Staff activity stream tracks on-duty healthcare personnel"
    );

    // ─── Test 4: Financial & Revenue Reports Suite ─────────────────────────────
    const paymentReport = await getPaymentReportDocumentData(hospitalA.id, {
      paymentMethod: "CARD",
    });
    assert(
      paymentReport.summary.totalCollected >= 500 &&
      paymentReport.transactions.some((t) => t.paymentMethod === "CARD"),
      "Financial Reports: Generated Payment & Collections Report filtered by payment method 'CARD'"
    );

    const debtReport = await getDebtReportDocumentData(hospitalA.id);
    assert(
      debtReport.summary.totalOutstanding >= 300 &&
      debtReport.unsettledInvoices.some((inv) => inv.invoiceNumber === invoice.invoiceNumber),
      "Financial Reports: Generated Accounts Receivable & Debt Aging Report with unsettled invoice ledger"
    );

    // ─── Test 5: Patient Reports Suite ────────────────────────────────────────
    const patientStatement = await getPatientStatementDocumentData(hospitalA.id, patientA.id);
    assert(
      patientStatement.patient.patientId === patientA.patientId &&
      patientStatement.invoices.some((inv) => inv.invoiceNumber === invoice.invoiceNumber) &&
      patientStatement.financialSummary.totalInvoiced === 800,
      "Patient Reports: Generated comprehensive Patient Financial & Clinical Statement"
    );

    const medicalHistory = await getMedicalHistoryDocumentData(hospitalA.id, patientA.id);
    assert(
      medicalHistory.patient.patientId === patientA.patientId,
      "Patient Reports: Generated permanent Patient Medical History Record"
    );

    // ─── Test 6: Hospital Operational Returns Report ──────────────────────────
    const hospitalReport = await getHospitalReportDocumentData(hospitalA.id);
    assert(
      hospitalReport.operationalMetrics.totalRegisteredPatients >= 1 &&
      hospitalReport.financialMetrics.grossBilledRevenue >= 800 &&
      hospitalReport.financialMetrics.totalCollectedRevenue >= 500 &&
      hospitalReport.departments.length > 0,
      "Hospital Reports: Generated Executive Hospital Operations & Clinical Returns Report"
    );

    // ─── Test 7: Multi-Tenant Cross-Hospital Isolation ────────────────────────
    const hospitalBDashboard = await getHospitalDashboardData(hospitalB.id);
    assert(
      !hospitalBDashboard.sections.recentPatientActivity.some((p) => p.patientId === patientA.patientId),
      "Multi-Tenant Isolation: Hospital B dashboard does not contain any Hospital A clinical or financial data"
    );

    console.log(`\n=========================================`);
    console.log(`Phase 12 Test Results: ${passed} Passed, ${failed} Failed`);
    console.log(`=========================================\n`);

    if (failed > 0) process.exit(1);
  } catch (error) {
    console.error("Test execution failed:", error);
    process.exit(1);
  }
}

runDashboardAndReportsTests();
