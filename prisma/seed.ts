import { PrismaClient, Gender, ProfessionalRole, PatientStatus, VisitStatus, DepartmentStatus, StaffStatus, HospitalStatus, UserStatus, SystemRole } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

async function hashPw(password: string) {
  return bcrypt.hash(password, 12);
}

async function main() {
  console.log("🌱 Starting HMS Database Seed...");

  // Clean existing data
  await prisma.auditLog.deleteMany();
  await prisma.session.deleteMany();
  await prisma.visit.deleteMany();
  await prisma.patient.deleteMany();
  await prisma.rolePermission.deleteMany();
  await prisma.user.deleteMany();
  await prisma.department.deleteMany();
  await prisma.staff.deleteMany();
  await prisma.role.deleteMany();
  await prisma.permission.deleteMany();
  await prisma.hospital.deleteMany();

  console.log("🧹 Cleaned existing data");

  // ─── Permissions ───────────────────────────────────────────────────────────
  const permissionsData = [
    { code: "patients.view", module: "patients", action: "view" },
    { code: "patients.create", module: "patients", action: "create" },
    { code: "patients.update", module: "patients", action: "update" },
    { code: "patients.delete", module: "patients", action: "delete" },
    { code: "visits.view", module: "visits", action: "view" },
    { code: "visits.create", module: "visits", action: "create" },
    { code: "visits.update", module: "visits", action: "update" },
    { code: "consultation.create", module: "consultation", action: "create" },
    { code: "consultation.update", module: "consultation", action: "update" },
    { code: "laboratory.view", module: "laboratory", action: "view" },
    { code: "laboratory.update", module: "laboratory", action: "update" },
    { code: "pharmacy.view", module: "pharmacy", action: "view" },
    { code: "pharmacy.dispense", module: "pharmacy", action: "dispense" },
    { code: "radiology.view", module: "radiology", action: "view" },
    { code: "radiology.update", module: "radiology", action: "update" },
    { code: "billing.view", module: "billing", action: "view" },
    { code: "billing.create", module: "billing", action: "create" },
    { code: "billing.update", module: "billing", action: "update" },
    { code: "payments.view", module: "payments", action: "view" },
    { code: "payments.create", module: "payments", action: "create" },
    { code: "reports.view", module: "reports", action: "view" },
    { code: "reports.export", module: "reports", action: "export" },
    { code: "staff.view", module: "staff", action: "view" },
    { code: "staff.manage", module: "staff", action: "manage" },
    { code: "departments.view", module: "departments", action: "view" },
    { code: "departments.manage", module: "departments", action: "manage" },
    { code: "hospital.view", module: "hospital", action: "view" },
    { code: "hospital.manage", module: "hospital", action: "manage" },
    { code: "audit.view", module: "audit", action: "view" },
    { code: "notifications.view", module: "notifications", action: "view" },
  ];

  const permMap: Record<string, string> = {};
  for (const p of permissionsData) {
    const created = await prisma.permission.upsert({
      where: { code: p.code },
      update: {},
      create: { ...p, description: `${p.action} ${p.module}` },
    });
    permMap[p.code] = created.id;
  }
  console.log(`✅ ${permissionsData.length} permissions created`);

  // ─── Hospital A (Demo / Primary) ───────────────────────────────────────────
  const hospitalA = await prisma.hospital.create({
    data: {
      id: "hosp_apex_demo",
      name: "Apex Memorial Academic Hospital",
      logo: "https://ui-avatars.com/api/?name=Apex+Hospital&background=0d9488&color=fff&size=128",
      address: "742 Evergreen Healthcare Blvd, Suite 400, Boston, MA 02115",
      phone: "+1 (617) 555-0198",
      email: "info@apexmemorial.org",
      website: "https://apexmemorial.health",
      workingHours: "24/7 Emergency, Inpatient & Outpatient Care",
      status: HospitalStatus.ACTIVE,
    },
  });

  // ─── Hospital B (Second tenant for isolation testing) ──────────────────────
  const hospitalB = await prisma.hospital.create({
    data: {
      id: "hosp_metro_demo",
      name: "Metropolitan General Hospital",
      logo: "https://ui-avatars.com/api/?name=Metro+General&background=1e40af&color=fff&size=128",
      address: "1000 Park Avenue, New York, NY 10028",
      phone: "+1 (212) 555-0144",
      email: "contact@metrogeneral.org",
      status: HospitalStatus.ACTIVE,
    },
  });
  console.log(`✅ Hospitals: [${hospitalA.name}], [${hospitalB.name}]`);

  // ─── Roles for Hospital A ──────────────────────────────────────────────────
  const rolePermissionsMap: Record<SystemRole, string[]> = {
    HOSPITAL_ADMIN: Object.keys(permMap),
    RECEPTIONIST: ["patients.view","patients.create","patients.update","visits.view","visits.create","billing.view","notifications.view"],
    DOCTOR: ["patients.view","patients.update","visits.view","visits.create","visits.update","consultation.create","consultation.update","laboratory.view","pharmacy.view","radiology.view","reports.view","notifications.view"],
    NURSE: ["patients.view","patients.update","visits.view","visits.update","laboratory.view","pharmacy.view","notifications.view"],
    LAB_TECHNICIAN: ["patients.view","laboratory.view","laboratory.update","notifications.view"],
    PHARMACIST: ["patients.view","pharmacy.view","pharmacy.dispense","visits.view","notifications.view"],
    ACCOUNTANT: ["billing.view","billing.create","billing.update","payments.view","reports.view","reports.export","notifications.view"],
    CASHIER: ["billing.view","payments.view","payments.create","notifications.view"],
    DEPARTMENT_MANAGER: ["patients.view","visits.view","staff.view","staff.manage","departments.view","departments.manage","reports.view","notifications.view"],
  };

  const rolesForA: Record<SystemRole, { id: string }> = {} as Record<SystemRole, { id: string }>;
  for (const [roleCode, perms] of Object.entries(rolePermissionsMap)) {
    const role = await prisma.role.create({
      data: {
        hospitalId: hospitalA.id,
        name: roleCode.replace(/_/g, " "),
        code: roleCode,
        description: `${roleCode} role`,
        isSystem: true,
      },
    });
    for (const permCode of perms) {
      if (permMap[permCode]) {
        await prisma.rolePermission.create({
          data: { roleId: role.id, permissionId: permMap[permCode] },
        });
      }
    }
    rolesForA[roleCode as SystemRole] = role;
  }
  console.log("✅ Roles and permissions assigned for Hospital A");

  // ─── Departments for Hospital A ────────────────────────────────────────────
  const [deptEmergency, deptCardiology, deptPediatrics, deptGeneralMed, deptRadiology, deptPharmacy, deptPathology] = await Promise.all([
    prisma.department.create({ data: { hospitalId: hospitalA.id, name: "Emergency & Critical Care", description: "24/7 Level 1 Trauma center", status: DepartmentStatus.ACTIVE } }),
    prisma.department.create({ data: { hospitalId: hospitalA.id, name: "Cardiovascular Medicine", description: "Advanced cardiac catheterization", status: DepartmentStatus.ACTIVE } }),
    prisma.department.create({ data: { hospitalId: hospitalA.id, name: "Pediatrics & Neonatology", description: "Child and adolescent healthcare", status: DepartmentStatus.ACTIVE } }),
    prisma.department.create({ data: { hospitalId: hospitalA.id, name: "General Internal Medicine", description: "Primary care and wellness", status: DepartmentStatus.ACTIVE } }),
    prisma.department.create({ data: { hospitalId: hospitalA.id, name: "Radiology & Diagnostic Imaging", description: "MRI, CT, X-ray imaging", status: DepartmentStatus.ACTIVE } }),
    prisma.department.create({ data: { hospitalId: hospitalA.id, name: "Pharmacy & Therapeutics", description: "Inpatient and outpatient pharmacy", status: DepartmentStatus.ACTIVE } }),
    prisma.department.create({ data: { hospitalId: hospitalA.id, name: "Pathology & Clinical Laboratory", description: "Hematology, chemistry, microbiology", status: DepartmentStatus.ACTIVE } }),
  ]);

  // ─── Staff for Hospital A ──────────────────────────────────────────────────
  const [staffAdmin, staffDoctor, staffNurse, staffReceptionist, staffLabTech, staffPharmacist, staffAccountant, staffCashier, staffDeptMgr] = await Promise.all([
    prisma.staff.create({ data: { hospitalId: hospitalA.id, staffId: "STF-ADM-001", fullName: "Dr. Eleanor Vance, MD, MHA", phone: "+1 (617) 555-0101", email: "admin@apexhealth.org", gender: Gender.FEMALE, professionalRole: ProfessionalRole.HOSPITAL_ADMIN, departmentId: deptGeneralMed.id, status: StaffStatus.ACTIVE } }),
    prisma.staff.create({ data: { hospitalId: hospitalA.id, staffId: "STF-DOC-101", fullName: "Dr. Alexander Hayes, MD, FACC", phone: "+1 (617) 555-0102", email: "dr.hayes@apexhealth.org", gender: Gender.MALE, professionalRole: ProfessionalRole.DOCTOR, departmentId: deptCardiology.id, status: StaffStatus.ACTIVE } }),
    prisma.staff.create({ data: { hospitalId: hospitalA.id, staffId: "STF-NRS-201", fullName: "Sarah Jenkins, BSN, RN", phone: "+1 (617) 555-0103", email: "s.jenkins@apexhealth.org", gender: Gender.FEMALE, professionalRole: ProfessionalRole.NURSE, departmentId: deptEmergency.id, status: StaffStatus.ACTIVE } }),
    prisma.staff.create({ data: { hospitalId: hospitalA.id, staffId: "STF-REC-301", fullName: "Marcus Holloway", phone: "+1 (617) 555-0104", email: "reception@apexhealth.org", gender: Gender.MALE, professionalRole: ProfessionalRole.RECEPTIONIST, departmentId: deptGeneralMed.id, status: StaffStatus.ACTIVE } }),
    prisma.staff.create({ data: { hospitalId: hospitalA.id, staffId: "STF-LAB-401", fullName: "Priya Sharma, MLS", phone: "+1 (617) 555-0105", email: "p.sharma@apexhealth.org", gender: Gender.FEMALE, professionalRole: ProfessionalRole.LAB_TECHNICIAN, departmentId: deptPathology.id, status: StaffStatus.ACTIVE } }),
    prisma.staff.create({ data: { hospitalId: hospitalA.id, staffId: "STF-PHR-501", fullName: "David Chen, PharmD", phone: "+1 (617) 555-0106", email: "d.chen@apexhealth.org", gender: Gender.MALE, professionalRole: ProfessionalRole.PHARMACIST, departmentId: deptPharmacy.id, status: StaffStatus.ACTIVE } }),
    prisma.staff.create({ data: { hospitalId: hospitalA.id, staffId: "STF-ACC-601", fullName: "Clara Oswald, CPA", phone: "+1 (617) 555-0107", email: "c.oswald@apexhealth.org", gender: Gender.FEMALE, professionalRole: ProfessionalRole.ACCOUNTANT, status: StaffStatus.ACTIVE } }),
    prisma.staff.create({ data: { hospitalId: hospitalA.id, staffId: "STF-CSH-701", fullName: "James Okoro", phone: "+1 (617) 555-0108", email: "j.okoro@apexhealth.org", gender: Gender.MALE, professionalRole: ProfessionalRole.CASHIER, status: StaffStatus.ACTIVE } }),
    prisma.staff.create({ data: { hospitalId: hospitalA.id, staffId: "STF-MGR-801", fullName: "Dr. Linda Park", phone: "+1 (617) 555-0109", email: "l.park@apexhealth.org", gender: Gender.FEMALE, professionalRole: ProfessionalRole.DEPARTMENT_MANAGER, departmentId: deptCardiology.id, status: StaffStatus.ACTIVE } }),
  ]);

  // Assign managers
  await prisma.department.update({ where: { id: deptCardiology.id }, data: { managerId: staffDoctor.id } });
  await prisma.department.update({ where: { id: deptGeneralMed.id }, data: { managerId: staffAdmin.id } });
  console.log("✅ Staff and departments set up for Hospital A");

  // ─── User Accounts for Hospital A (bcrypt-hashed passwords) ───────────────
  const [pwAdmin, pwDoctor, pwNurse, pwRecp, pwLab, pwPharm, pwAcct, pwCash, pwMgr] = await Promise.all([
    hashPw("Admin@Apex2025!"),
    hashPw("Doctor@Apex2025!"),
    hashPw("Nurse@Apex2025!"),
    hashPw("Recept@Apex2025!"),
    hashPw("LabTech@Apex2025!"),
    hashPw("Pharma@Apex2025!"),
    hashPw("Account@Apex2025!"),
    hashPw("Cashier@Apex2025!"),
    hashPw("Manager@Apex2025!"),
  ]);

  const [userAdmin, userDoctor] = await Promise.all([
    prisma.user.create({ data: { id: "usr_admin_demo", hospitalId: hospitalA.id, staffId: staffAdmin.id, name: "Dr. Eleanor Vance", email: "admin@apexhealth.org", phone: "+1 (617) 555-0101", passwordHash: pwAdmin, systemRole: SystemRole.HOSPITAL_ADMIN, roleId: rolesForA.HOSPITAL_ADMIN.id, status: UserStatus.ACTIVE } }),
    prisma.user.create({ data: { id: "usr_doctor_demo", hospitalId: hospitalA.id, staffId: staffDoctor.id, name: "Dr. Alexander Hayes", email: "dr.hayes@apexhealth.org", phone: "+1 (617) 555-0102", passwordHash: pwDoctor, systemRole: SystemRole.DOCTOR, roleId: rolesForA.DOCTOR.id, status: UserStatus.ACTIVE } }),
    prisma.user.create({ data: { hospitalId: hospitalA.id, staffId: staffNurse.id, name: "Sarah Jenkins", email: "s.jenkins@apexhealth.org", phone: "+1 (617) 555-0103", passwordHash: pwNurse, systemRole: SystemRole.NURSE, roleId: rolesForA.NURSE.id, status: UserStatus.ACTIVE } }),
    prisma.user.create({ data: { hospitalId: hospitalA.id, staffId: staffReceptionist.id, name: "Marcus Holloway", email: "reception@apexhealth.org", phone: "+1 (617) 555-0104", passwordHash: pwRecp, systemRole: SystemRole.RECEPTIONIST, roleId: rolesForA.RECEPTIONIST.id, status: UserStatus.ACTIVE } }),
    prisma.user.create({ data: { hospitalId: hospitalA.id, staffId: staffLabTech.id, name: "Priya Sharma", email: "p.sharma@apexhealth.org", phone: "+1 (617) 555-0105", passwordHash: pwLab, systemRole: SystemRole.LAB_TECHNICIAN, roleId: rolesForA.LAB_TECHNICIAN.id, status: UserStatus.ACTIVE } }),
    prisma.user.create({ data: { hospitalId: hospitalA.id, staffId: staffPharmacist.id, name: "David Chen", email: "d.chen@apexhealth.org", phone: "+1 (617) 555-0106", passwordHash: pwPharm, systemRole: SystemRole.PHARMACIST, roleId: rolesForA.PHARMACIST.id, status: UserStatus.ACTIVE } }),
    prisma.user.create({ data: { hospitalId: hospitalA.id, staffId: staffAccountant.id, name: "Clara Oswald", email: "c.oswald@apexhealth.org", phone: "+1 (617) 555-0107", passwordHash: pwAcct, systemRole: SystemRole.ACCOUNTANT, roleId: rolesForA.ACCOUNTANT.id, status: UserStatus.ACTIVE } }),
    prisma.user.create({ data: { hospitalId: hospitalA.id, staffId: staffCashier.id, name: "James Okoro", email: "j.okoro@apexhealth.org", phone: "+1 (617) 555-0108", passwordHash: pwCash, systemRole: SystemRole.CASHIER, roleId: rolesForA.CASHIER.id, status: UserStatus.ACTIVE } }),
    prisma.user.create({ data: { hospitalId: hospitalA.id, staffId: staffDeptMgr.id, name: "Dr. Linda Park", email: "l.park@apexhealth.org", phone: "+1 (617) 555-0109", passwordHash: pwMgr, systemRole: SystemRole.DEPARTMENT_MANAGER, roleId: rolesForA.DEPARTMENT_MANAGER.id, status: UserStatus.ACTIVE } }),
  ]);
  console.log("✅ 9 user accounts created for Hospital A");

  // ─── Hospital B admin user (for tenant isolation testing) ──────────────────
  const staffAdminB = await prisma.staff.create({ data: { hospitalId: hospitalB.id, staffId: "STF-ADM-001", fullName: "Dr. Jonathan Brooks", phone: "+1 (212) 555-1001", email: "admin@metrogeneral.org", gender: Gender.MALE, professionalRole: ProfessionalRole.HOSPITAL_ADMIN, status: StaffStatus.ACTIVE } });
  await prisma.user.create({ data: { id: "usr_admin_hosp_b", hospitalId: hospitalB.id, staffId: staffAdminB.id, name: "Dr. Jonathan Brooks", email: "admin@metrogeneral.org", passwordHash: await hashPw("AdminB@Metro2025!"), systemRole: SystemRole.HOSPITAL_ADMIN, status: UserStatus.ACTIVE } });
  console.log("✅ Hospital B admin user created (for tenant isolation testing)");

  // ─── Demo Patients for Hospital A ─────────────────────────────────────────
  const patientsA = await Promise.all([
    prisma.patient.create({ data: { hospitalId: hospitalA.id, patientId: "PAT-1001", fullName: "Robert Sterling", phone: "+1 (617) 555-7811", dateOfBirth: new Date("1968-04-12"), gender: Gender.MALE, address: "45 Beacon St, Boston, MA", emergencyContact: "Emily Sterling - +1 (617) 555-7812", medicalHistory: "Hypertension, Type 2 Diabetes. NKDA.", status: PatientStatus.ACTIVE } }),
    prisma.patient.create({ data: { hospitalId: hospitalA.id, patientId: "PAT-1002", fullName: "Maria Garcia", phone: "+1 (617) 555-9234", dateOfBirth: new Date("1985-09-24"), gender: Gender.FEMALE, address: "128 Commonwealth Ave, Boston, MA", emergencyContact: "Carlos Garcia - +1 (617) 555-9235", medicalHistory: "Mild asthma. Penicillin allergy.", status: PatientStatus.ACTIVE } }),
    prisma.patient.create({ data: { hospitalId: hospitalA.id, patientId: "PAT-1003", fullName: "James Kowalski", phone: "+1 (617) 555-3419", dateOfBirth: new Date("1954-11-03"), gender: Gender.MALE, address: "88 Cambridge St, Cambridge, MA", medicalHistory: "CAD s/p Stent, Hyperlipidemia.", status: PatientStatus.ACTIVE } }),
    prisma.patient.create({ data: { hospitalId: hospitalA.id, patientId: "PAT-1004", fullName: "Amina Al-Mansoor", phone: "+1 (617) 555-6671", dateOfBirth: new Date("1992-07-19"), gender: Gender.FEMALE, address: "210 Tremont St, Boston, MA", medicalHistory: "Hypothyroidism on Levothyroxine.", status: PatientStatus.ACTIVE } }),
    prisma.patient.create({ data: { hospitalId: hospitalA.id, patientId: "PAT-1005", fullName: "Lucas Bennett", phone: "+1 (617) 555-4502", dateOfBirth: new Date("2015-02-14"), gender: Gender.MALE, address: "19 Harvard Ave, Brookline, MA", medicalHistory: "Childhood eczema. Peanut allergy.", status: PatientStatus.ACTIVE } }),
    prisma.patient.create({ data: { hospitalId: hospitalA.id, patientId: "PAT-1006", fullName: "Hannah Kim", phone: "+1 (617) 555-8921", dateOfBirth: new Date("2000-12-05"), gender: Gender.FEMALE, address: "55 Boylston St, Boston, MA", medicalHistory: "Migraine with aura.", status: PatientStatus.ACTIVE } }),
  ]);

  // Hospital B patient (MUST NOT be accessible by Hospital A users — tenant isolation test)
  await prisma.patient.create({ data: { hospitalId: hospitalB.id, patientId: "PAT-1001", fullName: "Jonathan Reynolds (Hospital B - CONFIDENTIAL)", phone: "+1 (212) 555-9988", dateOfBirth: new Date("1975-01-01"), gender: Gender.MALE, address: "72 Wall St, New York, NY", medicalHistory: "This record belongs to Hospital B only. If Hospital A can read this, isolation is BROKEN.", status: PatientStatus.ACTIVE } });
  console.log(`✅ ${patientsA.length} patients for Hospital A, 1 isolation test patient for Hospital B`);

  // ─── Demo Visits for Hospital A ────────────────────────────────────────────
  await Promise.all([
    prisma.visit.create({ data: { hospitalId: hospitalA.id, patientId: patientsA[0].id, departmentId: deptCardiology.id, doctorId: staffDoctor.id, status: VisitStatus.IN_CONSULTATION, complaint: "Exertional chest tightness", diagnosis: "Stable Angina Pectoris", treatment: "Adjust Lisinopril 20mg, Add Metoprolol 25mg BID." } }),
    prisma.visit.create({ data: { hospitalId: hospitalA.id, patientId: patientsA[1].id, departmentId: deptGeneralMed.id, doctorId: staffAdmin.id, visitDate: new Date(Date.now() - 86400000), status: VisitStatus.DISCHARGED, complaint: "Dry cough 3 weeks", diagnosis: "Post-viral bronchial hyperreactivity", treatment: "Albuterol HFA inhaler PRN." } }),
    prisma.visit.create({ data: { hospitalId: hospitalA.id, patientId: patientsA[2].id, departmentId: deptEmergency.id, doctorId: staffDoctor.id, visitDate: new Date(Date.now() - 14400000), status: VisitStatus.ADMITTED, complaint: "Acute palpitations", diagnosis: "Paroxysmal Atrial Fibrillation", treatment: "IV Diltiazem drip, Telemetry." } }),
    prisma.visit.create({ data: { hospitalId: hospitalA.id, patientId: patientsA[4].id, departmentId: deptPediatrics.id, status: VisitStatus.TRIAGE, complaint: "Fever 38.9°C and ear pain", diagnosis: "Acute Otitis Media (Right)", treatment: "Amoxicillin 90mg/kg/day x 10 days." } }),
  ]);
  console.log("✅ Demo visits created");

  // ─── Seed Audit Logs ───────────────────────────────────────────────────────
  await prisma.auditLog.createMany({ data: [
    { hospitalId: hospitalA.id, userId: userAdmin.id, action: "LOGIN", entity: "Auth", entityId: userAdmin.id, description: "Admin user seeded login event", ipAddress: "127.0.0.1" },
    { hospitalId: hospitalA.id, userId: userAdmin.id, action: "PATIENT_CREATED", entity: "Patient", entityId: patientsA[0].id, description: "Registered patient Robert Sterling (PAT-1001)", ipAddress: "192.168.1.45" },
    { hospitalId: hospitalA.id, userId: userDoctor.id, action: "PATIENT_VIEWED", entity: "Patient", entityId: patientsA[0].id, description: "Dr. Hayes viewed patient record PAT-1001", ipAddress: "192.168.1.50" },
    { hospitalId: hospitalA.id, userId: userDoctor.id, action: "VISIT_CREATED", entity: "Visit", description: "Consultation encounter created for PAT-1001", ipAddress: "192.168.1.50" },
  ]});
  console.log("✅ Audit logs seeded");

  console.log("\n🎉 Seed complete! Login credentials:");
  console.log("─────────────────────────────────────────────────────────");
  console.log("Hospital A - Apex Memorial Academic Hospital");
  console.log("  ADMIN        | admin@apexhealth.org      | Admin@Apex2025!");
  console.log("  DOCTOR       | dr.hayes@apexhealth.org   | Doctor@Apex2025!");
  console.log("  NURSE        | s.jenkins@apexhealth.org  | Nurse@Apex2025!");
  console.log("  RECEPTIONIST | reception@apexhealth.org  | Recept@Apex2025!");
  console.log("  LAB TECH     | p.sharma@apexhealth.org   | LabTech@Apex2025!");
  console.log("  PHARMACIST   | d.chen@apexhealth.org     | Pharma@Apex2025!");
  console.log("  ACCOUNTANT   | c.oswald@apexhealth.org   | Account@Apex2025!");
  console.log("  CASHIER      | j.okoro@apexhealth.org    | Cashier@Apex2025!");
  console.log("  DEPT MANAGER | l.park@apexhealth.org     | Manager@Apex2025!");
  console.log("─────────────────────────────────────────────────────────");
  console.log("Hospital B - Metropolitan General (Tenant Isolation Test)");
  console.log("  ADMIN        | admin@metrogeneral.org    | AdminB@Metro2025!");
  console.log("─────────────────────────────────────────────────────────");
}

main()
  .catch((e) => {
    console.error("❌ Seed failed:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
