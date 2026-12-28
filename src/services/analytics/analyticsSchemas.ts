import type { AnalyticsDataSourceKey } from '../../types';
import { hasNavPermission } from '../../config/navigationConfig';

export interface AnalyticsFieldDef {
  key: string;
  label: string;
  type: 'string' | 'number' | 'date' | 'boolean';
  sensitive?: boolean;
}

export interface AnalyticsSourceSchema {
  key: AnalyticsDataSourceKey;
  label: string;
  group: string;
  dateField: string;
  requiredPermission: string;
  drilldownRoute:
    | 'daily-log'
    | 'follow-up'
    | 'sample-receiving'
    | 'test-requests'
    | 'lab-monitoring'
    | 'analytical-results'
    | 'qc-management'
    | 'certificate-of-analysis'
    | 'equipment'
    | 'material-inventory'
    | 'chemical-reagents'
    | 'deviation-capa'
    | 'quality-management'
    | 'document-control'
    | 'hse'
    | 'meetings'
    | 'operational-monitoring'
    | 'sampling-schedule';
  fields: readonly AnalyticsFieldDef[];
}

export const ANALYTICS_SOURCE_SCHEMAS: Record<AnalyticsDataSourceKey, AnalyticsSourceSchema> = {
  activities: {
    key: 'activities',
    label: 'Daily Work Log (Activities)',
    group: 'Work Management',
    dateField: 'activityDate',
    requiredPermission: 'work.daily_log.view',
    drilldownRoute: 'daily-log',
    fields: [
      { key: 'id', label: 'Activity ID', type: 'string' },
      { key: 'activityDate', label: 'Date', type: 'date' },
      { key: 'category', label: 'Category', type: 'string' },
      { key: 'title', label: 'Title', type: 'string' },
      { key: 'location', label: 'Location / Site', type: 'string' },
      { key: 'relatedPersonOrDept', label: 'Department / PIC', type: 'string' },
      { key: 'status', label: 'Status', type: 'string' },
      { key: 'priority', label: 'Priority', type: 'string' },
    ],
  },
  followUps: {
    key: 'followUps',
    label: 'Action Tracker',
    group: 'Work Management',
    dateField: 'startDate',
    requiredPermission: 'work.action_tracker.view',
    drilldownRoute: 'follow-up',
    fields: [
      { key: 'id', label: 'Action ID', type: 'string' },
      { key: 'title', label: 'Title', type: 'string' },
      { key: 'department', label: 'Department', type: 'string' },
      { key: 'pic', label: 'PIC', type: 'string' },
      { key: 'priority', label: 'Priority', type: 'string' },
      { key: 'startDate', label: 'Start Date', type: 'date' },
      { key: 'dueDate', label: 'Due Date', type: 'date' },
      { key: 'completionDate', label: 'Completion Date', type: 'date' },
      { key: 'progressPercentage', label: 'Progress (%)', type: 'number' },
      { key: 'status', label: 'Status', type: 'string' },
    ],
  },
  sampleReceivings: {
    key: 'sampleReceivings',
    label: 'Sample Management',
    group: 'Laboratory Management',
    dateField: 'receivedDate',
    requiredPermission: 'lims.samples.view',
    drilldownRoute: 'sample-receiving',
    fields: [
      { key: 'registerNo', label: 'Register No', type: 'string' },
      { key: 'sampleId', label: 'Sample ID', type: 'string' },
      { key: 'receivedDate', label: 'Received Date', type: 'date' },
      { key: 'originFacility', label: 'Site / Facility', type: 'string' },
      { key: 'samplingPoint', label: 'Sampling Point', type: 'string' },
      { key: 'sampleType', label: 'Sample Type', type: 'string' },
      { key: 'priority', label: 'Priority', type: 'string' },
      { key: 'condition', label: 'Condition', type: 'string' },
      { key: 'qty', label: 'Quantity', type: 'number' },
      { key: 'status', label: 'Status', type: 'string' },
    ],
  },
  testRequests: {
    key: 'testRequests',
    label: 'Test Requests',
    group: 'Laboratory Management',
    dateField: 'dueDate',
    requiredPermission: 'lims.requests.view',
    drilldownRoute: 'test-requests',
    fields: [
      { key: 'requestNo', label: 'Request No', type: 'string' },
      { key: 'sampleId', label: 'Sample ID', type: 'string' },
      { key: 'originFacility', label: 'Facility', type: 'string' },
      { key: 'requesterDepartment', label: 'Department', type: 'string' },
      { key: 'category', label: 'Category', type: 'string' },
      { key: 'priority', label: 'Priority', type: 'string' },
      { key: 'dueDate', label: 'Due Date', type: 'date' },
      { key: 'assignedLab', label: 'Assigned Lab', type: 'string' },
      { key: 'assignedAnalyst', label: 'Analyst', type: 'string' },
      { key: 'status', label: 'Status', type: 'string' },
    ],
  },
  samplingPoints: {
    key: 'samplingPoints',
    label: 'Testing & Analysis Groups',
    group: 'Laboratory Management',
    dateField: 'sampleDate',
    requiredPermission: 'lims.testing.view',
    drilldownRoute: 'lab-monitoring',
    fields: [
      { key: 'id', label: 'Group ID', type: 'string' },
      { key: 'sampleId', label: 'Sample ID', type: 'string' },
      { key: 'sampleDate', label: 'Sample Date', type: 'date' },
      { key: 'samplingPoint', label: 'Sampling Point', type: 'string' },
      { key: 'wellOrUnit', label: 'Unit / Asset', type: 'string' },
      { key: 'sampleType', label: 'Sample Type', type: 'string' },
      { key: 'jobType', label: 'Job Type', type: 'string' },
      { key: 'testedBy', label: 'Analyst', type: 'string' },
      { key: 'shift', label: 'Shift', type: 'string' },
      { key: 'overallStatus', label: 'Overall Status', type: 'string' },
    ],
  },
  analyticalResults: {
    key: 'analyticalResults',
    label: 'Analytical Results (Parameters)',
    group: 'Laboratory Management',
    dateField: 'sampleDate',
    requiredPermission: 'lims.results.view',
    drilldownRoute: 'analytical-results',
    fields: [
      { key: 'resultId', label: 'Result ID', type: 'string' },
      { key: 'sampleId', label: 'Sample ID', type: 'string' },
      { key: 'sampleDate', label: 'Sample Date', type: 'date' },
      { key: 'samplingPoint', label: 'Sampling Point', type: 'string' },
      { key: 'sampleType', label: 'Sample Type', type: 'string' },
      { key: 'parameterName', label: 'Parameter', type: 'string' },
      { key: 'method', label: 'Method', type: 'string' },
      { key: 'value', label: 'Value', type: 'number' },
      { key: 'unit', label: 'Unit', type: 'string' },
      { key: 'status', label: 'Spec Status', type: 'string' },
      { key: 'reviewStatus', label: 'Review Status', type: 'string' },
      { key: 'approvalStatus', label: 'Approval Status', type: 'string' },
      { key: 'testedBy', label: 'Analyst', type: 'string' },
    ],
  },
  qcSamples: {
    key: 'qcSamples',
    label: 'QC Samples',
    group: 'Laboratory Management',
    dateField: 'analysisDate',
    requiredPermission: 'lims.qc.view',
    drilldownRoute: 'qc-management',
    fields: [
      { key: 'qcId', label: 'QC ID', type: 'string' },
      { key: 'analysisDate', label: 'Analysis Date', type: 'date' },
      { key: 'qcType', label: 'QC Type', type: 'string' },
      { key: 'parameterName', label: 'Parameter', type: 'string' },
      { key: 'method', label: 'Method', type: 'string' },
      { key: 'analyst', label: 'Analyst', type: 'string' },
      { key: 'recoveryPercent', label: 'Recovery (%)', type: 'number' },
      { key: 'rpdPercent', label: 'RPD (%)', type: 'number' },
      { key: 'evaluation', label: 'Evaluation', type: 'string' },
      { key: 'workflowStatus', label: 'Workflow Status', type: 'string' },
    ],
  },
  qcBatches: {
    key: 'qcBatches',
    label: 'QC Batches',
    group: 'Laboratory Management',
    dateField: 'startDate',
    requiredPermission: 'lims.qc.view',
    drilldownRoute: 'qc-management',
    fields: [
      { key: 'batchNo', label: 'Batch No', type: 'string' },
      { key: 'startDate', label: 'Start Date', type: 'date' },
      { key: 'parameterName', label: 'Parameter', type: 'string' },
      { key: 'method', label: 'Method', type: 'string' },
      { key: 'analyst', label: 'Analyst', type: 'string' },
      { key: 'status', label: 'Status', type: 'string' },
      { key: 'releaseStatus', label: 'Release Status', type: 'string' },
    ],
  },
  coaDocuments: {
    key: 'coaDocuments',
    label: 'Certificates of Analysis',
    group: 'Laboratory Management',
    dateField: 'issueDate',
    requiredPermission: 'lims.coa.view',
    drilldownRoute: 'certificate-of-analysis',
    fields: [
      { key: 'certificateNo', label: 'Certificate No', type: 'string' },
      { key: 'issueDate', label: 'Issue Date', type: 'date' },
      { key: 'siteId', label: 'Site', type: 'string' },
      { key: 'status', label: 'Status', type: 'string' },
      { key: 'version', label: 'Version', type: 'number' },
      { key: 'hasOosResults', label: 'Has OOS', type: 'boolean' },
    ],
  },
  equipment: {
    key: 'equipment',
    label: 'Equipment & Instruments',
    group: 'Asset & Resources',
    dateField: 'issueDate',
    requiredPermission: 'asset.equipment.view',
    drilldownRoute: 'equipment',
    fields: [
      { key: 'tagNumber', label: 'Tag Number', type: 'string' },
      { key: 'name', label: 'Equipment Name', type: 'string' },
      { key: 'area', label: 'Area / Site', type: 'string' },
      { key: 'system', label: 'System', type: 'string' },
      { key: 'assetClass', label: 'Asset Class', type: 'string' },
      { key: 'issueDate', label: 'Issue Date', type: 'date' },
      { key: 'downtimeHours', label: 'Downtime (hrs)', type: 'number' },
      { key: 'status', label: 'Maintenance Status', type: 'string' },
      { key: 'operationalStatus', label: 'Operational Status', type: 'string' },
      { key: 'calibrationStatus', label: 'Calibration Status', type: 'string' },
      { key: 'pic', label: 'PIC', type: 'string' },
    ],
  },
  materialInventory: {
    key: 'materialInventory',
    label: 'Material & Logistics',
    group: 'Laboratory Resources',
    dateField: 'date',
    requiredPermission: 'resources.material.view',
    drilldownRoute: 'material-inventory',
    fields: [
      { key: 'docNo', label: 'Doc No', type: 'string' },
      { key: 'date', label: 'Date', type: 'date' },
      { key: 'material', label: 'Material', type: 'string' },
      { key: 'category', label: 'Category', type: 'string' },
      { key: 'status', label: 'Movement Type', type: 'string' },
      { key: 'qty', label: 'Quantity', type: 'number' },
      { key: 'unit', label: 'Unit', type: 'string' },
      { key: 'fromLocation', label: 'From', type: 'string' },
      { key: 'goToLocation', label: 'To', type: 'string' },
      { key: 'condition', label: 'Condition', type: 'string' },
      { key: 'expiryDate', label: 'Expiry Date', type: 'date' },
    ],
  },
  reagentConsumptions: {
    key: 'reagentConsumptions',
    label: 'Chemical Consumption Transactions',
    group: 'Laboratory Resources',
    dateField: 'date',
    requiredPermission: 'resources.chemicals.view',
    drilldownRoute: 'chemical-reagents',
    fields: [
      { key: 'date', label: 'Consumption Date', type: 'date' },
      { key: 'material', label: 'Chemical / Reagent', type: 'string' },
      { key: 'category', label: 'Category', type: 'string' },
      { key: 'qtyUsed', label: 'Qty Used', type: 'number' },
      { key: 'unit', label: 'Unit', type: 'string' },
      { key: 'site', label: 'Site / Location', type: 'string' },
      { key: 'batchOrSampleRef', label: 'Batch / Sample Ref', type: 'string' },
      { key: 'usedBy', label: 'Used By', type: 'string' },
    ],
  },
  deviations: {
    key: 'deviations',
    label: 'Deviation & CAPA',
    group: 'Quality & Compliance',
    dateField: 'eventDate',
    requiredPermission: 'quality.capa.view',
    drilldownRoute: 'deviation-capa',
    fields: [
      { key: 'caseNo', label: 'Case No', type: 'string' },
      { key: 'eventDate', label: 'Event Date', type: 'date' },
      { key: 'title', label: 'Title', type: 'string' },
      { key: 'source', label: 'Source', type: 'string' },
      { key: 'severity', label: 'Severity', type: 'string' },
      { key: 'owner', label: 'Owner', type: 'string' },
      { key: 'dueDate', label: 'Due Date', type: 'date' },
      { key: 'status', label: 'Status', type: 'string' },
    ],
  },
  qmsAudits: {
    key: 'qmsAudits',
    label: 'QMS Audits',
    group: 'Quality & Compliance',
    dateField: 'auditDate',
    requiredPermission: 'quality.qms.view',
    drilldownRoute: 'quality-management',
    fields: [
      { key: 'auditNo', label: 'Audit No', type: 'string' },
      { key: 'auditDate', label: 'Audit Date', type: 'date' },
      { key: 'standard', label: 'Standard', type: 'string' },
      { key: 'auditeeDepartment', label: 'Department', type: 'string' },
      { key: 'leadAuditor', label: 'Lead Auditor', type: 'string' },
      { key: 'findingsCount', label: 'Findings Count', type: 'number' },
      { key: 'status', label: 'Status', type: 'string' },
    ],
  },
  controlledDocuments: {
    key: 'controlledDocuments',
    label: 'Controlled Documents',
    group: 'Quality & Compliance',
    dateField: 'effectiveDate',
    requiredPermission: 'quality.documents.view',
    drilldownRoute: 'document-control',
    fields: [
      { key: 'docNo', label: 'Doc No', type: 'string' },
      { key: 'title', label: 'Title', type: 'string' },
      { key: 'category', label: 'Category', type: 'string' },
      { key: 'department', label: 'Department', type: 'string' },
      { key: 'version', label: 'Version', type: 'string' },
      { key: 'effectiveDate', label: 'Effective Date', type: 'date' },
      { key: 'nextReviewDate', label: 'Next Review Date', type: 'date' },
      { key: 'status', label: 'Status', type: 'string' },
    ],
  },
  hse: {
    key: 'hse',
    label: 'HSE & Safety Observations',
    group: 'Quality & Compliance',
    dateField: 'date',
    requiredPermission: 'safety.hse.view',
    drilldownRoute: 'hse',
    fields: [
      { key: 'id', label: 'Observation ID', type: 'string' },
      { key: 'date', label: 'Date', type: 'date' },
      { key: 'location', label: 'Location', type: 'string' },
      { key: 'type', label: 'Observation Type', type: 'string' },
      { key: 'severity', label: 'Severity', type: 'string' },
      { key: 'reportedBy', label: 'Reported By', type: 'string', sensitive: true },
      { key: 'assignedPIC', label: 'Assigned PIC', type: 'string' },
      { key: 'status', label: 'Status', type: 'string' },
    ],
  },
  meetings: {
    key: 'meetings',
    label: 'Meetings & MoM',
    group: 'Work Management',
    dateField: 'date',
    requiredPermission: 'work.meetings.view',
    drilldownRoute: 'meetings',
    fields: [
      { key: 'id', label: 'Meeting ID', type: 'string' },
      { key: 'date', label: 'Date', type: 'date' },
      { key: 'title', label: 'Title', type: 'string' },
      { key: 'location', label: 'Location', type: 'string' },
      { key: 'organizer', label: 'Organizer', type: 'string' },
    ],
  },
  operationalLogsheets: {
    key: 'operationalLogsheets',
    label: 'Operational Logsheets',
    group: 'Asset & Operations',
    dateField: 'logDate',
    requiredPermission: 'ops.monitoring.view',
    drilldownRoute: 'operational-monitoring',
    fields: [
      { key: 'logNo', label: 'Log No', type: 'string' },
      { key: 'logDate', label: 'Log Date', type: 'date' },
      { key: 'unitName', label: 'Unit', type: 'string' },
      { key: 'shift', label: 'Shift', type: 'string' },
      { key: 'operatorName', label: 'Operator', type: 'string' },
      { key: 'alarmCount', label: 'Alarm Count', type: 'number' },
      { key: 'status', label: 'Status', type: 'string' },
    ],
  },
  samplingSchedules: {
    key: 'samplingSchedules',
    label: 'Sampling Schedules',
    group: 'Asset & Operations',
    dateField: 'scheduledDate',
    requiredPermission: 'ops.sampling_schedule.view',
    drilldownRoute: 'sampling-schedule',
    fields: [
      { key: 'scheduleNo', label: 'Schedule No', type: 'string' },
      { key: 'scheduledDate', label: 'Scheduled Date', type: 'date' },
      { key: 'samplingPointName', label: 'Sampling Point', type: 'string' },
      { key: 'sampleType', label: 'Sample Type', type: 'string' },
      { key: 'frequency', label: 'Frequency', type: 'string' },
      { key: 'assignedSampler', label: 'Sampler', type: 'string' },
      { key: 'status', label: 'Status', type: 'string' },
    ],
  },
};

export function getAuthorizedDataSources(
  userPermissions?: readonly string[]
): AnalyticsSourceSchema[] {
  return Object.values(ANALYTICS_SOURCE_SCHEMAS).filter((s) =>
    hasNavPermission(userPermissions, s.requiredPermission)
  );
}

export function getAuthorizedFieldsForSource(
  source: AnalyticsDataSourceKey,
  userPermissions?: readonly string[]
): AnalyticsFieldDef[] {
  const schema = ANALYTICS_SOURCE_SCHEMAS[source];
  if (!schema) return [];
  const allowSensitive =
    !userPermissions || userPermissions.includes('*') || userPermissions.includes('safety.hse.sensitive');
  return schema.fields.filter((f) => !f.sensitive || allowSensitive);
}
