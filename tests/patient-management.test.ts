import { prisma } from "../src/lib/db";
import {
  generateNextPatientId,
  checkDuplicatePatients,
  createPatient,
  getPatientsByHospital,
  getPatientById,
  getPatientTimeline,
  updatePatient,
  deletePatient,
} from "../src/server/data-access/patients";
import { Gender, PatientStatus } from "@prisma/client";

async function runPatientManagementTests() {
  console.log("\n🧪 Running Phase 4: Patient Management & Duplicate Prevention Tests...\n");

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
    // 1. Fetch existing test hospitals from seed
    const hospitals = await prisma.hospital.findMany({ take: 2 });
    if (hospitals.length < 2) {
      throw new Error("Seed hospitals not found. Please run seed script first.");
    }
    const hospitalA = hospitals[0];
    const hospitalB = hospitals[1];

    console.log(`[Setup] Hospital A: ${hospitalA.name} (${hospitalA.id})`);
    console.log(`[Setup] Hospital B: ${hospitalB.name} (${hospitalB.id})`);

    // 2. Test Auto Patient ID Generation
    const nextIdA = await generateNextPatientId(hospitalA.id);
    assert(
      /^PT-\d{6}$/.test(nextIdA),
      `Auto-generated patient ID matches PT-XXXXXX pattern (${nextIdA})`
    );

    // 3. Test Patient Creation with Auto-ID
    const testPhone = `+1555${Math.floor(100000 + Math.random() * 900000)}`;
    const newPatient = await createPatient(hospitalA.id, {
      fullName: "Test Alice Wonder",
      phone: testPhone,
      dateOfBirth: new Date("1990-05-15"),
      gender: Gender.FEMALE,
      address: "123 Healthcare Ave, Suite 400",
      emergencyContact: "Bob Wonder (Spouse): +1 555 9999",
      medicalHistory: "ALLERGIES: Amoxicillin\n\nCHRONIC: Mild Asthma\n\nNOTES: Routine checkup requested",
      status: PatientStatus.ACTIVE,
    });

    assert(
      newPatient.fullName === "Test Alice Wonder" && newPatient.hospitalId === hospitalA.id,
      `Successfully created new patient with ID: ${newPatient.patientId}`
    );

    // 4. Test Duplicate Detection (Exact Phone Match)
    const dupPhoneMatches = await checkDuplicatePatients(hospitalA.id, {
      phone: testPhone,
      fullName: "Completely Different Name",
    });

    assert(
      dupPhoneMatches.length > 0 &&
        dupPhoneMatches[0].patientId === newPatient.patientId &&
        dupPhoneMatches[0].matchReasons.includes("Exact phone number match"),
      `Duplicate detector caught exact phone match (Score: ${dupPhoneMatches[0]?.matchScore}%)`
    );

    // 5. Test Duplicate Detection (Name + DOB Match)
    const dupNameDobMatches = await checkDuplicatePatients(hospitalA.id, {
      phone: "+1 999 0000",
      fullName: "Test Alice Wonder",
      dateOfBirth: new Date("1990-05-15"),
    });

    assert(
      dupNameDobMatches.length > 0 &&
        dupNameDobMatches[0].patientId === newPatient.patientId &&
        dupNameDobMatches[0].matchReasons.includes("Exact full name match") &&
        dupNameDobMatches[0].matchReasons.includes("Identical date of birth"),
      `Duplicate detector caught Name + DOB match (Score: ${dupNameDobMatches[0]?.matchScore}%)`
    );

    // 6. Test Multi-Tenant Boundary (Hospital B cannot see Hospital A's duplicates)
    const hospitalBDupCheck = await checkDuplicatePatients(hospitalB.id, {
      phone: testPhone,
      fullName: "Test Alice Wonder",
    });

    assert(
      hospitalBDupCheck.length === 0,
      `Tenant Isolation: Hospital B duplicate search isolated from Hospital A records`
    );

    // 7. Test Fast Patient Search
    const searchResult = await getPatientsByHospital(hospitalA.id, {
      search: "Alice",
      limit: 10,
    });

    const found = (searchResult.data as Array<{ id: string }>).some(
      (p) => p.id === newPatient.id
    );
    assert(found, `Search by name 'Alice' returns patient successfully`);

    // 8. Test Timeline Architecture
    const timeline = await getPatientTimeline(hospitalA.id, newPatient.id);
    assert(
      timeline.length >= 1 && timeline[0].type === "REGISTRATION",
      `Timeline architecture generated registration milestone for patient`
    );

    // 9. Test Patient Update
    const updated = await updatePatient(hospitalA.id, newPatient.id, {
      address: "456 Updated Parkway",
      status: PatientStatus.INACTIVE,
    });

    assert(
      updated.address === "456 Updated Parkway" && updated.status === PatientStatus.INACTIVE,
      `Patient update successfully saved new address and status`
    );

    // 10. Test Safe Deletion (No visits -> Allowed)
    await deletePatient(hospitalA.id, newPatient.id);
    const searchAfterDelete = await prisma.patient.findUnique({
      where: { id: newPatient.id },
    });
    assert(searchAfterDelete === null, `Patient without visits deleted successfully`);

    console.log(`\n========================================`);
    console.log(`Phase 4 Test Results: ${passed} Passed, ${failed} Failed`);
    console.log(`========================================\n`);

    if (failed > 0) process.exit(1);
  } catch (error) {
    console.error("Test execution failed:", error);
    process.exit(1);
  }
}

runPatientManagementTests();
