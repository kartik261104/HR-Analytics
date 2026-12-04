import { getReportingPeriod } from '../constants/periods.js';
import { analyticsRepository } from '../repositories/analyticsRepository.js';
import { auditService } from './auditService.js';
import { notFound } from '../utils/AppError.js';

function sanitizeEmployeeForUser(emp, user) {
  const base = {
    id: emp.id,
    tenantId: emp.tenantId,
    employeeCode: emp.employeeCode,
    name: emp.name,
    roleTitle: emp.roleTitle,
    department: emp.department,
    status: emp.status,
    employmentType: emp.employmentType,
    location: emp.location,
    joinDate: emp.joinDate,
    tenureMonths: emp.tenureMonths,
    managerName: emp.managerName,
  };

  if (user.hasSalaryPermission && user.salaryDetailLevel === 'detailed') {
    return {
      ...base,
      annualCtcInr: emp.annualCtcInr,
      monthlyGrossInr: emp.monthlyGrossInr,
      currency: emp.currency,
      payBasis: emp.payBasis,
    };
  }

  return base;
}

function filterTrendsByPeriod(trends, period) {
  if (!period.monthNames || period.monthNames.length === 0) return [];
  const filtered = trends.filter((t) => period.monthNames.includes(t.month));
  return filtered.length > 0 ? filtered : trends;
}

export const analyticsService = {
  async getDashboard({ tenant, user, periodId, department }) {
    const period = getReportingPeriod(periodId);
    if (period.id === 'empty_jan_2025') {
      return { period, effectiveDepartment: department, isEmpty: true };
    }

    const [allDeptMetrics, allTrends, cycles] = await Promise.all([
      analyticsRepository.listDepartmentMetrics(tenant.id),
      analyticsRepository.listMonthlyTrends(tenant.id),
      analyticsRepository.listPerformanceCycles(tenant.id),
    ]);

    const scopedMetrics =
      department === 'All'
        ? allDeptMetrics
        : allDeptMetrics.filter((d) => d.department === department);

    if (scopedMetrics.length === 0) {
      return { period, effectiveDepartment: department, isEmpty: true };
    }

    const totalHeadcount = scopedMetrics.reduce((s, d) => s + d.activeHeadcount, 0);
    const priorHeadcount = scopedMetrics.reduce((s, d) => s + d.priorHeadcount, 0);
    const headcountDeltaPct =
      priorHeadcount > 0 ? ((totalHeadcount - priorHeadcount) / priorHeadcount) * 100 : 0;

    const attDepts = scopedMetrics.filter((d) => d.presentPct !== null);
    const attHeadcount = attDepts.reduce((s, d) => s + d.activeHeadcount, 0);
    const attendanceRate =
      attHeadcount > 0
        ? attDepts.reduce((s, d) => s + d.presentPct * d.activeHeadcount, 0) / attHeadcount
        : 0;
    const missingAttendancePct =
      attHeadcount > 0
        ? attDepts.reduce((s, d) => s + d.missingUnloggedPct * d.activeHeadcount, 0) / attHeadcount
        : 0;

    const latestCycle = cycles[0];
    const cycleScopedDepts = latestCycle
      ? department === 'All'
        ? latestCycle.departmentCoverage
        : latestCycle.departmentCoverage.filter((d) => d.department === department)
      : [];
    const eligibleReviews = cycleScopedDepts.reduce((s, d) => s + d.eligible, 0);
    const completedReviews = cycleScopedDepts.reduce((s, d) => s + d.completed, 0);
    const reviewCompletionPct = eligibleReviews > 0 ? (completedReviews / eligibleReviews) * 100 : 0;

    const totalExits = scopedMetrics.reduce(
      (s, d) => s + d.voluntaryExits + d.involuntaryExits + d.unknownExits,
      0
    );
    const avgHeadcount = (totalHeadcount + priorHeadcount) / 2;
    const annualizedAttritionPct =
      avgHeadcount > 0 ? (totalExits / avgHeadcount) * (12 / period.monthsCount) * 100 : 0;
    const suppressionMin = tenant.policies?.suppressionMinGroup ?? 5;

    const orgTotalHeadcount = allDeptMetrics.reduce((s, d) => s + d.activeHeadcount, 0) || 1;
    const scaleRatio = department === 'All' ? 1 : totalHeadcount / orgTotalHeadcount;
    const periodTrends = filterTrendsByPeriod(allTrends, period).map((pt) => ({
      month: pt.month,
      headcount: Math.round(pt.headcount * scaleRatio),
      priorHeadcount: Math.round(pt.headcount * scaleRatio * 0.94),
      hires: Math.round(pt.hires * scaleRatio),
      exits: Math.round(pt.exits * scaleRatio),
      isPartialHistory: pt.isPartialHistory,
    }));

    const kpis = {
      headcount: totalHeadcount,
      priorHeadcount,
      headcountDeltaPct: Number(headcountDeltaPct.toFixed(1)),
      attendanceRate: Number(attendanceRate.toFixed(1)),
      missingAttendancePct: Number(missingAttendancePct.toFixed(1)),
      reviewCompletionPct: Number(reviewCompletionPct.toFixed(1)),
      completedReviews,
      eligibleReviews,
      annualizedAttritionPct: totalHeadcount < suppressionMin ? null : Number(annualizedAttritionPct.toFixed(1)),
      attritionSuppressed: totalHeadcount < suppressionMin,
      totalExits,
    };

    // FR-SAL-01: Strictly omit payroll KPI fields unless user holds explicit compensation permission
    if (user.hasSalaryPermission && user.salaryDetailLevel !== 'none') {
      kpis.payrollLakhs = Number(
        scopedMetrics.reduce((s, d) => s + d.annualPayrollLakhs, 0).toFixed(1)
      );
      kpis.priorPayrollLakhs = Number(
        scopedMetrics.reduce((s, d) => s + d.priorPayrollLakhs, 0).toFixed(1)
      );
    }

    return {
      period,
      effectiveDepartment: department,
      isEmpty: false,
      kpis,
      headcountTrend: periodTrends,
      departmentBreakdown: scopedMetrics.map((d) => ({
        department: d.department,
        activeHeadcount: d.activeHeadcount,
        onNotice: d.onNotice,
        probation: d.probation,
      })),
      attendanceBreakdown: attDepts.map((d) => ({
        department: d.department,
        headcount: d.activeHeadcount,
        presentPct: d.presentPct,
        approvedLeavePct: d.approvedLeavePct,
        recordedAbsencePct: d.recordedAbsencePct,
        missingUnloggedPct: d.missingUnloggedPct,
        priorPresentPct: d.priorPresentPct,
      })),
    };
  },

  async getEmployees({
    tenant,
    user,
    periodId,
    department,
    status,
    location,
    search,
    includeUnclassified,
    page,
    limit,
  }) {
    const period = getReportingPeriod(periodId);
    if (period.id === 'empty_jan_2025') {
      return { period, effectiveDepartment: department, isEmpty: true };
    }

    const allDeptMetrics = await analyticsRepository.listDepartmentMetrics(tenant.id);
    const scopedMetrics =
      department === 'All'
        ? allDeptMetrics.filter((d) => includeUnclassified || d.department !== 'Unclassified')
        : allDeptMetrics.filter((d) => d.department === department);

    const unclassifiedMetric = allDeptMetrics.find((d) => d.department === 'Unclassified');

    const summary = {
      totalHeadcount: scopedMetrics.reduce((s, d) => s + d.activeHeadcount, 0),
      fullTimeCount: scopedMetrics.reduce((s, d) => s + d.fullTime, 0),
      contractCount: scopedMetrics.reduce((s, d) => s + d.contract, 0),
      probationCount: scopedMetrics.reduce((s, d) => s + d.probation, 0),
      onNoticeCount: scopedMetrics.reduce((s, d) => s + d.onNotice, 0),
      unclassifiedCount: unclassifiedMetric?.activeHeadcount ?? 0,
    };

    const locations = await analyticsRepository.listEmployeeLocations(
      tenant.id,
      user.departmentScope
    );

    let employees = [];
    let totalEmployees = 0;

    // FR-EMP-03: Employee-level directory returned ONLY if user.canViewEmployeeDetails is true
    if (user.canViewEmployeeDetails) {
      const matched = await analyticsRepository.listEmployees(tenant.id, {
        department,
        includeUnclassified,
        status,
        location,
        search,
      });
      totalEmployees = matched.length;
      const start = (page - 1) * limit;
      employees = matched.slice(start, start + limit).map((e) => sanitizeEmployeeForUser(e, user));
    }

    return {
      period,
      effectiveDepartment: department,
      isEmpty: false,
      summary,
      departmentBreakdown: scopedMetrics.map((d) => ({
        department: d.department,
        activeHeadcount: d.activeHeadcount,
        fullTime: d.fullTime,
        contract: d.contract,
        probation: d.probation,
        onNotice: d.onNotice,
        avgTenureMonths: d.avgTenureMonths,
      })),
      locations,
      canViewEmployeeDetails: user.canViewEmployeeDetails,
      employees,
      pagination: {
        page,
        limit,
        total: totalEmployees,
      },
    };
  },

  async getEmployeeById({ tenant, user, employeeId }) {
    const emp = await analyticsRepository.findEmployeeById(tenant.id, employeeId);
    if (!emp) {
      throw notFound('Employee record not found.');
    }

    if (user.departmentScope && emp.department !== user.departmentScope) {
      await auditService.log({
        tenantId: tenant.id,
        actorUser: user,
        action: 'permission_denied',
        target: `Employee: ${employeeId}`,
        outcome: 'Denied',
        details: 'Attempted access to employee outside assigned department scope.',
      });
      throw notFound('Employee record not found in your authorized scope.');
    }

    return { employee: sanitizeEmployeeForUser(emp, user) };
  },

  async getAttendance({ tenant, periodId, department }) {
    const period = getReportingPeriod(periodId);
    if (period.id === 'empty_jan_2025') {
      return { period, effectiveDepartment: department, isEmpty: true };
    }

    const [allDeptMetrics, allTrends] = await Promise.all([
      analyticsRepository.listDepartmentMetrics(tenant.id),
      analyticsRepository.listMonthlyTrends(tenant.id),
    ]);

    const attRows = allDeptMetrics.filter(
      (d) => d.presentPct !== null && (department === 'All' || d.department === department)
    );

    const totalHeadcount = attRows.reduce((s, r) => s + r.activeHeadcount, 0) || 1;
    const weightedPresent =
      attRows.reduce((s, r) => s + r.presentPct * r.activeHeadcount, 0) / totalHeadcount;
    const weightedLeave =
      attRows.reduce((s, r) => s + r.approvedLeavePct * r.activeHeadcount, 0) / totalHeadcount;
    const weightedAbsence =
      attRows.reduce((s, r) => s + r.recordedAbsencePct * r.activeHeadcount, 0) / totalHeadcount;
    const weightedMissing =
      attRows.reduce((s, r) => s + r.missingUnloggedPct * r.activeHeadcount, 0) / totalHeadcount;

    const monthlyTrend = filterTrendsByPeriod(allTrends, period).map((pt) => ({
      month: pt.month,
      attendanceRate: pt.attendanceRate,
      priorAttendanceRate: Number((pt.attendanceRate - 1.1).toFixed(1)),
      missingAttendancePct: pt.missingAttendancePct,
      isPartialHistory: pt.isPartialHistory,
    }));

    return {
      period,
      effectiveDepartment: department,
      isEmpty: attRows.length === 0,
      summary: {
        weightedPresent: Number(weightedPresent.toFixed(1)),
        weightedLeave: Number(weightedLeave.toFixed(1)),
        weightedAbsence: Number(weightedAbsence.toFixed(1)),
        weightedMissing: Number(weightedMissing.toFixed(1)),
      },
      monthlyTrend,
      departmentRows: attRows.map((r) => ({
        department: r.department,
        headcount: r.activeHeadcount,
        presentPct: r.presentPct,
        approvedLeavePct: r.approvedLeavePct,
        recordedAbsencePct: r.recordedAbsencePct,
        missingUnloggedPct: r.missingUnloggedPct,
        priorPresentPct: r.priorPresentPct,
      })),
    };
  },

  async getPerformance({ tenant, periodId, department, cycleId }) {
    const period = getReportingPeriod(periodId);
    if (period.id === 'empty_jan_2025') {
      return { period, effectiveDepartment: department, isEmpty: true };
    }

    const cycles = await analyticsRepository.listPerformanceCycles(tenant.id);
    if (cycles.length === 0) {
      return { period, effectiveDepartment: department, isEmpty: true };
    }

    const selectedCycle = cycles.find((c) => c.id === cycleId) || cycles[0];
    const scopedDepts =
      department === 'All'
        ? selectedCycle.departmentCoverage
        : selectedCycle.departmentCoverage.filter((d) => d.department === department);

    const totalEligible = scopedDepts.reduce((s, d) => s + d.eligible, 0);
    const totalCompleted = scopedDepts.reduce((s, d) => s + d.completed, 0);
    const totalMissing = scopedDepts.reduce((s, d) => s + d.missing, 0);
    const coveragePct = totalEligible > 0 ? (totalCompleted / totalEligible) * 100 : 0;

    const deptShareRatio =
      selectedCycle.completedReviews > 0 ? totalCompleted / selectedCycle.completedReviews : 1;

    const ratings = selectedCycle.ratings.map((r) => ({
      ...r,
      count: Math.max(0, Math.round(r.count * deptShareRatio)),
    }));

    return {
      period,
      effectiveDepartment: department,
      isEmpty: false,
      cycles: cycles.map((c) => ({ id: c.id, name: c.name, period: c.period, status: c.status })),
      selectedCycle: {
        id: selectedCycle.id,
        name: selectedCycle.name,
        period: selectedCycle.period,
        status: selectedCycle.status,
        scaleDefinition: selectedCycle.scaleDefinition,
      },
      summary: {
        totalEligible,
        totalCompleted,
        totalMissing,
        coveragePct: Number(coveragePct.toFixed(1)),
      },
      ratings,
      departmentCoverage: scopedDepts,
    };
  },

  async getAttrition({ tenant, periodId, department, simulateSmallGroup = false }) {
    const period = getReportingPeriod(periodId);
    if (period.id === 'empty_jan_2025') {
      return { period, effectiveDepartment: department, isEmpty: true };
    }

    const [allDeptMetrics, allTrends] = await Promise.all([
      analyticsRepository.listDepartmentMetrics(tenant.id),
      analyticsRepository.listMonthlyTrends(tenant.id),
    ]);

    const suppressionMinGroup = tenant.policies?.suppressionMinGroup ?? 5;
    const scopedMetrics =
      department === 'All'
        ? allDeptMetrics.filter((d) => d.department !== 'Unclassified')
        : allDeptMetrics.filter((d) => d.department === department);

    const totalHeadcount = scopedMetrics.reduce((s, d) => s + d.activeHeadcount, 0);
    const priorHeadcount = scopedMetrics.reduce((s, d) => s + d.priorHeadcount, 0);
    const voluntaryExits = scopedMetrics.reduce((s, d) => s + d.voluntaryExits, 0);
    const involuntaryExits = scopedMetrics.reduce((s, d) => s + d.involuntaryExits, 0);
    const unknownExits = scopedMetrics.reduce((s, d) => s + d.unknownExits, 0);
    const totalExits = voluntaryExits + involuntaryExits + unknownExits;

    const avgHeadcount = (totalHeadcount + priorHeadcount) / 2 || 1;
    const annualizedAttrition = (totalExits / avgHeadcount) * (12 / period.monthsCount) * 100;
    const isSuppressed = Boolean(simulateSmallGroup) || totalHeadcount < suppressionMinGroup;

    const monthlyTrend = filterTrendsByPeriod(allTrends, period).map((m) => ({
      month: m.month,
      exits: m.exits,
      voluntaryExits: m.voluntaryExits,
      involuntaryExits: m.involuntaryExits,
      unknownExits: m.unknownExits,
      attritionRate: m.attritionRate,
      priorAttritionRate: Number((m.attritionRate + 0.18).toFixed(2)),
      isPartialHistory: m.isPartialHistory,
    }));

    const departmentBreakdown = allDeptMetrics
      .filter((d) => department === 'All' || d.department === department)
      .map((d) => {
        const suppressed = Boolean(simulateSmallGroup) || d.activeHeadcount < suppressionMinGroup;
        const exits = d.voluntaryExits + d.involuntaryExits + d.unknownExits;
        return {
          department: d.department,
          headcount: d.activeHeadcount,
          suppressed,
          suppressedReason: suppressed ? `Suppressed (n < ${suppressionMinGroup} privacy policy)` : null,
          voluntaryExits: suppressed ? null : d.voluntaryExits,
          involuntaryExits: suppressed ? null : d.involuntaryExits,
          unknownExits: suppressed ? null : d.unknownExits,
          totalExits: suppressed ? null : exits,
          attritionRate: suppressed ? null : d.attritionRate,
        };
      });

    return {
      period,
      effectiveDepartment: department,
      isEmpty: false,
      suppressionMinGroup,
      suppressed: isSuppressed,
      summary: isSuppressed
        ? {
            annualizedAttrition: null,
            voluntaryExits: null,
            involuntaryExits: null,
            unknownExits: null,
            totalExits: null,
          }
        : {
            annualizedAttrition: Number(annualizedAttrition.toFixed(1)),
            voluntaryExits,
            involuntaryExits,
            unknownExits,
            totalExits,
          },
      monthlyTrend,
      departmentBreakdown,
    };
  },

  async getSalary({ tenant, user, periodId, department, payBasis, checkMixedCurrency = false }) {
    const period = getReportingPeriod(periodId);
    if (period.id === 'empty_jan_2025') {
      return { period, effectiveDepartment: department, isEmpty: true };
    }

    await auditService.log({
      tenantId: tenant.id,
      actorUser: user,
      action: user.salaryDetailLevel === 'aggregate' ? 'salary_aggregate_viewed' : 'salary_detailed_viewed',
      target: `Salary Analytics (${user.salaryDetailLevel})`,
      outcome: 'Allowed',
      details: `Accessed ${payBasis} compensation view for scope: ${department}.`,
    });

    if (checkMixedCurrency) {
      return {
        period,
        effectiveDepartment: department,
        isEmpty: false,
        payBasis,
        detailLevel: user.salaryDetailLevel,
        mixedCurrencyBlocked: true,
        blockReason:
          'Incompatible currency (INR + USD) or unaligned pay basis detected without an approved FX conversion rule (FR-SAL-03).',
      };
    }

    const [allDeptMetrics, allTrends] = await Promise.all([
      analyticsRepository.listDepartmentMetrics(tenant.id),
      analyticsRepository.listMonthlyTrends(tenant.id),
    ]);

    const scopedMetrics =
      department === 'All'
        ? allDeptMetrics.filter((d) => d.department !== 'Unclassified')
        : allDeptMetrics.filter((d) => d.department === department);

    const multiplier = payBasis === 'Annual CTC' ? 1 : 1 / 12;
    const totalPayrollLakhs = scopedMetrics.reduce(
      (s, d) => s + d.annualPayrollLakhs * multiplier,
      0
    );
    const priorPayrollLakhs = scopedMetrics.reduce(
      (s, d) => s + d.priorPayrollLakhs * multiplier,
      0
    );
    const totalHeadcount = scopedMetrics.reduce((s, d) => s + d.activeHeadcount, 0) || 1;
    const meanCompensationInr = (totalPayrollLakhs * 100000) / totalHeadcount;

    const monthlyTrend = filterTrendsByPeriod(allTrends, period).map((pt) => ({
      month: pt.month,
      value: Number((pt.payrollCostLakhs * (payBasis === 'Annual CTC' ? 12 : 1)).toFixed(1)),
      priorValue: Number(
        (pt.payrollCostLakhs * 0.94 * (payBasis === 'Annual CTC' ? 12 : 1)).toFixed(1)
      ),
    }));

    const response = {
      period,
      effectiveDepartment: department,
      isEmpty: false,
      payBasis,
      detailLevel: user.salaryDetailLevel,
      mixedCurrencyBlocked: false,
      summary: {
        totalPayrollLakhs: Number(totalPayrollLakhs.toFixed(1)),
        priorPayrollLakhs: Number(priorPayrollLakhs.toFixed(1)),
        meanCompensationInr: Math.round(meanCompensationInr),
        totalHeadcount,
      },
      monthlyTrend,
      departmentPayroll: scopedMetrics.map((d) => ({
        department: d.department,
        payrollLakhs: Number((d.annualPayrollLakhs * multiplier).toFixed(1)),
        medianCtcLakhs: Number((d.medianCtcLakhs * multiplier).toFixed(1)),
      })),
    };

    // FR-SAL-04: Only include individual compensation records when salaryDetailLevel === 'detailed'
    if (user.salaryDetailLevel === 'detailed') {
      const empRows = await analyticsRepository.listEmployees(tenant.id, {
        department,
        includeUnclassified: true,
      });
      response.employees = empRows.map((e) => sanitizeEmployeeForUser(e, user));
    }

    return response;
  },
};
