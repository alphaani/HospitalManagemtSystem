import { spawn } from "child_process";
import path from "path";

interface TestSuite {
  name: string;
  file: string;
  description: string;
}

const TEST_SUITES: TestSuite[] = [
  {
    name: "E2E Patient Lifecycle & Journey",
    file: "tests/e2e-patient-journey.test.ts",
    description: "Complete workflow: Reception -> Consultation -> Lab -> Pharmacy -> Billing -> Payments -> Records",
  },
  {
    name: "Security Hardening & Tenant Isolation",
    file: "tests/security-hardening.test.ts",
    description: "Multi-tenant boundary enforcement, IDOR prevention, rate limiting, and password complexity",
  },
  {
    name: "Executive Dashboards & Reports",
    file: "tests/dashboard-and-reports.test.ts",
    description: "Analytics aggregations, financial metrics, departmental breakdowns, and time filters",
  },
  {
    name: "Notifications & Global Search Engine",
    file: "tests/notifications-and-search.test.ts",
    description: "Real-time dispatch, unread counters, role targeting, and cross-entity index searching",
  },
  {
    name: "Billing & Multi-Item Payments Ledger",
    file: "tests/billing-and-payments.test.ts",
    description: "Invoicing, automated balance calculations, partial settlements, and audit logs",
  },
  {
    name: "PDF Documents & Formatted Exports",
    file: "tests/documents-and-reports.test.ts",
    description: "Official branded receipts, invoices, statements, medical histories, and laboratory reports",
  },
];

async function runSuite(suite: TestSuite): Promise<{ name: string; passed: boolean; duration: number }> {
  const start = Date.now();
  console.log(`\n========================================================================`);
  console.log(`▶ RUNNING SUITE: ${suite.name}`);
  console.log(`  File: ${suite.file}`);
  console.log(`  Scope: ${suite.description}`);
  console.log(`========================================================================\n`);

  return new Promise((resolve) => {
    const child = spawn("npx", ["tsx", suite.file], {
      stdio: "inherit",
      shell: true,
      cwd: process.cwd(),
    });

    child.on("close", (code) => {
      const duration = (Date.now() - start) / 1000;
      if (code === 0) {
        console.log(`\n✅ SUITE PASSED: ${suite.name} (${duration.toFixed(2)}s)`);
        resolve({ name: suite.name, passed: true, duration });
      } else {
        console.error(`\n❌ SUITE FAILED: ${suite.name} (Exit code ${code}, ${duration.toFixed(2)}s)`);
        resolve({ name: suite.name, passed: false, duration });
      }
    });
  });
}

async function main() {
  console.log("\n=========================================================================");
  console.log("   HOSPITAL MANAGEMENT SYSTEM (HMS) — UNIFIED MASTER TEST RUNNER");
  console.log("   Verifying 100% Production Readiness Across All System Layers");
  console.log("=========================================================================\n");

  const results: { name: string; passed: boolean; duration: number }[] = [];
  const overallStart = Date.now();

  for (const suite of TEST_SUITES) {
    const result = await runSuite(suite);
    results.push(result);
  }

  const overallDuration = (Date.now() - overallStart) / 1000;
  const passedCount = results.filter((r) => r.passed).length;
  const failedCount = results.filter((r) => !r.passed).length;

  console.log("\n=========================================================================");
  console.log("                      MASTER TEST EXECUTION SUMMARY                      ");
  console.log("=========================================================================");

  results.forEach((r, idx) => {
    const status = r.passed ? "✅ PASS" : "❌ FAIL";
    console.log(`  ${idx + 1}. [${status}] ${r.name.padEnd(45)} (${r.duration.toFixed(2)}s)`);
  });

  console.log("-------------------------------------------------------------------------");
  console.log(`Total Suites: ${results.length} | Passed: ${passedCount} | Failed: ${failedCount}`);
  console.log(`Total Execution Time: ${overallDuration.toFixed(2)}s`);
  console.log("=========================================================================\n");

  if (failedCount > 0) {
    console.error("❌ Master test suite failed with one or more failing suites.");
    process.exit(1);
  } else {
    console.log("🎉 ALL TEST SUITES PASSED! THE SYSTEM IS 100% PRODUCTION READY.");
  }
}

main();
