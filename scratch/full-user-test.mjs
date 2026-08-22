const BASE_URL = 'http://localhost:3000';
const results = [];

function pass(test, detail) {
  results.push({ test, status: 'PASS', detail });
  console.log('  OK  PASS: ' + test + (detail ? ' - ' + detail : ''));
}
function fail(test, detail) {
  results.push({ test, status: 'FAIL', detail });
  console.error('  XX  FAIL: ' + test + (detail ? ' - ' + detail : ''));
}
function warn(test, detail) {
  results.push({ test, status: 'WARN', detail });
  console.warn('  !!  WARN: ' + test + (detail ? ' - ' + detail : ''));
}

async function login(email, password) {
  try {
    const res = await fetch(BASE_URL + '/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
    });
    const setCookie = res.headers.get('set-cookie');
    if (setCookie) {
      const match = setCookie.match(/hms_session=([^;]+)/);
      if (match) return match[1];
    }
    const data = await res.json();
    return data?.data?.token || null;
  } catch (e) {
    return null;
  }
}

async function get(path, token) {
  const res = await fetch(BASE_URL + path, {
    headers: { Authorization: 'Bearer ' + token, Cookie: 'hms_session=' + token },
  });
  const data = await res.json().catch(() => ({}));
  return { status: res.status, data };
}

async function post(path, token, body) {
  const res = await fetch(BASE_URL + path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token, Cookie: 'hms_session=' + token },
    body: JSON.stringify(body || {}),
  });
  const data = await res.json().catch(() => ({}));
  return { status: res.status, data };
}

async function main() {
  console.log('=== HMS COMPREHENSIVE API TEST ===\n');

  // ADMIN
  console.log('[1/9] ADMIN');
  let adminToken = await login('admin@apexhealth.org', 'Admin@Apex2025!');
  if (!adminToken) { fail('Admin Login'); } else {
    pass('Admin Login');
    let r = await get('/api/v1/dashboard/stats', adminToken);
    r.status === 200 ? pass('Admin Dashboard Stats') : fail('Admin Dashboard Stats', 'HTTP ' + r.status + ' ' + JSON.stringify(r.data).slice(0,100));
    r = await get('/api/v1/staff?limit=5', adminToken);
    r.status === 200 ? pass('Admin Staff List', r.data?.data?.length + ' staff') : fail('Admin Staff List', 'HTTP ' + r.status + ' ' + JSON.stringify(r.data).slice(0,100));
    r = await get('/api/v1/patients?limit=5', adminToken);
    r.status === 200 ? pass('Admin Patients', r.data?.data?.length + ' patients') : fail('Admin Patients', 'HTTP ' + r.status + ' ' + JSON.stringify(r.data).slice(0,100));
    r = await get('/api/v1/hospitals/me', adminToken);
    r.status === 200 ? pass('Admin Hospital', r.data?.data?.name) : fail('Admin Hospital', 'HTTP ' + r.status);
    r = await get('/api/v1/departments?limit=5', adminToken);
    r.status === 200 ? pass('Admin Departments', r.data?.data?.length + ' depts') : fail('Admin Departments', 'HTTP ' + r.status + ' ' + JSON.stringify(r.data).slice(0,100));
    r = await get('/api/v1/audit-logs?limit=3', adminToken);
    r.status === 200 ? pass('Admin Audit Logs', r.data?.data?.length + ' logs') : fail('Admin Audit Logs', 'HTTP ' + r.status + ' ' + JSON.stringify(r.data).slice(0,100));
  }

  // RECEPTIONIST
  console.log('\n[2/9] RECEPTIONIST');
  let recepToken = await login('reception@apexhealth.org', 'Recept@Apex2025!');
  if (!recepToken) { fail('Receptionist Login'); } else {
    pass('Receptionist Login');
    let r = await get('/api/v1/patients?limit=5', recepToken);
    r.status === 200 ? pass('Receptionist Patients', r.data?.data?.length + ' patients') : fail('Receptionist Patients', 'HTTP ' + r.status + ' ' + JSON.stringify(r.data).slice(0,100));
    r = await get('/api/v1/visits?limit=5', recepToken);
    r.status === 200 ? pass('Receptionist Visits', r.data?.data?.length + ' visits') : fail('Receptionist Visits', 'HTTP ' + r.status + ' ' + JSON.stringify(r.data).slice(0,100));
    r = await post('/api/v1/patients', recepToken, { fullName: 'Test Patient API ' + Date.now(), gender: 'MALE', dateOfBirth: '1990-05-15', phone: '+1999888777' });
    r.status === 201 ? pass('Receptionist Create Patient', r.data?.data?.fullName) : fail('Receptionist Create Patient', 'HTTP ' + r.status + ' ' + JSON.stringify(r.data).slice(0,150));
  }

  // DOCTOR
  console.log('\n[3/9] DOCTOR');
  let doctorToken = await login('dr.hayes@apexhealth.org', 'Doctor@Apex2025!');
  if (!doctorToken) { fail('Doctor Login'); } else {
    pass('Doctor Login');
    let r = await get('/api/v1/consultations?limit=5', doctorToken);
    r.status === 200 ? pass('Doctor Consultations', r.data?.data?.length + ' consults') : fail('Doctor Consultations', 'HTTP ' + r.status + ' ' + JSON.stringify(r.data).slice(0,100));
    r = await get('/api/v1/visits?status=WAITING&limit=5', doctorToken);
    r.status === 200 ? pass('Doctor Waiting Visits', r.data?.data?.length + ' waiting') : fail('Doctor Waiting Visits', 'HTTP ' + r.status + ' ' + JSON.stringify(r.data).slice(0,100));
    r = await get('/api/v1/patients?limit=3', doctorToken);
    r.status === 200 ? pass('Doctor Patients', r.data?.data?.length + ' patients') : fail('Doctor Patients', 'HTTP ' + r.status + ' ' + JSON.stringify(r.data).slice(0,100));
  }

  // NURSE
  console.log('\n[4/9] NURSE');
  let nurseToken = await login('s.jenkins@apexhealth.org', 'Nurse@Apex2025!');
  if (!nurseToken) { fail('Nurse Login'); } else {
    pass('Nurse Login');
    let r = await get('/api/v1/visits?limit=5', nurseToken);
    r.status === 200 ? pass('Nurse Visits', r.data?.data?.length + ' visits') : fail('Nurse Visits', 'HTTP ' + r.status + ' ' + JSON.stringify(r.data).slice(0,100));
    r = await get('/api/v1/patients?limit=3', nurseToken);
    r.status === 200 ? pass('Nurse Patients', r.data?.data?.length + ' patients') : fail('Nurse Patients', 'HTTP ' + r.status + ' ' + JSON.stringify(r.data).slice(0,100));
  }

  // LAB TECH
  console.log('\n[5/9] LAB TECHNICIAN');
  let labToken = await login('p.sharma@apexhealth.org', 'LabTech@Apex2025!');
  if (!labToken) { fail('LabTech Login'); } else {
    pass('LabTech Login');
    let r = await get('/api/v1/laboratory/requests?limit=10', labToken);
    if (r.status === 200) {
      pass('LabTech Queue', r.data?.data?.length + ' requests');
      const pending = (r.data?.data || []).find(x => x.status === 'REQUESTED' || x.status === 'PENDING');
      if (pending) {
        let ar = await post('/api/v1/laboratory/requests/' + pending.id + '/accept', labToken, {});
        ar.status === 200 ? pass('LabTech Accept Req', pending.testName) : fail('LabTech Accept Req', 'HTTP ' + ar.status + ' ' + JSON.stringify(ar.data).slice(0,150));
        const aid = ar.data?.data?.id || pending.id;
        let cr = await post('/api/v1/laboratory/requests/' + aid + '/collect-sample', labToken, { sampleType: 'BLOOD', sampleNotes: 'Test' });
        cr.status === 200 ? pass('LabTech Collect Sample') : fail('LabTech Collect Sample', 'HTTP ' + cr.status + ' ' + JSON.stringify(cr.data).slice(0,150));
        let pr = await post('/api/v1/laboratory/requests/' + aid + '/process', labToken, {});
        pr.status === 200 ? pass('LabTech Process') : fail('LabTech Process', 'HTTP ' + pr.status + ' ' + JSON.stringify(pr.data).slice(0,150));
        let comr = await post('/api/v1/laboratory/requests/' + aid + '/complete', labToken, { result: 'Normal CBC results', resultFlag: 'NORMAL' });
        comr.status === 200 ? pass('LabTech Complete Test') : fail('LabTech Complete Test', 'HTTP ' + comr.status + ' ' + JSON.stringify(comr.data).slice(0,150));
      } else { warn('LabTech Accept Req', 'No REQUESTED/PENDING lab requests'); }
    } else { fail('LabTech Queue', 'HTTP ' + r.status + ' ' + JSON.stringify(r.data).slice(0,100)); }
    let ps = await get('/api/v1/laboratory/stats', labToken);
    ps.status === 200 ? pass('LabTech Stats') : fail('LabTech Stats', 'HTTP ' + ps.status);
    let pb = await get('/api/v1/pharmacy/prescriptions?limit=3', labToken);
    pb.status === 403 ? pass('LabTech Pharmacy Blocked (403)') : warn('LabTech Pharmacy NOT Blocked', 'HTTP ' + pb.status);
  }

  // PHARMACIST
  console.log('\n[6/9] PHARMACIST');
  let pharmToken = await login('d.chen@apexhealth.org', 'Pharma@Apex2025!');
  if (!pharmToken) { fail('Pharmacist Login'); } else {
    pass('Pharmacist Login');
    let r = await get('/api/v1/pharmacy/prescriptions?limit=10', pharmToken);
    if (r.status === 200) {
      pass('Pharmacist Prescriptions', r.data?.data?.length + ' prescriptions');
      const pending = (r.data?.data || []).find(x => x.status === 'PENDING' || x.status === 'ACTIVE');
      if (pending) {
        let ar = await post('/api/v1/pharmacy/prescriptions/' + pending.id + '/accept', pharmToken, {});
        ar.status === 200 ? pass('Pharmacist Accept Rx', 'Rx #' + pending.id.slice(-6)) : fail('Pharmacist Accept Rx', 'HTTP ' + ar.status + ' ' + JSON.stringify(ar.data).slice(0,150));
        const items = (pending.items || []).map(it => ({ itemId: it.id, dispensedQuantity: it.quantity, dispensedDrugName: it.drugName, itemStatus: 'DISPENSED' }));
        if (items.length > 0) {
          const rxId = ar.data?.data?.id || pending.id;
          let dr = await post('/api/v1/pharmacy/prescriptions/' + rxId + '/dispense', pharmToken, { items });
          dr.status === 200 ? pass('Pharmacist Dispense Rx') : fail('Pharmacist Dispense Rx', 'HTTP ' + dr.status + ' ' + JSON.stringify(dr.data).slice(0,150));
        } else { warn('Pharmacist Dispense', 'No items in prescription'); }
      } else { warn('Pharmacist Accept Rx', 'No PENDING/ACTIVE prescriptions'); }
    } else { fail('Pharmacist Prescriptions', 'HTTP ' + r.status + ' ' + JSON.stringify(r.data).slice(0,100)); }
    let lb = await get('/api/v1/laboratory/requests?limit=3', pharmToken);
    lb.status === 403 ? pass('Pharmacist Lab Blocked (403)') : warn('Pharmacist Lab NOT Blocked', 'HTTP ' + lb.status);
  }

  // ACCOUNTANT
  console.log('\n[7/9] ACCOUNTANT');
  let acctToken = await login('c.oswald@apexhealth.org', 'Account@Apex2025!');
  if (!acctToken) { fail('Accountant Login'); } else {
    pass('Accountant Login');
    let r = await get('/api/v1/billing?limit=5', acctToken);
    r.status === 200 ? pass('Accountant Billing', r.data?.data?.length + ' invoices') : fail('Accountant Billing', 'HTTP ' + r.status + ' ' + JSON.stringify(r.data).slice(0,100));
  }

  // CASHIER
  console.log('\n[8/9] CASHIER');
  let cashToken = await login('j.okoro@apexhealth.org', 'Cashier@Apex2025!');
  if (!cashToken) { fail('Cashier Login'); } else {
    pass('Cashier Login');
    let r = await get('/api/v1/billing?limit=5', cashToken);
    if (r.status === 200) {
      pass('Cashier Invoices', r.data?.data?.length + ' invoices');
      const unpaid = (r.data?.data || []).find(i => i.status === 'PARTIAL' || (i.status === 'UNPAID' && i.balanceDue > 0));
      if (unpaid) {
        let pr = await post('/api/v1/billing/' + unpaid.id + '/payments', cashToken, { amount: Math.min(unpaid.balanceDue, 10), paymentMethod: 'CASH', reference: 'TEST-' + Date.now() });
        pr.status === 201 ? pass('Cashier Record Payment') : fail('Cashier Record Payment', 'HTTP ' + pr.status + ' ' + JSON.stringify(pr.data).slice(0,150));
      } else { warn('Cashier Payment', 'No unpaid invoices'); }
    } else { fail('Cashier Invoices', 'HTTP ' + r.status + ' ' + JSON.stringify(r.data).slice(0,100)); }
  }

  // HOSPITAL B ADMIN
  console.log('\n[9/9] HOSPITAL B ADMIN');
  let adminBToken = await login('admin@metrogeneral.org', 'AdminB@Metro2025!');
  if (!adminBToken) { fail('Hospital B Login'); } else {
    pass('Hospital B Login');
    let r = await get('/api/v1/hospitals/me', adminBToken);
    r.status === 200 ? pass('Hospital B Info', r.data?.data?.name) : fail('Hospital B Info', 'HTTP ' + r.status);
    if (adminToken) {
      let ra = await get('/api/v1/patients?limit=5', adminBToken);
      let rb = await get('/api/v1/patients?limit=5', adminToken);
      if (ra.status === 200 && rb.status === 200) {
        const aIds = (ra.data?.data || []).map(p => p.id);
        const bIds = (rb.data?.data || []).map(p => p.id);
        const overlap = aIds.filter(id => bIds.includes(id));
        overlap.length === 0 ? pass('Tenant Isolation VERIFIED') : fail('TENANT ISOLATION BREACH', overlap.length + ' shared IDs!');
      }
    }
  }

  // SUMMARY
  console.log('\n=== SUMMARY ===');
  const passed = results.filter(r => r.status === 'PASS').length;
  const failed = results.filter(r => r.status === 'FAIL').length;
  const warned = results.filter(r => r.status === 'WARN').length;
  console.log('Total: ' + results.length + ' | PASS: ' + passed + ' | FAIL: ' + failed + ' | WARN: ' + warned);
  console.log('Success: ' + Math.round(passed/results.length*100) + '%');
  if (failed > 0) { console.log('\nFAILED:'); results.filter(r => r.status === 'FAIL').forEach(r => console.log('  * ' + r.test + ': ' + (r.detail || ''))); }
  if (warned > 0) { console.log('\nWARNINGS:'); results.filter(r => r.status === 'WARN').forEach(r => console.log('  ~ ' + r.test + ': ' + (r.detail || ''))); }
}

main().catch(console.error);

