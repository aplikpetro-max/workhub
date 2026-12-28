/**
 * Controlled automated verification suite for WorkHub Advanced Analytics & Reporting Engine v1.0.
 * All test fixtures are strictly in-memory, labeled TEST FIXTURES, and NEVER written to IndexedDB.
 *
 * Run with: npx tsx scripts/verify-analytics.ts
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {
  resolveDatePreset,
  resolvePreviousWindow,
  computeNextRunIso,
} from '../src/services/analytics/dateUtils';
import {
  validateSafeFormula,
  evaluateSafeFormula,
} from '../src/services/analytics/formulaEngine';
import {
  AnalyticsDataset,
  computeAnalyticsSnapshot,
  computeCrossModuleAnalytics,
  computeSampleTat,
  evaluateCustomKpi,
  invalidateAnalyticsCache,
} from '../src/services/analytics/analyticsEngine';
import {
  getAuthorizedDataSources,
  getAuthorizedFieldsForSource,
} from '../src/services/analytics/analyticsSchemas';
import {
  buildCsvContent,
  computeExportChecksum,
  sanitizeSpreadsheetCell,
} from '../src/services/analytics/reportExporter';
import type { AnalyticsFilterState, CustomKpiDefinition } from '../src/types';

let passed = 0;
function check(name: string, fn: () => void) {
  try {
    fn();
    passed += 1;
    console.log(`PASS  ${name}`);
  } catch (err) {
    console.error(`FAIL  ${name}`);
    console.error(err);
    process.exitCode = 1;
  }
}

const REF_DATE = new Date('2026-12-27T08:00:00Z'); // Sunday in Jakarta (2026-12-27 15:00 WIB)

// 1. Date presets
check('All 9 date presets resolve accurately', () => {
  const presets = [
    'today',
    'yesterday',
    'this_week',
    'last_week',
    'this_month',
    'last_month',
    'this_quarter',
    'this_year',
    'custom',
  ] as const;
  for (const p of presets) {
    const w = resolveDatePreset(p, '2026-11-01', '2026-11-10', 'Asia/Jakarta', REF_DATE);
    assert.ok(w.startDate <= w.endDate, `Preset ${p} start <= end`);
    assert.ok(w.days >= 1, `Preset ${p} days >= 1`);
  }
  const custom = resolveDatePreset('custom', '2026-11-15', '2026-11-10', 'Asia/Jakarta', REF_DATE);
  assert.equal(custom.startDate, '2026-11-10', 'Reversed custom dates auto-sorted');
  assert.equal(custom.endDate, '2026-11-15');
  assert.equal(custom.days, 6);

  const prev = resolvePreviousWindow(custom);
  assert.equal(prev.endDate, '2026-11-09');
  assert.equal(prev.days, 6);

  const nextRun = computeNextRunIso('weekly', REF_DATE);
  assert.ok(nextRun > REF_DATE.toISOString(), 'Next weekly run is in the future');
});

// 2. Safe Formula Parser (no eval/new Function)
check('Safe formula parser precedence, parens, unary minus, div-by-zero', () => {
  const allowed = ['count', 'total_in_period', 'sum_field'];
  assert.equal(evaluateSafeFormula('2 + 3 * 4', {}, allowed).value, 14);
  assert.equal(evaluateSafeFormula('(2 + 3) * 4', {}, allowed).value, 20);
  assert.equal(evaluateSafeFormula('-count + 10', { count: 4 }, allowed).value, 6);
  assert.equal(
    evaluateSafeFormula('(count / total_in_period) * 100', { count: 3, total_in_period: 12 }, allowed).value,
    25
  );
  const divZero = evaluateSafeFormula('count / 0', { count: 5 }, allowed);
  assert.equal(divZero.value, null);
  assert.match(divZero.error || '', /zero/i);
});

check('Safe formula parser rejects code injection & disallowed identifiers', () => {
  const allowed = ['count', 'total_in_period'];
  for (const bad of [
    'eval("1+1")',
    'constructor.constructor("return process")()',
    'window.location',
    '__proto__',
    'process.env',
    'unknown_var + 1',
    'count; alert(1)',
    'count && 1',
    '(count + 1',
    '',
  ]) {
    const v = validateSafeFormula(bad, allowed);
    assert.equal(v.valid, false, `Expected rejection for: ${bad}`);
  }
});

// 3. Controlled in-memory dataset (STRICTLY TEST FIXTURES)
const testDataset: AnalyticsDataset = {
  organizationId: 'org-A',
  activities: [
    {
      id: 'FIXTURE-ACT-1',
      activityDate: '2026-12-10',
      category: 'Operations',
      title: 'FIXTURE Routine check',
      location: 'Site Alpha',
      relatedPersonOrDept: 'Lab',
      status: 'Completed',
      priority: 'Normal',
      createdAt: '2026-12-10T01:00:00Z',
      updatedAt: '2026-12-10T02:00:00Z',
    } as unknown as AnalyticsDataset['activities'][number],
  ],
  followUps: [
    {
      id: 'FIXTURE-FU-1',
      title: 'FIXTURE Open Action',
      department: 'Lab',
      pic: 'Tester',
      priority: 'High',
      startDate: '2026-12-01',
      dueDate: '2026-12-05',
      progressPercentage: 20,
      status: 'Overdue',
      createdAt: '2026-12-01T00:00:00Z',
      updatedAt: '2026-12-06T00:00:00Z',
    } as AnalyticsDataset['followUps'][number],
  ],
  sampleReceivings: [
    {
      id: 'FIXTURE-SR-1',
      registerNo: 'REG-1',
      sampleId: 'FIXTURE-S1',
      samplingDate: '2026-12-10',
      samplingTime: '08:00',
      receivedDate: '2026-12-10',
      receivedTime: '10:00',
      originFacility: 'Site Alpha',
      samplingPoint: 'SP-1',
      sampleType: 'Condensate',
      priority: 'Routine',
      condition: 'Good',
      qty: 1,
      status: 'Completed',
    } as unknown as AnalyticsDataset['sampleReceivings'][number],
  ],
  testRequests: [],
  samplingPoints: [
    {
      id: 'FIXTURE-SP-1',
      sampleId: 'FIXTURE-S1',
      sampleDate: '2026-12-10',
      analysisDate: '2026-12-10',
      analysisTime: '14:00',
      samplingPoint: 'SP-1',
      wellOrUnit: 'Unit 1',
      category: 'Condensate',
      sampleType: 'Condensate',
      testedBy: 'Analyst A',
      shift: 'Day',
      overallStatus: 'Completed',
      approvals: { approvedAt: '2026-12-11T10:00:00Z' },
      parameters: [
        { name: 'RVP', value: 10.5, unit: 'psi', status: 'In Spec', instrumentId: 'EQ-1' },
        { name: 'Water', value: 2.1, unit: '%', status: 'Out of Spec', instrumentId: 'EQ-1' },
      ],
    } as unknown as AnalyticsDataset['samplingPoints'][number],
  ],
  qcSamples: [
    {
      id: 'FIXTURE-QC-1',
      qcId: 'QC-1',
      organizationId: 'org-A',
      siteId: 'Site Alpha',
      parameterName: 'RVP',
      analysisDate: '2026-12-10',
      evaluation: 'PASS',
      instrumentId: 'EQ-1',
      analyst: 'Analyst A',
    } as unknown as AnalyticsDataset['qcSamples'][number],
    {
      id: 'FIXTURE-QC-OTHER-ORG',
      qcId: 'QC-FOREIGN',
      organizationId: 'org-B',
      siteId: 'Site Beta',
      parameterName: 'RVP',
      analysisDate: '2026-12-10',
      evaluation: 'FAIL',
      instrumentId: 'EQ-99',
      analyst: 'Foreign Analyst',
    } as unknown as AnalyticsDataset['qcSamples'][number],
  ],
  qcBatches: [],
  coaDocuments: [],
  equipment: [
    {
      id: 'EQ-1',
      tagNumber: 'GC-01',
      name: 'Gas Chromatograph',
      area: 'Site Alpha',
      system: 'Lab',
      issueDate: '2026-12-01',
      downtimeHours: 4,
      status: 'Repaired',
      operationalStatus: 'Operational',
      calibrationStatus: 'Valid',
      calibrationHistory: [],
      dailyVerifications: [],
    } as unknown as AnalyticsDataset['equipment'][number],
  ],
  materialInventory: [
    {
      id: 'MAT-1',
      date: '2026-12-05',
      material: 'Methanol HPLC',
      category: 'Solvent',
      status: 'RECEIVED',
      qty: 10,
      unit: 'L',
      fromLocation: 'Store',
      goToLocation: 'Site Alpha',
      condition: 'Good',
      consumptionLogs: [
        { id: 'CL-1', date: '2026-12-11', qtyUsed: 2.5, unit: 'L', usedBy: 'Analyst A' },
      ],
    } as unknown as AnalyticsDataset['materialInventory'][number],
    {
      id: 'MAT-2-NO-LOGS',
      date: '2026-12-05',
      material: 'Hexane',
      category: 'Solvent',
      status: 'DELIVERED',
      qty: 50,
      unit: 'L',
      fromLocation: 'Store',
      goToLocation: 'Site Alpha',
      condition: 'Good',
      // NO consumptionLogs — must NOT be inferred as chemical consumption!
    } as unknown as AnalyticsDataset['materialInventory'][number],
  ],
  deviations: [],
  qmsAudits: [],
  controlledDocuments: [],
  hse: [
    {
      id: 'FIXTURE-HSE-1',
      date: '2026-12-12',
      location: 'Site Alpha',
      type: 'Unsafe Condition',
      severity: 'Medium',
      reportedBy: 'Secret Reporter Name',
      status: 'Open',
    } as unknown as AnalyticsDataset['hse'][number],
  ],
  meetings: [],
  operationalLogsheets: [],
  samplingSchedules: [],
};

const baseFilters: AnalyticsFilterState = {
  organizationId: 'org-A',
  siteId: 'ALL',
  department: 'ALL',
  businessUnit: 'ALL',
  datePreset: 'custom',
  startDate: '2026-12-01',
  endDate: '2026-12-31',
  timezone: 'UTC',
  activityCategory: 'ALL',
  sampleType: 'ALL',
  testParameter: 'ALL',
  equipmentId: 'ALL',
  status: 'ALL',
  priority: 'ALL',
};

// 4. Org isolation, comparison honesty, material strictness, MTBF/MTTR gating
check('Org isolation excludes org-B QC record and comparison honesty avoids fake %', () => {
  invalidateAnalyticsCache();
  const snap = computeAnalyticsSnapshot(testDataset, baseFilters, true);

  assert.equal(snap.laboratory.qcTotal, 1, 'Foreign org-B QC sample must be excluded');
  assert.equal(snap.laboratory.qcPassRatePct, 100, 'Only org-A PASS QC sample should count');

  const actKpi = snap.executiveKpis.find((k) => k.id === 'total-activities')!;
  assert.equal(actKpi.currentValue, 1);
  assert.equal(actKpi.previousPeriodHasData, false);
  assert.equal(actKpi.pctChange, null, 'Must return null pctChange when no prior data exists');

  // Strict consumptionLogs-only material consumption (must equal 2.5, NEVER 50 from DELIVERED qty!)
  assert.equal(snap.material.consumptionTransactions, 1);
  assert.equal(snap.material.consumptionTotalQty, 2.5);

  // Honest MTBF/MTTR gating
  assert.equal(snap.asset.reliabilityMetrics.eligible, false);
  assert.equal(snap.asset.reliabilityMetrics.mtbfHours, null);
});

// 5. All 5 explicit TAT definitions
check('All 5 TAT definitions compute exact hours without mixing timestamps', () => {
  const c2r = computeSampleTat(testDataset.sampleReceivings, testDataset.samplingPoints, 'collection_to_receipt');
  assert.equal(c2r.avgHours, 2); // 08:00 -> 10:00

  const r2a = computeSampleTat(testDataset.sampleReceivings, testDataset.samplingPoints, 'receipt_to_analysis');
  assert.equal(r2a.avgHours, 4); // 10:00 -> 14:00

  const a2ap = computeSampleTat(testDataset.sampleReceivings, testDataset.samplingPoints, 'analysis_to_approval');
  assert.equal(a2ap.avgHours, 20); // Dec 10 14:00 -> Dec 11 10:00

  const r2ap = computeSampleTat(testDataset.sampleReceivings, testDataset.samplingPoints, 'receipt_to_approval');
  assert.equal(r2ap.avgHours, 24); // Dec 10 10:00 -> Dec 11 10:00

  const e2e = computeSampleTat(testDataset.sampleReceivings, testDataset.samplingPoints, 'end_to_end');
  assert.equal(e2e.avgHours, 26); // Dec 10 08:00 -> Dec 11 10:00
});

// 6. Cross-module non-inflating joins
check('All 7 cross-module matrices return non-inflated counts', () => {
  const cms = computeCrossModuleAnalytics(testDataset, baseFilters);
  assert.equal(cms.length, 7);
  const calVsUsage = cms.find((c) => c.id === 'cal-vs-usage')!;
  assert.equal(calVsUsage.rows.length, 1, 'One row per unique equipment ID');
  // 2 analytical result params + 1 org-A QC sample (org-B excluded!) = 3
  assert.equal(calVsUsage.rows[0]['Tests Linked'], 3);
});

// 7. Custom KPI evaluation via safe formula
check('Custom KPI evaluates safely using recursive-descent parser', () => {
  const kpi: CustomKpiDefinition = {
    id: 'k1',
    organizationId: 'org-A',
    name: 'OOS Share',
    description: '',
    dataSource: 'analyticalResults',
    dataField: 'value',
    aggregation: 'FORMULA',
    formula: '(count / total_in_period) * 100',
    filters: [{ id: 'c1', field: 'status', operator: 'eq', value: 'Out of Spec' }],
    unit: '%',
    decimalPrecision: 1,
    targetValue: 0,
    reportingPeriod: 'custom',
    visualization: 'number',
    allowedRoles: ['Admin'],
    active: true,
    createdBy: 'Test',
    createdAt: '',
    updatedAt: '',
  };
  const evalRes = evaluateCustomKpi(kpi, testDataset, baseFilters);
  assert.equal(evalRes.value, 50); // 1 of 2 params is Out of Spec
  assert.equal(evalRes.rowCount, 1);
});

// 8. Permission & sensitive field filtering
check('Permission checks hide unauthorized sources and sensitive HSE reporter field', () => {
  const limitedSources = getAuthorizedDataSources(['work.daily_log.view']);
  assert.deepEqual(
    limitedSources.map((s) => s.key),
    ['activities']
  );

  const withoutSensitive = getAuthorizedFieldsForSource('hse', ['safety.hse.view']);
  assert.equal(
    withoutSensitive.some((f) => f.key === 'reportedBy'),
    false,
    'Sensitive reportedBy must be hidden without safety.hse.sensitive'
  );

  const withSensitive = getAuthorizedFieldsForSource('hse', [
    'safety.hse.view',
    'safety.hse.sensitive',
  ]);
  assert.equal(
    withSensitive.some((f) => f.key === 'reportedBy'),
    true,
    'Sensitive reportedBy visible with explicit permission'
  );
});

// 9. CSV formula injection protection & checksum
check('CSV exporter neutralizes formula injection (CWE-1236) and computes checksum', () => {
  assert.equal(sanitizeSpreadsheetCell('=CMD("calc")'), `'=CMD("calc")`);
  assert.equal(sanitizeSpreadsheetCell('+1+1'), `'+1+1`);
  assert.equal(sanitizeSpreadsheetCell('@SUM(A1)'), `'@SUM(A1)`);
  assert.equal(sanitizeSpreadsheetCell(42), 42);

  const csv = buildCsvContent(['Name', 'Note'], [{ Name: '=HYPERLINK("x")', Note: 'ok, "quoted"' }]);
  assert.ok(csv.startsWith('\uFEFF'), 'UTF-8 BOM present');
  assert.ok(csv.includes(`"'=HYPERLINK(""x"")"`), 'Formula neutralized and quotes escaped');
  assert.match(computeExportChecksum(csv), /^FNV-[0-9A-F]{8}$/);
});

// 10. Static DB_VERSION 10 & Backup v2.8.0 checks + zero eval/new Function
check('DB_VERSION === 10, backup v2.8.0, and zero eval/new Function in analytics layer', () => {
  const dbSrc = fs.readFileSync('src/services/db.ts', 'utf8');
  assert.match(dbSrc, /DB_VERSION\s*=\s*10\b/);
  assert.match(dbSrc, /2\.8\.0/);
  for (const store of [
    'analyticsKpis',
    'analyticsReportTemplates',
    'analyticsFilterPresets',
    'analyticsSchedules',
    'analyticsHistory',
  ]) {
    assert.ok(dbSrc.includes(`'${store}'`), `Missing store ${store} in db.ts`);
  }

  for (const file of [
    'src/services/analytics/formulaEngine.ts',
    'src/services/analytics/analyticsEngine.ts',
    'src/services/analytics/reportExporter.ts',
    'src/components/analytics/CustomKpiBuilderTab.tsx',
    'src/components/analytics/ReportBuilderTab.tsx',
  ]) {
    const src = fs.readFileSync(file, 'utf8');
    // Ignore comments mentioning eval()
    const stripped = src.replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '');
    assert.equal(/\beval\s*\(/.test(stripped), false, `eval() found in ${file}`);
    assert.equal(/\bnew\s+Function\s*\(/.test(stripped), false, `new Function() found in ${file}`);
  }
});

console.log(`\nSummary: ${passed} passed, ${process.exitCode ? 'with failures' : '0 failed'}`);
