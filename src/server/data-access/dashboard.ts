import { prisma } from "@/lib/db";
import { format, subDays, startOfDay, endOfDay } from "date-fns";

export async function getHospitalDashboardData(hospitalId: string) {
  const now = new Date();
  const todayStart = startOfDay(now);
  const todayEnd = endOfDay(now);

  const [
    totalPatients,
    todayRegistrations,
    todayVisitsCount,
    consultationsToday,
    totalLabTests,
    pendingLabsCount,
    totalPrescriptions,
    pendingPrescriptionsCount,
    waitingVisitsCount,
    invoicesAggregate,
    todayPaymentsAggregate,
    allPaymentsAggregate,
    departments,
    recentVisits,
    pendingLabRequests,
    pendingPrescriptions,
    activeStaff,
    recentPayments,
  ] = await Promise.all([
    // 1. Total Patients
    prisma.patient.count({ where: { hospitalId } }),

    // 2. Today's Patient Registrations
    prisma.patient.count({
      where: {
        hospitalId,
        createdAt: { gte: todayStart, lte: todayEnd },
      },
    }),

    // 3. Today's Visits
    prisma.visit.count({
      where: {
        hospitalId,
        visitDate: { gte: todayStart, lte: todayEnd },
      },
    }),

    // 4. Consultations Today
    prisma.consultation.count({
      where: {
        hospitalId,
        createdAt: { gte: todayStart, lte: todayEnd },
      },
    }),

    // 5. Total Lab Tests
    prisma.labRequest.count({ where: { hospitalId } }),

    // 6. Pending Lab Requests
    prisma.labRequest.count({
      where: {
        hospitalId,
        status: { in: ["REQUESTED", "PENDING", "ACCEPTED", "SAMPLE_COLLECTED", "PROCESSING"] },
      },
    }),

    // 7. Total Prescriptions
    prisma.prescription.count({ where: { hospitalId } }),

    // 8. Pending Prescriptions
    prisma.prescription.count({
      where: {
        hospitalId,
        status: { in: ["PENDING", "PROCESSING", "PARTIALLY_DISPENSED"] },
      },
    }),

    // 9. Waiting Queue Visits
    prisma.visit.count({
      where: {
        hospitalId,
        status: "WAITING",
      },
    }),

    // 10. Invoices Aggregation (Outstanding Debts & Total Billed)
    prisma.invoice.aggregate({
      where: { hospitalId, status: { not: "CANCELLED" } },
      _sum: { totalAmount: true, paidAmount: true, outstandingBalance: true },
      _count: { id: true },
    }),

    // 11. Today's Collections
    prisma.payment.aggregate({
      where: {
        hospitalId,
        paymentDate: { gte: todayStart, lte: todayEnd },
      },
      _sum: { amount: true },
      _count: { id: true },
    }),

    // 12. All Time Collections
    prisma.payment.aggregate({
      where: { hospitalId },
      _sum: { amount: true },
      _count: { id: true },
    }),

    // 13. Department Utilization & Stats
    prisma.department.findMany({
      where: { hospitalId },
      include: {
        _count: { select: { staff: true, visits: true } },
      },
    }),

    // 14. Recent Patient Activity (Last 10 visits)
    prisma.visit.findMany({
      where: { hospitalId },
      orderBy: { createdAt: "desc" },
      take: 8,
      include: {
        patient: { select: { id: true, patientId: true, fullName: true, gender: true } },
        department: { select: { name: true } },
        doctor: { select: { fullName: true } },
      },
    }),

    // 15. Actionable Pending Lab Requests
    prisma.labRequest.findMany({
      where: {
        hospitalId,
        status: { in: ["REQUESTED", "PENDING", "ACCEPTED", "SAMPLE_COLLECTED", "PROCESSING"] },
      },
      orderBy: { createdAt: "desc" },
      take: 6,
      include: {
        patient: { select: { fullName: true, patientId: true } },
        requestedBy: { select: { fullName: true } },
      },
    }),

    // 16. Actionable Pending Prescriptions
    prisma.prescription.findMany({
      where: {
        hospitalId,
        status: { in: ["PENDING", "PROCESSING", "PARTIALLY_DISPENSED"] },
      },
      orderBy: { createdAt: "desc" },
      take: 6,
      include: {
        patient: { select: { fullName: true, patientId: true } },
        prescribedBy: { select: { fullName: true } },
        items: true,
      },
    }),

    // 17. Active On-Duty Staff
    prisma.staff.findMany({
      where: { hospitalId, status: "ACTIVE" },
      take: 8,
      include: {
        department: { select: { name: true } },
      },
      orderBy: { updatedAt: "desc" },
    }),

    // 18. Recent Payment Transactions
    prisma.payment.findMany({
      where: { hospitalId },
      orderBy: { paymentDate: "desc" },
      take: 100,
      select: {
        amount: true,
        paymentMethod: true,
        paymentDate: true,
      },
    }),
  ]);

  // Generate 7-day Revenue Trends for Recharts
  const revenueTrendMap: Record<string, { revenue: number; collections: number }> = {};
  for (let i = 6; i >= 0; i--) {
    const d = subDays(now, i);
    const key = format(d, "MMM dd");
    revenueTrendMap[key] = { revenue: 0, collections: 0 };
  }

  recentPayments.forEach((p) => {
    const key = format(p.paymentDate, "MMM dd");
    if (revenueTrendMap[key]) {
      revenueTrendMap[key].collections += p.amount;
      revenueTrendMap[key].revenue += p.amount;
    }
  });

  const revenueTrendData = Object.entries(revenueTrendMap).map(([date, data]) => ({
    date,
    revenue: Math.round(data.revenue),
    collections: Math.round(data.collections),
  }));

  // Payment Method Breakdown for Pie/Donut Chart
  const methodMap: Record<string, number> = {
    CASH: 0,
    CARD: 0,
    BANK: 0,
    MOBILE_MONEY: 0,
    OTHER: 0,
  };
  recentPayments.forEach((p) => {
    methodMap[p.paymentMethod] = (methodMap[p.paymentMethod] || 0) + p.amount;
  });

  const paymentMethodData = Object.entries(methodMap)
    .filter(([_, val]) => val > 0 || true)
    .map(([name, value]) => ({
      name: name.replace("_", " "),
      value: Math.round(value),
    }));

  // Department Volume Data for Bar Chart
  const departmentVolumeData = departments.map((d) => ({
    name: d.name.length > 12 ? `${d.name.slice(0, 10)}...` : d.name,
    fullName: d.name,
    visits: d._count.visits,
    staff: d._count.staff,
  }));

  return {
    metrics: {
      totalPatients,
      todayPatients: todayRegistrations + todayVisitsCount,
      todayRegistrations,
      todayVisits: todayVisitsCount,
      consultationsToday,
      totalLabTests,
      pendingLabs: pendingLabsCount,
      totalPrescriptions,
      pendingPrescriptions: pendingPrescriptionsCount,
      waitingVisits: waitingVisitsCount,
      totalPendingRequests: pendingLabsCount + pendingPrescriptionsCount + waitingVisitsCount,
      todayRevenue: todayPaymentsAggregate._sum.amount || 0,
      totalCollectedRevenue: allPaymentsAggregate._sum.amount || 0,
      grossInvoiced: invoicesAggregate._sum.totalAmount || 0,
      outstandingDebt: invoicesAggregate._sum.outstandingBalance || 0,
    },
    visualizations: {
      revenueTrend: revenueTrendData,
      paymentMethods: paymentMethodData,
      departmentVolumes: departmentVolumeData,
    },
    sections: {
      recentPatientActivity: recentVisits.map((v) => ({
        id: v.id,
        patientName: v.patient.fullName,
        patientId: v.patient.patientId,
        gender: v.patient.gender,
        department: v.department?.name || "General OPD",
        doctor: v.doctor?.fullName || "Duty Officer",
        queueNumber: v.queueNumber,
        status: v.status,
        time: v.createdAt,
      })),
      pendingRequests: {
        labs: pendingLabRequests.map((l) => ({
          id: l.id,
          testName: l.testName,
          patientName: l.patient.fullName,
          patientId: l.patient.patientId,
          priority: l.priority,
          status: l.status,
          doctor: l.requestedBy.fullName,
          time: l.createdAt,
        })),
        prescriptions: pendingPrescriptions.map((rx) => ({
          id: rx.id,
          patientName: rx.patient.fullName,
          patientId: rx.patient.patientId,
          status: rx.status,
          itemCount: rx.items.length,
          doctor: rx.prescribedBy.fullName,
          time: rx.createdAt,
        })),
      },
      staffActivity: activeStaff.map((s) => ({
        id: s.id,
        staffId: s.staffId,
        fullName: s.fullName,
        role: s.professionalRole,
        department: s.department?.name || "General Roster",
        status: s.status,
      })),
    },
  };
}
