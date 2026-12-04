export const REPORTING_PERIODS = [
  {
    id: 'fy26_ytd',
    label: 'FY 2026–27 YTD (Apr–Nov 2026)',
    shortLabel: 'FY 2026–27 YTD',
    dateRange: '01 Apr 2026 – 30 Nov 2026',
    comparablePriorLabel: 'FY 2025–26 (Apr–Nov 2025)',
    hasPartialHistory: true,
    historyCaveat: 'Apr–May 2026 attendance logs have 91.4% coverage due to legacy biometric migration.',
    monthsCount: 8,
    monthNames: ['Apr 26', 'May 26', 'Jun 26', 'Jul 26', 'Aug 26', 'Sep 26', 'Oct 26', 'Nov 26'],
  },
  {
    id: 'q4_2026',
    label: 'Q4 2026 (Oct–Nov 2026, MTD)',
    shortLabel: 'Q4 2026',
    dateRange: '01 Oct 2026 – 30 Nov 2026',
    comparablePriorLabel: 'Q3 2026 (Jul–Sep 2026)',
    hasPartialHistory: false,
    monthsCount: 2,
    monthNames: ['Oct 26', 'Nov 26'],
  },
  {
    id: 'q3_2026',
    label: 'Q3 2026 (Jul–Sep 2026)',
    shortLabel: 'Q3 2026',
    dateRange: '01 Jul 2026 – 30 Sep 2026',
    comparablePriorLabel: 'Q2 2026 (Apr–Jun 2026)',
    hasPartialHistory: false,
    monthsCount: 3,
    monthNames: ['Jul 26', 'Aug 26', 'Sep 26'],
  },
  {
    id: 'nov_2026',
    label: 'November 2026',
    shortLabel: 'Nov 2026',
    dateRange: '01 Nov 2026 – 30 Nov 2026',
    comparablePriorLabel: 'October 2026',
    hasPartialHistory: false,
    monthsCount: 1,
    monthNames: ['Nov 26'],
  },
  {
    id: 'empty_jan_2025',
    label: 'January 2025 (Pre-Onboarding)',
    shortLabel: 'Jan 2025',
    dateRange: '01 Jan 2025 – 31 Jan 2025',
    comparablePriorLabel: null,
    hasPartialHistory: false,
    monthsCount: 1,
    monthNames: [],
  },
];

export const VALID_PERIOD_IDS = REPORTING_PERIODS.map((p) => p.id);

export function getReportingPeriod(periodId) {
  return REPORTING_PERIODS.find((p) => p.id === periodId) || REPORTING_PERIODS[0];
}
