import { prisma } from "../src/lib/db";

async function runIntegrityCheck() {
  console.log("==============================================");
  console.log("  HMS LOGIC INTEGRITY VERIFICATION REPORT");
  console.log("==============================================\n");

  let passed = 0;
  let failed = 0;

  function check(label: string, value: number, expectedZero = true) {
    if (expectedZero ? value === 0 : value >= 0) {
      console.log(`  ✅ PASS: ${label}: ${value}`);
      passed++;
    } else {
      console.log(`  ❌ FAIL: ${label}: ${value} (expected 0)`);
      failed++;
    }
  }

  try {
    await prisma.$connect();

    // === 1. VISIT STATE INTEGRITY ===
    console.log("--- 1. Visit State Integrity ---");
    const stuckVisits = await prisma.visit.count({
      where: {
        status: "IN_PROGRESS",
        updatedAt: { lt: new Date(Date.now() - 24 * 60 * 60 * 1000) },
      },
    });
    check("Visits stuck >24h in IN_PROGRESS state", stuckVisits);

    // === 2. CONSULTATION STATE INTEGRITY ===
    console.log("\n--- 2. Consultation State Integrity ---");
    const consultationsMissingVisit = await prisma.consultation.count({
      where: { visitId: "" },
    });
    check("Consultations with invalid visitId", consultationsMissingVisit);

    const signedOffConsultationsWithActiveVisit = await prisma.consultation.count({
      where: {
        status: "SIGNED_OFF",
        visit: { status: { in: ["WAITING", "IN_PROGRESS"] } },
      },
    });
    check("SIGNED_OFF consultations with visit still WAITING/IN_PROGRESS", signedOffConsultationsWithActiveVisit);

    // === 3. BILLING INTEGRITY ===
    console.log("\n--- 3. Billing & Payment Integrity ---");
    const invoicesNegativeBalance = await prisma.invoice.count({
      where: { outstandingBalance: { lt: 0 } },
    });
    check("Invoices with NEGATIVE outstanding balance", invoicesNegativeBalance);

    const paidButBalanceRemaining = await prisma.invoice.count({
      where: { status: "PAID", outstandingBalance: { gt: 0.01 } },
    });
    check("PAID invoices with balance > $0.01 remaining", paidButBalanceRemaining);

    const pendingButZeroBalance = await prisma.invoice.count({
      where: {
        status: { in: ["PENDING", "PARTIALLY_PAID"] },
        outstandingBalance: { lte: 0 },
        totalAmount: { gt: 0 },
      },
    });
    check("PENDING/PARTIAL invoices with balance=0 (should be PAID)", pendingButZeroBalance);

    const cancelledWithPayments = await prisma.invoice.count({
      where: {
        status: "CANCELLED",
        payments: { some: {} },
      },
    });
    check("CANCELLED invoices that still have payments recorded", cancelledWithPayments);

    // === 4. LAB REQUEST INTEGRITY ===
    console.log("\n--- 4. Laboratory State Integrity ---");
    const completedLabsWithNoResult = await prisma.labRequest.count({
      where: {
        status: "COMPLETED",
        result: null,
      },
    });
    check("COMPLETED lab requests with no result entered", completedLabsWithNoResult);

    const cancelledLabsMarkedComplete = await prisma.labRequest.count({
      where: {
        status: "CANCELLED",
        result: { not: null },
      },
    });
    // just informational
    console.log(`  ℹ️  INFO: Cancelled labs with partial results: ${cancelledLabsMarkedComplete}`);

    // === 5. PRESCRIPTION INTEGRITY ===
    console.log("\n--- 5. Pharmacy State Integrity ---");
    const dispensedWithNoDispensedBy = await prisma.prescription.count({
      where: {
        status: "DISPENSED",
        pharmacistId: null,
      },
    });
    check("DISPENSED prescriptions missing dispensedBy staff", dispensedWithNoDispensedBy);

    // === 6. TENANT ISOLATION SPOT CHECK ===
    console.log("\n--- 6. Tenant Isolation Spot Check ---");
    const hospitals = await prisma.hospital.findMany({ select: { id: true, name: true } });
    let isolationPassed = true;
    for (const hosp of hospitals) {
      const patientsNotBelonging = await prisma.patient.count({
        where: {
          invoices: { some: { hospitalId: { not: hosp.id } } },
          hospitalId: hosp.id,
        },
      });
      if (patientsNotBelonging > 0) {
        console.log(`  ❌ FAIL: Hospital "${hosp.name}" has ${patientsNotBelonging} patients with cross-hospital invoices`);
        isolationPassed = false;
        failed++;
      }
    }
    if (isolationPassed) {
      console.log(`  ✅ PASS: All ${hospitals.length} hospitals have clean tenant boundaries`);
      passed++;
    }

    // === 7. FINANCIAL TOTALS RECONCILIATION ===
    console.log("\n--- 7. Financial Reconciliation ---");
    for (const hosp of hospitals) {
      const agg = await prisma.invoice.aggregate({
        where: { hospitalId: hosp.id, status: { not: "CANCELLED" } },
        _sum: { totalAmount: true, paidAmount: true, outstandingBalance: true },
      });
      const total = agg._sum.totalAmount ?? 0;
      const paid = agg._sum.paidAmount ?? 0;
      const outstanding = agg._sum.outstandingBalance ?? 0;
      const recomputed = Math.round((total - paid) * 100) / 100;
      const stored = Math.round(outstanding * 100) / 100;
      const diff = Math.abs(recomputed - stored);
      if (diff < 0.02) {
        console.log(`  ✅ PASS: "${hosp.name}" totals reconcile (Total: $${total.toFixed(2)}, Paid: $${paid.toFixed(2)}, Outstanding: $${outstanding.toFixed(2)})`);
        passed++;
      } else {
        console.log(`  ❌ FAIL: "${hosp.name}" totals MISMATCH — recomputed outstanding: $${recomputed}, stored: $${stored}`);
        failed++;
      }
    }

    console.log("\n==============================================");
    console.log(`  TOTAL: ${passed} Passed, ${failed} Failed`);
    if (failed === 0) {
      console.log("  🎉 ALL LOGIC CHECKS PASSED — SYSTEM IS PERFECT!");
    } else {
      console.log("  ⚠️  Some integrity issues found.");
    }
    console.log("==============================================");
  } finally {
    await prisma.$disconnect();
  }
}

runIntegrityCheck().catch((e) => {
  console.error("Integrity check failed with exception:", e);
  process.exit(1);
});
