import { prisma } from "../src/lib/db";
import { checkRateLimit, resetRateLimit } from "../src/lib/rate-limiter";
import {
  sanitizeHtml,
  boundedPagination,
  sanitizeSearchQuery,
  validateResourceId,
} from "../src/lib/security";
import { ResetStaffPasswordSchema } from "../src/lib/validations";
import { createPatient, getPatientById, getPatientsByHospital } from "../src/server/data-access/patients";
import { createStaff, getStaffByHospital } from "../src/server/data-access/staff";
import { createDepartment, getDepartmentsByHospital } from "../src/server/data-access/departments";
import { createVisit, getVisitsByHospital, getVisitById } from "../src/server/data-access/visits";
import { getLabRequestById, getLabRequestsQueue } from "../src/server/data-access/laboratory";
import { getPrescriptionsQueue } from "../src/server/data-access/pharmacy";
import { createInvoice, recordPayment, getInvoices, getPaymentsLedger, getInvoiceById } from "../src/server/data-access/billing";
import {
  getReceiptDocumentData,
  getInvoiceDocumentData,
  getPatientStatementDocumentData,
  getMedicalHistoryDocumentData,
} from "../src/server/data-access/documents";
import { TenantMismatchError, ValidationError } from "../src/lib/errors";

async function runSecurityHardeningTests() {
  console.log("\n🔒 Running Comprehensive Security Hardening & Tenant Isolation Tests...\n");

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
    // ─── Setup 2 Distinct Hospitals ──────────────────────────────────────────
    const hospitals = await prisma.hospital.findMany({ take: 2 });
    if (hospitals.length < 2) throw new Error("Need at least 2 seed hospitals");
    const hospitalA = hospitals[0];
    const hospitalB = hospitals[1];

    const uniqueTag = `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

    // Setup Doctor & Cashier in Hospital A
    const doctorA = await prisma.staff.findFirst({
      where: { hospitalId: hospitalA.id, professionalRole: "DOCTOR" },
    });
    const cashierA = await prisma.staff.findFirst({
      where: { hospitalId: hospitalA.id, professionalRole: "CASHIER" },
    });
    if (!doctorA || !cashierA) throw new Error("Missing staff in Hospital A");

    // Create full patient, visit, lab, prescription, and invoice in Hospital B
    const patientB = await createPatient(hospitalB.id, {
      fullName: `Hospital B Patient ${uniqueTag}`,
      phone: `555-99${uniqueTag}`,
      gender: "FEMALE",
      dateOfBirth: new Date("1992-04-12"),
    });

    const deptB = await createDepartment(hospitalB.id, {
      name: `Hospital B Cardiology ${uniqueTag}`,
      status: "ACTIVE",
      permissions: [],
    });

    const staffB = await createStaff(hospitalB.id, {
      hospitalId: hospitalB.id,
      staffId: `STF-B-${uniqueTag}`,
      fullName: `Hospital B Specialist ${uniqueTag}`,
      phone: `555-77${uniqueTag}`,
      email: `spec.b.${uniqueTag}@hospitalb.com`,
      gender: "MALE",
      professionalRole: "DOCTOR",
      departmentId: deptB.id,
      status: "ACTIVE",
      createAccount: false,
    });

    const visitB = await createVisit(hospitalB.id, {
      patientId: patientB.id,
      departmentId: deptB.id,
      doctorId: staffB.id,
      complaint: "Hospital B Secret Medical Notes",
      status: "IN_PROGRESS",
    });

    const consultationB = await prisma.consultation.create({
      data: {
        hospitalId: hospitalB.id,
        visitId: visitB.id,
        patientId: patientB.id,
        doctorId: staffB.id,
        chiefComplaint: "Confidential Symptoms",
        diagnosis: "Confidential Diagnosis",
      },
    });

    const labB = await prisma.labRequest.create({
      data: {
        hospitalId: hospitalB.id,
        consultationId: consultationB.id,
        patientId: patientB.id,
        visitId: visitB.id,
        requestedById: staffB.id,
        testName: "Hospital B Confidential Genetic Panel",
        priority: "URGENT",
        status: "REQUESTED",
      },
    });

    const rxB = await prisma.prescription.create({
      data: {
        hospitalId: hospitalB.id,
        consultationId: consultationB.id,
        patientId: patientB.id,
        visitId: visitB.id,
        prescribedById: staffB.id,
        status: "PENDING",
        items: {
          create: [
            {
              drugName: "Special Med B",
              dosage: "50mg",
              route: "ORAL",
              frequency: "OD",
              duration: "10 days",
            },
          ],
        },
      },
    });

    const invoiceB = await createInvoice(hospitalB.id, staffB.id, {
      patientId: patientB.id,
      visitId: visitB.id,
      items: [{ serviceName: "Specialist Consultation", quantity: 1, unitPrice: 500 }],
    });

    const paymentB = await recordPayment(hospitalB.id, staffB.id, {
      invoiceId: invoiceB.id,
      amount: 500,
      paymentMethod: "CASH",
    });

    // ══════════════════════════════════════════════════════════════════════════
    // SECTION 1: STRICT TENANT ISOLATION TESTS (HOSPITAL A -> HOSPITAL B)
    // ══════════════════════════════════════════════════════════════════════════
    console.log("\n--- 1. Multi-Tenant Isolation & Anti-Leakage ---");

    // 1.1 Patients List Isolation
    const patientsA = await getPatientsByHospital(hospitalA.id);
    assert(
      !patientsA.data.some((p: any) => p.id === patientB.id),
      "Tenant Isolation: Hospital A patients list NEVER contains Hospital B patients"
    );

    // 1.2 Staff List Isolation
    const staffListA = await getStaffByHospital(hospitalA.id);
    assert(
      !staffListA.data.some((s: any) => s.id === staffB.id),
      "Tenant Isolation: Hospital A staff directory NEVER exposes Hospital B staff"
    );

    // 1.3 Departments List Isolation
    const deptsA = await getDepartmentsByHospital(hospitalA.id);
    assert(
      !deptsA.data.some((d: any) => d.id === deptB.id),
      "Tenant Isolation: Hospital A departments list NEVER exposes Hospital B departments"
    );

    // 1.4 Visits List Isolation
    const visitsA = await getVisitsByHospital(hospitalA.id);
    assert(
      !visitsA.data.some((v: any) => v.id === visitB.id),
      "Tenant Isolation: Hospital A encounters queue NEVER exposes Hospital B visits"
    );

    // 1.5 Laboratory Requests Isolation
    const labsA = await getLabRequestsQueue(hospitalA.id);
    assert(
      !labsA.data.some((l: any) => l.id === labB.id),
      "Tenant Isolation: Hospital A laboratory workbench NEVER exposes Hospital B lab orders"
    );

    // 1.6 Prescriptions Isolation
    const prescriptionsA = await getPrescriptionsQueue(hospitalA.id);
    assert(
      !prescriptionsA.data.some((p: any) => p.id === rxB.id),
      "Tenant Isolation: Hospital A pharmacy queue NEVER exposes Hospital B prescriptions"
    );

    // 1.7 Invoices Isolation
    const invoicesA = await getInvoices(hospitalA.id);
    assert(
      !invoicesA.data.some((i: any) => i.id === invoiceB.id),
      "Tenant Isolation: Hospital A billing registry NEVER exposes Hospital B invoices"
    );

    // 1.8 Payments Isolation
    const paymentsA = await getPaymentsLedger(hospitalA.id);
    assert(
      !paymentsA.data.some((p: any) => p.id === paymentB.payment.id),
      "Tenant Isolation: Hospital A cashier ledger NEVER exposes Hospital B receipts"
    );

    // ══════════════════════════════════════════════════════════════════════════
    // SECTION 2: DIRECT OBJECT REFERENCE (IDOR) PREVENTION
    // ══════════════════════════════════════════════════════════════════════════
    console.log("\n--- 2. IDOR Vulnerability Prevention & Boundary Enforcement ---");

    // 2.1 IDOR on Patient Profile
    let patientIdorBlocked = false;
    try {
      await getPatientById(hospitalA.id, patientB.id);
    } catch (err) {
      if (err instanceof TenantMismatchError) patientIdorBlocked = true;
    }
    assert(patientIdorBlocked, "IDOR Guard: Hospital A attempting to fetch Patient B by ID throws TenantMismatchError");

    // 2.2 IDOR on Visit Encounter
    let visitIdorBlocked = false;
    try {
      await getVisitById(hospitalA.id, visitB.id);
    } catch (err) {
      if (err instanceof TenantMismatchError) visitIdorBlocked = true;
    }
    assert(visitIdorBlocked, "IDOR Guard: Hospital A attempting to fetch Visit B by ID throws TenantMismatchError");

    // 2.3 IDOR on Lab Request
    let labIdorBlocked = false;
    try {
      await getLabRequestById(hospitalA.id, labB.id);
    } catch (err) {
      if (err instanceof TenantMismatchError) labIdorBlocked = true;
    }
    assert(labIdorBlocked, "IDOR Guard: Hospital A attempting to fetch Lab B by ID throws TenantMismatchError");

    // 2.4 IDOR on Invoice
    let invoiceIdorBlocked = false;
    try {
      await getInvoiceById(hospitalA.id, invoiceB.id);
    } catch (err) {
      if (err instanceof TenantMismatchError) invoiceIdorBlocked = true;
    }
    assert(invoiceIdorBlocked, "IDOR Guard: Hospital A attempting to fetch Invoice B by ID throws TenantMismatchError");

    // 2.5 IDOR on Document PDF Generator (Payment Receipt)
    let receiptDocIdorBlocked = false;
    try {
      await getReceiptDocumentData(hospitalA.id, paymentB.payment.id);
    } catch (err) {
      if (err instanceof TenantMismatchError) receiptDocIdorBlocked = true;
    }
    assert(receiptDocIdorBlocked, "IDOR Guard: Hospital A attempting to generate PDF Receipt for Payment B throws TenantMismatchError");

    // 2.6 IDOR on Medical History Document
    let medHistoryIdorBlocked = false;
    try {
      await getMedicalHistoryDocumentData(hospitalA.id, patientB.id);
    } catch (err) {
      if (err instanceof TenantMismatchError) medHistoryIdorBlocked = true;
    }
    assert(medHistoryIdorBlocked, "IDOR Guard: Hospital A attempting to generate Medical History for Patient B throws TenantMismatchError");

    // 2.7 IDOR on Patient Statement Document
    let statementIdorBlocked = false;
    try {
      await getPatientStatementDocumentData(hospitalA.id, patientB.id);
    } catch (err) {
      if (err instanceof TenantMismatchError) statementIdorBlocked = true;
    }
    assert(statementIdorBlocked, "IDOR Guard: Hospital A attempting to generate Financial Statement for Patient B throws TenantMismatchError");

    // ══════════════════════════════════════════════════════════════════════════
    // SECTION 3: AUTHENTICATION RATE LIMITING & SECURITY
    // ══════════════════════════════════════════════════════════════════════════
    console.log("\n--- 3. Rate Limiting & Authentication Hardening ---");

    const testIp = `192.168.100.${uniqueTag.slice(-2)}`;
    resetRateLimit(`login:${testIp}`);

    // Execute 10 rapid attempts
    let allowedCount = 0;
    for (let i = 0; i < 10; i++) {
      const res = checkRateLimit(`login:${testIp}`);
      if (res.allowed) allowedCount++;
    }
    const eleventhAttempt = checkRateLimit(`login:${testIp}`);

    assert(
      allowedCount === 10 && !eleventhAttempt.allowed && eleventhAttempt.retryAfterSeconds > 0,
      "Rate Limiter: Allows exactly 10 login attempts per window, and rejects the 11th with Retry-After seconds"
    );

    resetRateLimit(`login:${testIp}`);
    const resetCheck = checkRateLimit(`login:${testIp}`);
    assert(resetCheck.allowed && resetCheck.remaining === 9, "Rate Limiter: Successfully clears window on valid authentication");

    // ══════════════════════════════════════════════════════════════════════════
    // SECTION 4: PASSWORD SECURITY & COMPLEXITY VALIDATION
    // ══════════════════════════════════════════════════════════════════════════
    console.log("\n--- 4. Password Security & Complexity Enforcement ---");

    const weakPassword1 = ResetStaffPasswordSchema.safeParse({ newPassword: "simple" });
    const weakPassword2 = ResetStaffPasswordSchema.safeParse({ newPassword: "alllowercase123!" });
    const weakPassword3 = ResetStaffPasswordSchema.safeParse({ newPassword: "ALLUPPERCASE123!" });
    const weakPassword4 = ResetStaffPasswordSchema.safeParse({ newPassword: "NoSpecialChars123" });
    const strongPassword = ResetStaffPasswordSchema.safeParse({ newPassword: "CorrectHorseBattery99!" });

    assert(
      !weakPassword1.success &&
      !weakPassword2.success &&
      !weakPassword3.success &&
      !weakPassword4.success &&
      strongPassword.success,
      "Password Security: Strictly enforces length >= 8, uppercase, lowercase, numbers, and special characters"
    );

    // ══════════════════════════════════════════════════════════════════════════
    // SECTION 5: INPUT SANITIZATION, XSS, & PAGINATION CAPS
    // ══════════════════════════════════════════════════════════════════════════
    console.log("\n--- 5. Input Sanitization, XSS, & Bounded Pagination ---");

    const dirtyHtml = `<script>alert('xss')</script><b onmouseover=evil()>Doctor</b> Diagnosis`;
    const cleanHtml = sanitizeHtml(dirtyHtml);
    assert(
      cleanHtml === "Doctor Diagnosis" && !cleanHtml.includes("<script>") && !cleanHtml.includes("evil()"),
      "XSS Protection: Strips HTML tags, script payloads, and DOM event handlers from free-text inputs"
    );

    const safePagination = boundedPagination(1, 99999);
    assert(
      safePagination.limit === 100 && safePagination.page === 1,
      "Pagination Safety: Clamps excessive limit requests (99,999 -> 100) to prevent database dump exploits"
    );

    const longQuery = "a".repeat(500);
    const safeQuery = sanitizeSearchQuery(longQuery);
    assert(
      safeQuery.length === 200,
      "Search Safety: Bounds arbitrary search queries to a maximum of 200 characters"
    );

    let invalidIdBlocked = false;
    try {
      validateResourceId("invalid id with spaces / <script>", "Resource");
    } catch (err) {
      if (err instanceof ValidationError) invalidIdBlocked = true;
    }
    assert(invalidIdBlocked, "Input Validation: Rejects malformed or suspicious resource IDs");

    console.log(`\n======================================================`);
    console.log(`Security Hardening Test Results: ${passed} Passed, ${failed} Failed`);
    console.log(`======================================================\n`);

    if (failed > 0) process.exit(1);
  } catch (error) {
    console.error("Security test run failed:", error);
    process.exit(1);
  }
}

runSecurityHardeningTests();
