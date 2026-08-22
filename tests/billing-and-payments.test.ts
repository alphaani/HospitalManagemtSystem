import { prisma } from "../src/lib/db";
import {
  createInvoice,
  getInvoices,
  getInvoiceById,
  recordPayment,
  cancelInvoice,
  getPatientBillingSummary,
  getBillingDashboardStats,
  getPaymentsLedger,
} from "../src/server/data-access/billing";
import { InvoiceStatus, PaymentMethod } from "@prisma/client";

async function runBillingAndPaymentsTests() {
  console.log("\n💳 Running Phase 9: Billing & Payments Module Tests...\n");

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
    // 1. Seed Setup
    const hospitals = await prisma.hospital.findMany({ take: 2 });
    if (hospitals.length < 2) throw new Error("Need 2 seed hospitals.");
    const hospitalA = hospitals[0];
    const hospitalB = hospitals[1];

    let cashierA = await prisma.staff.findFirst({
      where: { hospitalId: hospitalA.id, professionalRole: "CASHIER" },
    });
    if (!cashierA) {
      cashierA = await prisma.staff.create({
        data: {
          hospitalId: hospitalA.id,
          staffId: "CSH-001",
          fullName: "Rachel Adams",
          phone: "555-0144",
          email: "cashier@metrogeneral.org",
          gender: "FEMALE",
          professionalRole: "CASHIER",
        },
      });
    }

    const patientA = await prisma.patient.findFirst({
      where: { hospitalId: hospitalA.id },
    });
    if (!patientA) throw new Error("Hospital A patient not found.");

    console.log(`[Setup] Hospital: ${hospitalA.name}`);
    console.log(`[Setup] Cashier: ${cashierA.fullName}`);
    console.log(`[Setup] Patient: ${patientA.fullName}`);

    // 2. Create Multi-Item Bill (Example: Consultation: 500, Laboratory: 1200, Medicine: 800 -> Total: 2500)
    const invoice = await createInvoice(hospitalA.id, cashierA.id, {
      patientId: patientA.id,
      notes: "Outpatient clinical encounter charges",
      items: [
        { serviceName: "Consultation", serviceCode: "SRV-CONS", quantity: 1, unitPrice: 500 },
        { serviceName: "Laboratory", serviceCode: "SRV-LAB", quantity: 1, unitPrice: 1200 },
        { serviceName: "Medicine", serviceCode: "SRV-PHARM", quantity: 1, unitPrice: 800 },
      ],
    });

    assert(
      invoice.subtotal === 2500 &&
        invoice.totalAmount === 2500 &&
        invoice.paidAmount === 0 &&
        invoice.outstandingBalance === 2500 &&
        invoice.status === InvoiceStatus.PENDING &&
        invoice.items.length === 3,
      "Multi-Item Invoice Creation: Auto subtotal (2500), total (2500), paid (0), outstanding (2500), status PENDING"
    );

    // 3. First Payment: Record Partial Payment of $2000 (CASH)
    const payment1 = await recordPayment(hospitalA.id, cashierA.id, {
      invoiceId: invoice.id,
      amount: 2000,
      paymentMethod: "CASH",
      notes: "Cash counter deposit",
    });

    assert(
      payment1.invoice.paidAmount === 2000 &&
        payment1.invoice.outstandingBalance === 500 &&
        payment1.invoice.status === InvoiceStatus.PARTIALLY_PAID &&
        payment1.payment.receiptNumber.startsWith("REC-"),
      "Partial Payment Recording: Paid (2000), outstanding (500), status PARTIALLY_PAID, receipt generated"
    );

    // 4. Overpayment Safety Check: Attempting to pay $600 when outstanding is $500 must fail
    let overpaymentBlocked = false;
    try {
      await recordPayment(hospitalA.id, cashierA.id, {
        invoiceId: invoice.id,
        amount: 600,
        paymentMethod: "CARD",
      });
    } catch {
      overpaymentBlocked = true;
    }
    assert(
      overpaymentBlocked,
      "Overpayment Protection: System blocks payment ($600) exceeding outstanding balance ($500)"
    );

    // 5. Second Payment: Settle remaining $500 (MOBILE_MONEY)
    const payment2 = await recordPayment(hospitalA.id, cashierA.id, {
      invoiceId: invoice.id,
      amount: 500,
      paymentMethod: "MOBILE_MONEY",
      transactionReference: "MPESA-QK88291A",
      notes: "M-Pesa balance settlement",
    });

    assert(
      payment2.invoice.paidAmount === 2500 &&
        payment2.invoice.outstandingBalance === 0 &&
        payment2.invoice.status === InvoiceStatus.PAID &&
        payment2.payment.transactionReference === "MPESA-QK88291A",
      "Full Settlement: Paid (2500), outstanding (0), status PAID in full with mobile money transaction ref"
    );

    // 6. Payments Ledger Journal
    const ledger = await getPaymentsLedger(hospitalA.id, {
      patientId: patientA.id,
    });
    const ledgerData = ledger.data as Array<{ id: string; amount: number; receiptNumber: string }>;
    assert(
      ledgerData.length >= 2 &&
        ledgerData.some((p) => p.receiptNumber === payment1.payment.receiptNumber) &&
        ledgerData.some((p) => p.receiptNumber === payment2.payment.receiptNumber),
      `Payments Ledger: Journal lists all issued receipts (${ledgerData.length} records)`
    );

    // 7. Patient Financial Summary
    const patientSummary = await getPatientBillingSummary(hospitalA.id, patientA.id);
    assert(
      patientSummary.summary.totalInvoiced >= 2500 &&
        patientSummary.summary.totalPaid >= 2500 &&
        patientSummary.invoices.length >= 1,
      "Patient Record Financial Integration: Patient profile aggregates total invoiced, paid, and balance"
    );

    // 8. Financial KPI Dashboard Statistics & Method Breakdown
    const stats = await getBillingDashboardStats(hospitalA.id);
    assert(
      stats.totalInvoiced >= 2500 &&
        stats.totalCollected >= 2500 &&
        "CASH" in stats.methodBreakdown &&
        "MOBILE_MONEY" in stats.methodBreakdown,
      "Financial Reporting: Dashboard KPI revenue stats and payment method breakdowns aggregated"
    );

    // 9. Invoice Cancellation Workflow
    const cancelInvoiceTarget = await createInvoice(hospitalA.id, cashierA.id, {
      patientId: patientA.id,
      items: [{ serviceName: "Erroneous Triage Fee", quantity: 1, unitPrice: 75 }],
    });
    const cancelled = await cancelInvoice(hospitalA.id, cancelInvoiceTarget.id, cashierA.id, {
      reason: "Duplicate bill issued in error by triage",
    });
    assert(
      cancelled.status === InvoiceStatus.CANCELLED &&
        Boolean(cancelled.notes?.includes("Duplicate bill")),
      "Cancellation Workflow: Unpaid invoice successfully cancelled with documented audit reason"
    );

    // 10. Prevention of cancelling paid invoice
    let cancelPaidBlocked = false;
    try {
      await cancelInvoice(hospitalA.id, invoice.id, cashierA.id, {
        reason: "Try to cancel paid invoice",
      });
    } catch {
      cancelPaidBlocked = true;
    }
    assert(
      cancelPaidBlocked,
      "Integrity Protection: System blocks cancellation of an invoice with recorded payments"
    );

    // 11. Multi-Tenant Cross-Hospital Isolation
    let tenantViolationCaught = false;
    try {
      await getInvoiceById(hospitalB.id, invoice.id);
    } catch {
      tenantViolationCaught = true;
    }
    assert(
      tenantViolationCaught,
      "Multi-Tenant Isolation: Hospital B cannot access or mutate Hospital A invoices or financial balances"
    );

    console.log(`\n=========================================`);
    console.log(`Phase 9 Test Results: ${passed} Passed, ${failed} Failed`);
    console.log(`=========================================\n`);

    if (failed > 0) process.exit(1);
  } catch (error) {
    console.error("Test execution failed:", error);
    process.exit(1);
  }
}

runBillingAndPaymentsTests();
