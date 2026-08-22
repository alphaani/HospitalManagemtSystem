import { prisma } from "../src/lib/db";
import {
  createNotification,
  getNotifications,
  getUnreadNotificationCount,
  markNotificationAsRead,
  markAllNotificationsAsRead,
} from "../src/server/data-access/notifications";
import { executeGlobalSearch } from "../src/server/data-access/search";
import { createPatient } from "../src/server/data-access/patients";
import { createVisit } from "../src/server/data-access/visits";
import { createInvoice, recordPayment } from "../src/server/data-access/billing";
import { NotificationType } from "@prisma/client";

async function runNotificationsAndSearchTests() {
  console.log("\n🔔 Running Phase 11: Notifications & Global Search Tests...\n");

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
    // 1. Setup Test Hospitals & Staff
    const hospitals = await prisma.hospital.findMany({ take: 2 });
    if (hospitals.length < 2) throw new Error("Need 2 seed hospitals.");
    const hospitalA = hospitals[0];
    const hospitalB = hospitals[1];

    const doctorUser = await prisma.user.findFirst({
      where: { hospitalId: hospitalA.id, systemRole: "DOCTOR" },
    });
    if (!doctorUser) throw new Error("Doctor user not found.");

    const labUser = await prisma.user.findFirst({
      where: { hospitalId: hospitalA.id, systemRole: "LAB_TECHNICIAN" },
    });
    const cashierUser = await prisma.user.findFirst({
      where: { hospitalId: hospitalA.id, systemRole: "CASHIER" },
    });

    const uniqueTag = Date.now().toString().slice(-4);

    // Create searchable patient with unique phone and name
    const patientA = await createPatient(hospitalA.id, {
      fullName: `Eleanor Vance ${uniqueTag}`,
      phone: `555-90${uniqueTag}`,
      gender: "FEMALE",
      dateOfBirth: new Date("1991-04-12"),
    });

    // ─── Test 1: Notification Creation for All Required Types ─────────────────
    const notifTypes: NotificationType[] = [
      "NEW_LAB_REQUEST",
      "LAB_RESULT_COMPLETED",
      "NEW_PRESCRIPTION",
      "PATIENT_WAITING",
      "PAYMENT_RECEIVED",
      "OUTSTANDING_PAYMENT",
      "DEPARTMENT_REQUEST",
      "HOSPITAL_NOTIFICATION",
    ];

    for (const nType of notifTypes) {
      const notif = await createNotification(hospitalA.id, {
        title: `Test Alert: ${nType}`,
        message: `This is a test notification for type ${nType}`,
        type: nType,
      });
      assert(
        notif.type === nType && notif.hospitalId === hospitalA.id && notif.read === false,
        `Notification Creation: Successfully generated notification of type '${nType}'`
      );
    }

    // ─── Test 2: Targeted Role and User Scoping ───────────────────────────────
    // Notification for Doctor specifically
    const docNotif = await createNotification(hospitalA.id, {
      userId: doctorUser.id,
      targetRole: "DOCTOR",
      title: "Doctor Specific Alert",
      message: "Dr. assignment notice",
      type: "PATIENT_ASSIGNED",
    });

    // Query notifications as Doctor
    const docList = await getNotifications(hospitalA.id, {
      userId: doctorUser.id,
      role: "DOCTOR",
    });
    assert(
      docList.some((n) => n.id === docNotif.id),
      "Role & User Scoping: Doctor can see notifications targeted directly to their user ID and DOCTOR role"
    );

    // ─── Test 3: Read / Unread Status and Counter ─────────────────────────────
    const initialUnread = await getUnreadNotificationCount(hospitalA.id, {
      userId: doctorUser.id,
      role: "DOCTOR",
    });
    assert(initialUnread > 0, "Notification Counter: Accurately calculates unread notifications count");

    // Mark single notification as read
    await markNotificationAsRead(hospitalA.id, docNotif.id);
    const updatedNotif = await prisma.notification.findUnique({ where: { id: docNotif.id } });
    assert(updatedNotif?.read === true && updatedNotif.readAt !== null, "Read Lifecycle: Successfully marked single notification as read");

    // Mark all as read
    await markAllNotificationsAsRead(hospitalA.id, {
      userId: doctorUser.id,
      role: "DOCTOR",
    });
    const postMarkAllUnread = await getUnreadNotificationCount(hospitalA.id, {
      userId: doctorUser.id,
      role: "DOCTOR",
    });
    assert(postMarkAllUnread === 0, "Bulk Read: Successfully marked all user notifications as read (Unread count = 0)");

    // ─── Test 4: Global Search Across Multi-Entities ──────────────────────────
    // Create visit, invoice, payment for searchable patient
    const cashierStaff = await prisma.staff.findFirst({ where: { hospitalId: hospitalA.id, professionalRole: "CASHIER" } });
    if (!cashierStaff) throw new Error("Cashier staff not found");

    const visit = await createVisit(hospitalA.id, {
      patientId: patientA.id,
      priority: "NORMAL",
      complaint: `Unexplained Migraines ${uniqueTag}`,
      status: "WAITING",
    });

    const invoice = await createInvoice(hospitalA.id, cashierStaff.id, {
      patientId: patientA.id,
      visitId: visit.id,
      items: [{ serviceName: `Neurology Consultation ${uniqueTag}`, quantity: 1, unitPrice: 200 }],
    });

    const payment = await recordPayment(hospitalA.id, cashierStaff.id, {
      invoiceId: invoice.id,
      amount: 200,
      paymentMethod: "CASH",
      transactionReference: `CASH-REF-${uniqueTag}`,
    });

    // 4a. Search by Patient Name
    const searchByName = await executeGlobalSearch(hospitalA.id, `Eleanor Vance ${uniqueTag}`);
    assert(
      searchByName.patients.some((p) => p.id === patientA.id),
      "Global Search: Found patient by full name"
    );

    // 4b. Search by Patient ID (e.g. PT-000001)
    const searchByPatientId = await executeGlobalSearch(hospitalA.id, patientA.patientId);
    assert(
      searchByPatientId.patients.some((p) => p.id === patientA.id),
      `Global Search: Found patient by Patient ID '${patientA.patientId}'`
    );

    // 4c. Search by Phone
    const searchByPhone = await executeGlobalSearch(hospitalA.id, `555-90${uniqueTag}`);
    assert(
      searchByPhone.patients.some((p) => p.id === patientA.id),
      "Global Search: Found patient by phone number"
    );

    // 4d. Search by Visit Complaint
    const searchByVisit = await executeGlobalSearch(hospitalA.id, `Migraines ${uniqueTag}`);
    assert(
      searchByVisit.visits.some((v) => v.id === visit.id),
      "Global Search: Found visit by complaint"
    );

    // 4e. Search by Invoice Number
    const searchByInvoice = await executeGlobalSearch(hospitalA.id, invoice.invoiceNumber);
    assert(
      searchByInvoice.invoices.some((inv) => inv.id === invoice.id),
      `Global Search: Found invoice by invoice number '${invoice.invoiceNumber}'`
    );

    // 4f. Search by Receipt Number
    const searchByReceipt = await executeGlobalSearch(hospitalA.id, payment.payment.receiptNumber);
    assert(
      searchByReceipt.payments.some((pay) => pay.id === payment.payment.id),
      `Global Search: Found payment receipt by receipt number '${payment.payment.receiptNumber}'`
    );

    // ─── Test 5: Multi-Tenant Cross-Hospital Search Isolation ─────────────────
    const searchFromHospitalB = await executeGlobalSearch(hospitalB.id, patientA.patientId);
    assert(
      searchFromHospitalB.patients.length === 0 && searchFromHospitalB.totalResults === 0,
      "Multi-Tenant Isolation: Hospital B cannot find Hospital A patients, invoices, or records in global search"
    );

    console.log(`\n=========================================`);
    console.log(`Phase 11 Test Results: ${passed} Passed, ${failed} Failed`);
    console.log(`=========================================\n`);

    if (failed > 0) process.exit(1);
  } catch (error) {
    console.error("Test execution failed:", error);
    process.exit(1);
  }
}

runNotificationsAndSearchTests();
