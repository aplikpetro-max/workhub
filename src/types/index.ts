export type Language = 'id' | 'en';

export type Priority = 'Critical' | 'High' | 'Medium' | 'Low';

export type ActivityStatus = 'Scheduled' | 'In Progress' | 'Completed' | 'Cancelled';

export type FollowUpStatus = 'Open' | 'In Progress' | 'Pending' | 'Completed' | 'Cancelled' | 'Overdue';

export type WorkCategory =
  | 'Production Monitoring'
  | 'Laboratory Activities'
  | 'Sampling Activities'
  | 'Chemical Injection Monitoring'
  | 'Chemical Consumption'
  | 'Equipment Inspection'
  | 'Maintenance'
  | 'Troubleshooting'
  | 'Operational Coordination'
  | 'HSE'
  | 'Administration'
  | 'Other';

export interface ActivityAttachment {
  id: string;
  name: string;
  type: string;
  size: number;
  dataUrl?: string;
}

export interface ActivityRecord {
  id: string; // e.g. "LOG-2026-0042"
  activityDate: string; // YYYY-MM-DD
  activityTime: string; // HH:mm
  category: WorkCategory;
  title: string;
  location: string;
  description: string;
  workResults: string;
  relatedEquipment?: string;
  relatedPersonOrDept: string;
  status: ActivityStatus;
  priority: Priority;
  attachments?: ActivityAttachment[];
  additionalNotes?: string;
  includeInHandover?: boolean;
  handoverNotes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface FollowUpUpdate {
  id: string;
  timestamp: string;
  author: string;
  note: string;
  progressPercent: number;
  newStatus?: FollowUpStatus;
}

export interface FollowUpRecord {
  id: string; // e.g. "ACT-2026-0018"
  relatedActivityId?: string;
  relatedActivityTitle?: string;
  title: string;
  findingDescription: string;
  requiredAction: string;
  pic: string;
  department: string;
  priority: Priority;
  startDate: string;
  dueDate: string;
  progressPercentage: number; // 0 - 100
  status: FollowUpStatus;
  latestUpdate: string;
  completionDate?: string;
  evidenceNotes?: string;
  attachments?: ActivityAttachment[];
  history: FollowUpUpdate[];
  createdAt: string;
  updatedAt: string;
}

export type LabMonitoringCategory = 'Liquid' | 'Chemical' | 'Gas' | 'WellTest';

export type SampleType = 'Gas' | 'Liquid' | 'Chemical' | 'Deposit' | 'Other';

export type LabJobType = 'Daily Routine' | 'Additional Job';

export interface PointParameter {
  id?: string;
  name: string; // e.g. "Water Cut (BS&W)", "Salinity", "pH"
  method?: string; // e.g. "ASTM D4007"
  methodRevision?: string;
  value: number | null; // null when notAnalyzed is true ("Belum tersedia")
  textValue?: string; // Optional qualitative / text result value
  notAnalyzed?: boolean;
  unit: string; // e.g. "%", "ppm", "psig", "°C"
  minSpec?: number;
  maxSpec?: number;
  status: 'In Spec' | 'Warning' | 'Out of Spec' | 'Not Analyzed';
  remarks?: string;

  // Analytical Results Governance (optional, backwards-compatible with existing Testing & Analysis records)
  resultId?: string;
  rawValue?: number | null;
  decimalPrecision?: number;
  lod?: string; // Limit of Detection
  loq?: string; // Limit of Quantification
  calibrationStatusAtTest?: EquipmentCalibrationStatus;
  calculationDetails?: string;
  instrumentId?: string; // FK to EquipmentRecord.id
  instrumentTag?: string;
  instrumentName?: string;
  linkedTestRequestId?: string; // FK to TestRequestRecord.id
  linkedTestRequestNo?: string;
  linkedFollowUpId?: string; // FK to FollowUpRecord.id (OOS escalation)
  specRuleId?: string; // FK to SpecificationRule.id
  specEvaluation?: SpecEvaluationStatus;
  workflowStatus?: AnalyticalWorkflowStatus;
  reviewStatus?: ResultReviewStatus;
  approvalStatus?: ResultApprovalStatus;
  submittedBy?: string;
  submittedByEmail?: string;
  submittedAt?: string;
  reviewedBy?: string;
  reviewedByEmail?: string;
  reviewedAt?: string;
  reviewRemarks?: string;
  approvedBy?: string;
  approvedByEmail?: string;
  approvedAt?: string;
  approvalRemarks?: string;
  resultSignatureRef?: string;
  reviewSignatureRef?: string;
  approvalSignatureRef?: string;
  version?: number;
  revisions?: ResultRevisionEntry[];
  rawAttachments?: ResultRawAttachment[];
}

export type ReportSignatureRole = 'preparedBy' | 'acknowledgedBy' | 'approvedBy';

export type ReportWorkflowStatus =
  | 'Draft'
  | 'Pending Review'
  | 'Pending Approval'
  | 'Approved';

export interface ReportSignatureEntry {
  name: string;
  title?: string;
  email?: string;
  signedAt?: string;
  signatureDataUrl?: string;
}

export interface ReportEmailNotification {
  id: string;
  stage: 'Submit to Reviewer' | 'Submit to Approver' | 'Approved Notification';
  recipientEmail: string;
  recipientName?: string;
  sentAt: string;
  senderEmail?: string;
}

export interface ReportApprovals {
  preparedBy?: ReportSignatureEntry;
  acknowledgedBy?: ReportSignatureEntry;
  approvedBy?: ReportSignatureEntry;
  workflowStatus?: ReportWorkflowStatus;
  reviewerEmail?: string;
  approverEmail?: string;
  creatorEmail?: string;
  submittedToReviewAt?: string;
  submittedToApproveAt?: string;
  approvedAt?: string;
  notificationHistory?: ReportEmailNotification[];
}

export interface SamplingPointGroup {
  id: string; // e.g. "SMP-2026-001"
  jobType?: LabJobType; // defaults to 'Daily Routine' for legacy records
  templateId?: string;
  templateName?: string;
  sampleId?: string; // e.g. "SAMP-2026-001"
  sampleType?: SampleType;
  otherSampleType?: string;
  samplingPoint: string; // e.g. "Wellhead TB-04 Header"
  wellOrUnit: string; // e.g. "Well TB-04" or "CP-Train-1"
  sampleDate: string; // Sampling Date YYYY-MM-DD
  sampleTime: string; // Sampling Time HH:mm
  analysisDate?: string; // Analysis Date YYYY-MM-DD
  analysisTime?: string; // Analysis Time HH:mm
  category: LabMonitoringCategory;
  parameters: PointParameter[];
  overallStatus: 'In Spec' | 'Warning' | 'Out of Spec' | 'Partial';
  testedBy: string; // Analyst / Operator
  shift: 'Day Shift' | 'Night Shift';
  remarks?: string; // Sample Description Notes
  // Additional Job fields
  additionalJobType?: string;
  analysisPurpose?: string;
  requester?: string;
  additionalNotes?: string;
  sourceImageUrl?: string; // photo/scan of test sheet
  imageAttachment?: string; // base64 or url of uploaded logsheet
  approvals?: ReportApprovals;
  linkedSampleReceivingId?: string;
  createdAt: string;
  updatedAt?: string;
}

export interface LabMonitoringRecord {
  id: string; // e.g. "LAB-2026-0105"
  samplingPointId?: string; // Links back to SamplingPointGroup
  sampleId?: string;
  sampleType?: SampleType;
  otherSampleType?: string;
  sampleDate: string; // Sampling Date YYYY-MM-DD
  sampleTime: string; // Sampling Time HH:mm
  analysisDate?: string; // Analysis Date YYYY-MM-DD
  analysisTime?: string; // Analysis Time HH:mm
  samplingPoint: string; // e.g. "Separator V-101 Oil Outlet"
  wellOrUnit: string; // e.g. "Well TB-04" or "CP-Train-1"
  category: LabMonitoringCategory;
  jobType?: LabJobType;
  parameterName: string; // e.g. "Water Cut (BS&W)", "pH", "Salinity", "Demulsifier Dosage"
  method?: string;
  value: number;
  unit: string; // e.g. "%", "ppm", "L/day", "psig"
  minSpec?: number;
  maxSpec?: number;
  status: 'In Spec' | 'Warning' | 'Out of Spec';
  testedBy: string;
  shift: 'Day Shift' | 'Night Shift';
  remarks?: string;
  parameterNotes?: string;
  additionalJobType?: string;
  analysisPurpose?: string;
  requester?: string;
  createdAt: string;
}

export interface LabTemplateParameter {
  id: string;
  name: string;
  method: string;
  unit: string;
  minSpec?: number;
  maxSpec?: number;
  order: number;
}

export interface LabTemplate {
  id: string; // e.g. "TPL-..."
  name: string;
  samplingPoint: string;
  wellOrUnit?: string;
  sampleType?: SampleType;
  otherSampleType?: string;
  category: LabMonitoringCategory;
  jobType: LabJobType;
  isDefaultForSamplingPoint: boolean;
  parameters: LabTemplateParameter[];
  defaultAnalyst?: string;
  defaultRemarks?: string;
  defaultAdditionalJobType?: string;
  defaultAnalysisPurpose?: string;
  defaultRequester?: string;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export type EquipmentOperationalStatus =
  | 'Operational'
  | 'Under Maintenance'
  | 'Out of Service'
  | 'Maintenance Due';

export type EquipmentCalibrationStatus =
  | 'Valid'
  | 'Due Soon'
  | 'Overdue'
  | 'Not Required';

export interface EquipmentRecord {
  id: string; // e.g. "EQP-2026-0012"
  tagNumber: string; // e.g. "P-102A"
  name: string; // e.g. "Main Crude Transfer Pump"
  area: string; // e.g. "Central Gathering Station"
  system: string; // e.g. "Export Pumping System"
  issueDate: string;
  problemDescription: string;
  rootCauseAnalysis?: string;
  actionTaken: string;
  downtimeHours: number;
  sparesUsed?: string;
  status: 'Under Observation' | 'Repaired' | 'Awaiting Spares' | 'Scheduled Overhaul';
  operationalStatus?: EquipmentOperationalStatus;
  lastMaintenanceDate?: string; // YYYY-MM-DD
  nextMaintenanceDate?: string; // YYYY-MM-DD
  calibrationStatus?: EquipmentCalibrationStatus;
  calibrationDate?: string; // YYYY-MM-DD
  pic: string;
  // Shared Laboratory Resources / Calibration Extensions (additive)
  assetClass?: 'Lab Instrument' | 'Process Equipment' | 'Utility Equipment';
  serialNumber?: string;
  manufacturer?: string;
  model?: string;
  fitnessForUse?: 'In Service' | 'Restricted' | 'Out of Service';
  linkedTestMethods?: string[];
  calibrationIntervalDays?: number;
  nextCalibrationDue?: string; // YYYY-MM-DD
  lockoutOnOverdue?: boolean;
  dailyVerifications?: EquipmentVerificationLog[];
  qualifications?: EquipmentQualificationRecord[];
  calibrationHistory?: EquipmentCalibrationEntry[];
  createdAt: string;
  updatedAt: string;
}

export interface PlatformAttachment {
  id: string;
  name: string;
  type: string;
  size: number;
  dataUrl: string;
  uploadedBy: string;
  uploadedAt: string;
}

export interface EquipmentVerificationLog {
  id: string;
  date: string; // YYYY-MM-DD
  checkedBy: string;
  parameterChecked: string;
  referenceValue: string;
  measuredValue: string;
  result: 'PASS' | 'FAIL';
  remarks?: string;
  createdAt: string;
}

export interface EquipmentQualificationRecord {
  id: string;
  type: 'IQ' | 'OQ' | 'PQ';
  performedDate: string; // YYYY-MM-DD
  nextDueDate?: string;
  performedBy: string;
  vendor?: string;
  certificateRef?: string;
  status: 'Passed' | 'Failed' | 'Conditional';
  attachment?: PlatformAttachment;
  remarks?: string;
  createdAt: string;
}

export interface EquipmentCalibrationEntry {
  id: string;
  calibrationType: 'Internal' | 'External';
  calibrationDate: string; // YYYY-MM-DD
  nextDueDate: string; // YYYY-MM-DD
  vendorOrLab: string;
  certificateNo: string;
  asFound?: string;
  asLeft?: string;
  tolerance?: string;
  uncertainty?: string;
  result: 'Pass' | 'Fail' | 'Limited Use';
  performedBy: string;
  attachment?: PlatformAttachment;
  remarks?: string;
  createdAt: string;
}

export interface HSEObservationRecord {
  id: string; // e.g. "HSE-2026-0034"
  date: string;
  time: string;
  location: string;
  type: 'Safe Act' | 'Unsafe Act' | 'Unsafe Condition' | 'Environmental / Spill' | 'Near Miss';
  severity: 'Low' | 'Medium' | 'High';
  description: string;
  immediateAction: string;
  recommendation: string;
  reportedBy: string;
  assignedPIC?: string;
  status: 'Open' | 'Closed' | 'Monitoring';
  createdAt: string;
}

export interface MeetingRecord {
  id: string; // e.g. "MTG-2026-0015"
  title: string;
  date: string;
  time: string;
  location: string; // e.g. "Main Control Room / Zoom"
  organizer: string;
  attendees: string;
  keyDiscussions: string;
  decisionsMade: string;
  actionItemIds?: string[];
  createdAt: string;
}

export type ReportFormat = 'executive' | 'detailed' | 'presentation';

export interface WeeklyReportRecord {
  id: string; // e.g. "REP-2026-W45"
  title: string;
  startDate: string;
  endDate: string;
  format: ReportFormat;
  language: Language;
  author: string;
  status: 'Draft' | 'Finalized';
  executiveSummary: string;
  keyAccomplishments: string[];
  importantFindings: string[];
  outstandingIssues: string[];
  nextWeekPriorities: string[];
  rawMarkdownContent?: string;
  createdAt: string;
  updatedAt: string;
}

export type CertificateCategory =
  | 'Safety & HSE'
  | 'Competency / Technical'
  | 'Laboratory / ISO'
  | 'Marine / Offshore'
  | 'Medical / MCU'
  | 'Other';

export interface UserCertificate {
  id: string;
  name: string;
  category: CertificateCategory;
  certificateNo?: string;
  issuer: string;
  issueDate: string; // YYYY-MM-DD
  expiryDate?: string; // YYYY-MM-DD (omitted when isLifetime is true)
  isLifetime?: boolean;
  reminderDaysBefore?: number;
  notes?: string;
  attachmentName?: string;
  attachmentType?: string;
  attachmentDataUrl?: string;
  createdAt: string;
  updatedAt: string;
}

export interface UserProfile {
  name: string;
  title: string;
  company: string;
  facility: string;
  badgeId: string;
  email: string;
  // Extended identity (optional for full backward compatibility)
  avatarDataUrl?: string;
  phone?: string;
  department?: string;
  employeeType?: string;
  joinDate?: string;
  workLocation?: string;
  rosterPattern?: string;
  supervisorName?: string;
  dateOfBirth?: string;
  nationality?: string;
  nationalIdNo?: string;
  bloodType?: string;
  address?: string;
  emergencyContactName?: string;
  emergencyContactRelation?: string;
  emergencyContactPhone?: string;
  bio?: string;
  // Certificates & Validity
  certificates?: UserCertificate[];
}

export interface DashboardStats {
  totalActivities: number;
  completedTasks: number;
  ongoingTasks: number;
  openFollowUps: number;
  overdueTasks: number;
  criticalIssues: number;
  completionRate: number;
}

export type MaterialStatus = 'RECEIVED' | 'DELIVERED';

export type MaterialCondition = 'OK' | 'Damaged' | 'Leaking' | 'Expired';

export type MaterialCategory =
  | 'Chemical'
  | 'Reagent'
  | 'Glassware'
  | 'Consumable'
  | 'Equipment'
  | 'Sample Container'
  | 'PPE'
  | 'Other';

export type MaterialHazardClass =
  | 'Non-Hazardous'
  | 'Flammable'
  | 'Corrosive'
  | 'Toxic'
  | 'Oxidizer'
  | 'Irritant';

export interface MaterialInventoryRecord {
  id: string;
  docNo: string; // e.g. "1212"
  status: MaterialStatus;
  material: string;
  category: MaterialCategory;
  qty: number;
  unit: string; // e.g. "box", "ea", "Bottle", "L", "kg"
  date: string; // YYYY-MM-DD
  fromLocation: string; // e.g. "ORF", "FPU"
  attention: string; // *ATN e.g. "DENI/ASMI"
  goToLocation: string; // e.g. "FPU", "ORF", "Intertek"
  signBy: string; // e.g. "REVY/APLIK"
  condition: MaterialCondition;
  remarks?: string;
  cabinet?: string; // e.g. "Lemari 24", "Lemari 20", "FPU Lab"
  hazardClass?: MaterialHazardClass;
  batchOrLot?: string;
  expiryDate?: string; // YYYY-MM-DD
  minStock?: number;
  logisticsTransport?: string; // e.g. "Boat Suberco", "JNE"
  mttNumber?: string;
  // Chemical & Reagent Extensions (additive)
  openedDate?: string; // YYYY-MM-DD
  postOpeningShelfLifeDays?: number;
  postOpeningExpiryDate?: string; // YYYY-MM-DD
  ghsPictograms?: string[];
  sdsRef?: string;
  sdsAttachment?: PlatformAttachment;
  minStockLevel?: number;
  reorderRequested?: boolean;
  reorderRequestedAt?: string;
  consumptionLogs?: ReagentConsumptionEntry[];
  createdAt: string;
  updatedAt: string;
}

export interface ReagentConsumptionEntry {
  id: string;
  date: string; // YYYY-MM-DD
  qtyUsed: number;
  unit: string;
  batchOrSampleRef: string;
  usedBy: string;
  remarks?: string;
  createdAt: string;
}

export interface ManifestItemSnapshot {
  materialId: string;
  docNo: string;
  material: string;
  qty: number;
  unit: string;
  condition: MaterialCondition;
  remarks?: string;
}

export interface ManifestRecord {
  id: string;
  manifestNo: string; // e.g. "MTT-2026-0001"
  date: string; // YYYY-MM-DD
  transportMode: string; // e.g. "Boat Suberco", "JNE", "Crew Boat"
  fromLocation: string;
  toLocation: string;
  attention: string;
  preparedBy: string;
  receivedBy?: string;
  notes?: string;
  itemIds: string[];
  itemsSnapshot: ManifestItemSnapshot[];
  status: 'Draft' | 'Issued' | 'Delivered';
  createdAt: string;
  updatedAt: string;
}

export type SampleReceivingStatus =
  | 'Pending Registration'
  | 'Registered'
  | 'Received'
  | 'Accepted'
  | 'Awaiting Testing'
  | 'In Analysis'
  | 'Partially Tested'
  | 'Testing Completed'
  | 'Completed'
  | 'Selected for Reporting'
  | 'Reported'
  | 'Dispatched'
  | 'Delivered'
  | 'Archived'
  | 'Rejected';

export type SampleClassification =
  | 'Routine'
  | 'Non-Routine'
  | 'Additional'
  | 'Customer'
  | 'Internal'
  | 'QC';

export type SampleReceivingCondition =
  | 'OK'
  | 'Intact Seal'
  | 'Leaking'
  | 'Damaged'
  | 'Insufficient Volume';

export type SampleReceivingPriority = 'Routine' | 'Urgent' | 'Critical';

export interface SampleReceivingRecord {
  id: string;
  registerNo: string; // Unique lab register number e.g. "REG-2026-0001"
  sampleId: string; // Client / field sample tag e.g. "SAMP-2026-001"
  receivedDate: string; // YYYY-MM-DD
  receivedTime: string; // HH:mm
  samplingDate?: string; // YYYY-MM-DD
  samplingTime?: string; // HH:mm
  originFacility: string; // e.g. "FPU Jangkrik", "ORF", "Wellhead"
  samplingPoint: string; // e.g. "Separator V-101 Oil Outlet"
  sampleType: SampleType;
  otherSampleType?: string;
  containerType: string; // e.g. "Glass Bottle 1L", "Jerrycan 5L", "Gas Cylinder"
  qty: number;
  unit: string; // e.g. "Bottle", "Can", "Cylinder", "pcs"
  submittedBy: string; // Sender / courier / boat crew
  transportRef?: string; // e.g. "Boat Suberco / MTT-2026-0001"
  receivedBy: string; // Lab receiver / registrar
  condition: SampleReceivingCondition;
  storageLocation?: string; // e.g. "Cooler Box Biru", "Chiller Lab", "Lemari 24"
  requestedParameters: string[];
  priority: SampleReceivingPriority;
  status: SampleReceivingStatus;
  classification?: SampleClassification;
  sampleCategory?: string;
  remarks?: string;
  linkedSamplingPointId?: string;
  createdAt: string;
  updatedAt: string;
}

export type TestRequestStatus =
  | 'Draft'
  | 'Submitted'
  | 'Accepted'
  | 'Assigned'
  | 'In Progress'
  | 'Completed'
  | 'Rejected'
  | 'Cancelled'
  | 'On Hold';

export type TestRequestPriority = 'Routine' | 'Urgent' | 'Critical';

export type TestRequestCategory =
  | 'Chemical'
  | 'Physical'
  | 'Gas'
  | 'Water'
  | 'Oil & Condensate'
  | 'Environmental'
  | 'Microbiology'
  | 'Other';

export interface TestCatalogItem {
  id: string; // e.g. "TCAT-0001"
  organizationId: string;
  siteId?: string;
  code: string; // e.g. "BSW", "PH", "TDS"
  name: string; // e.g. "Water Cut (BS&W)"
  category: TestRequestCategory;
  method?: string; // e.g. "ASTM D4007"
  unit: string; // e.g. "%", "ppm", "-"
  minSpec?: number;
  maxSpec?: number;
  turnaroundHours?: number;
  active: boolean;
  source?: 'Manual' | 'Lab Template' | 'Sampling Point';
  createdAt: string;
  updatedAt: string;
}

export interface TestRequestParameter {
  catalogItemId?: string; // FK to TestCatalogItem.id when chosen from Test Catalog
  code?: string;
  name: string;
  method?: string;
  unit: string;
  minSpec?: number;
  maxSpec?: number;
  category?: TestRequestCategory;
  remarks?: string;
}

export interface TestRequestAttachment {
  id: string;
  name: string;
  type: string;
  size: number;
  dataUrl: string;
  uploadedBy: string;
  uploadedAt: string;
}

export interface TestRequestHistoryEntry {
  id: string;
  previousStatus: TestRequestStatus | null;
  newStatus: TestRequestStatus;
  user: string;
  userEmail?: string;
  timestamp: string;
  remarks: string;
}

export interface TestRequestRecord {
  id: string; // Unique internal key e.g. "TRQ-2026-0001"
  requestNo: string; // Sequential display number e.g. "TR-2026-0001"
  organizationId: string;
  siteId: string;

  // Foreign key reference to existing Sample Management record (no duplication)
  sampleReceivingId: string;
  sampleId: string;
  sampleRegisterNo: string;
  samplingPoint: string;
  originFacility: string;
  sampleType: SampleType;

  // Requester identification
  requesterName: string;
  requesterDepartment?: string;
  requesterEmail?: string;

  // Request details
  category: TestRequestCategory;
  priority: TestRequestPriority;
  dueDate: string; // YYYY-MM-DD
  assignedLab: string; // e.g. "Internal Lab - Offshore", "External - Intertek"
  assignedAnalyst?: string;
  parameters: TestRequestParameter[];
  remarks?: string;
  attachments: TestRequestAttachment[];

  // Workflow & immutable history
  status: TestRequestStatus;
  history: TestRequestHistoryEntry[];

  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export type AnalyticalWorkflowStatus =
  | 'Draft'
  | 'Submitted'
  | 'Under Review'
  | 'Revision Required'
  | 'Technically Approved'
  | 'Awaiting Final Approval'
  | 'Approved'
  | 'Rejected';

export type SpecEvaluationStatus = 'PASS' | 'FAIL' | 'WARNING' | 'NOT EVALUATED';

export type ResultReviewStatus =
  | 'Draft'
  | 'Pending Review'
  | 'Returned for Revision'
  | 'Reviewed';

export type ResultApprovalStatus =
  | 'Not Submitted'
  | 'Pending Approval'
  | 'Approved'
  | 'Rejected';

export interface ResultRawAttachment {
  id: string;
  name: string;
  type: string;
  size: number;
  dataUrl: string;
  uploadedBy: string;
  uploadedAt: string;
  category?: 'Excel' | 'CSV' | 'PDF' | 'Instrument Output' | 'Supporting Document';
}

export interface ResultRevisionEntry {
  id: string;
  version: number;
  previousValue: number | string | null;
  newValue: number | string | null;
  unit: string;
  reason: string;
  modifiedBy: string;
  modifiedByEmail?: string;
  modifiedAt: string;
  previousSpecText?: string;
  newSpecText?: string;
  previousEvaluation?: SpecEvaluationStatus;
  newEvaluation?: SpecEvaluationStatus;
  evidenceAttachmentName?: string;
  previousReviewStatus?: ResultReviewStatus;
  previousReviewedBy?: string;
  previousReviewedAt?: string;
  previousApprovalStatus?: ResultApprovalStatus;
  previousApprovedBy?: string;
  previousApprovedAt?: string;
  linkedCoaNumbers?: string[];
}

export interface SpecificationRule {
  id: string;
  organizationId: string;
  siteId?: string;
  customer?: string; // Optional customer-specific scoping
  productName?: string; // Optional product/stream scoping
  parameterName: string;
  sampleType?: SampleType | 'ALL';
  category?: LabMonitoringCategory | 'ALL';
  method?: string;
  unit: string;
  ruleType: 'range' | 'exact' | 'text';
  minLimit?: number;
  minInclusive: boolean;
  maxLimit?: number;
  maxInclusive: boolean;
  exactValue?: number;
  textSpec?: string; // e.g. "Clear & Bright", "Pass", "Negative"
  warningMarginPercent?: number; // Optional percentage band inside min/max to trigger WARNING
  effectiveDate: string; // YYYY-MM-DD
  revision: string; // e.g. "Rev 1.0"
  active: boolean;
  notes?: string;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

// ============================================================
// AUDIT TRAIL (LOCAL APPEND-ONLY STORE FOR LIMS GOVERNANCE)
// ============================================================
export type LimsAuditEntityType =
  | 'analytical_result'
  | 'spec_rule'
  | 'coa_document'
  | 'coa_settings'
  | 'coa_distribution'
  | 'qc_sample'
  | 'qc_batch'
  | 'qc_criteria'
  | 'qc_control_chart'
  | 'qc_pt'
  | 'qc_settings'
  | 'equipment_instrument'
  | 'calibration'
  | 'chemical_reagent'
  | 'qms_audit'
  | 'qms_risk'
  | 'qms_review'
  | 'controlled_document'
  | 'deviation_capa'
  | 'operational_logsheet'
  | 'sampling_schedule'
  | 'org_site'
  | 'directory_user'
  | 'custom_role'
  | 'form_template'
  | 'workflow_template'
  | 'dashboard_layout'
  | 'analytics_kpi'
  | 'analytics_report_template'
  | 'analytics_filter_preset'
  | 'analytics_schedule'
  | 'analytics_export';

export interface LimsAuditLogEntry {
  id: string;
  organizationId: string;
  siteId?: string;
  entityType: LimsAuditEntityType;
  entityId: string;
  entityLabel: string;
  action: string;
  actor: string;
  actorEmail?: string;
  actorRole?: string;
  previousState?: string;
  newState?: string;
  details: string;
  signatureRef?: string;
  timestamp: string;
}

// ============================================================
// CERTIFICATE OF ANALYSIS (COA) MODULE
// ============================================================
export type CoaStatus =
  | 'Draft'
  | 'Awaiting Review'
  | 'Under Review'
  | 'Revision Required'
  | 'Awaiting Final Approval'
  | 'Awaiting Approval'
  | 'Approved'
  | 'Ready to Issue'
  | 'Issued'
  | 'Amended'
  | 'Reissued'
  | 'Rejected'
  | 'Cancelled';

export type CoaResetRule = 'yearly' | 'monthly' | 'never';

export interface CoaNumberingConfig {
  prefix: string; // e.g. "COA"
  siteCode: string; // e.g. "JKT"
  includeYear: boolean;
  includeMonth: boolean;
  padding: number; // e.g. 4 -> 0001
  separator: string; // e.g. "-"
  suffix?: string;
  resetRule: CoaResetRule;
}

export interface CoaDisplayOptions {
  showMethodRevision: boolean;
  showLodLoq: boolean;
  showRemarks: boolean;
  showSignatureRef: boolean;
  showInstrumentTag: boolean;
  showQrVerification: boolean;
}

export interface CoaTemplateSettings {
  organizationId: string;
  organizationName: string;
  laboratoryName: string;
  companyLogoDataUrl?: string;
  address: string;
  contactEmail: string;
  contactPhone: string;
  website?: string;
  reportHeader: string;
  reportFooter: string;
  disclaimerText: string;
  numbering: CoaNumberingConfig;
  displayOptions: CoaDisplayOptions;
  updatedBy: string;
  updatedAt: string;
}

export interface CoaResultSnapshot {
  resultId: string;
  resultVersion: number;
  parameterName: string;
  method: string;
  methodRevision: string;
  displayValue: string;
  unit: string;
  lod?: string;
  loq?: string;
  specText: string;
  evaluation: SpecEvaluationStatus;
  remarks?: string;
  instrumentTag?: string;
  calibrationStatusAtTest?: string;
  analyst: string;
  analystEmail?: string;
  testDate: string;
  reviewedBy?: string;
  reviewedAt?: string;
  reviewSignatureRef?: string;
  approvedBy: string;
  approvedAt: string;
  approvalSignatureRef?: string;
}

export interface CoaAuthorizationSnapshot {
  preparedBy?: string;
  preparedAt?: string;
  reviewedBy?: string;
  reviewedAt?: string;
  reviewSignatureRef?: string;
  approvedBy?: string;
  approvedAt?: string;
  approvalSignatureRef?: string;
  authorizedBy?: string;
  authorizedAt?: string;
  coaSignatureRef?: string;
}

export interface CoaRevisionEntry {
  id: string;
  version: number;
  action: 'Original' | 'Amended' | 'Reissued' | 'Cancelled';
  previousCertificateNo: string;
  newCertificateNo: string;
  reason: string;
  changedInfo: string;
  revisedBy: string;
  revisedByEmail?: string;
  revisedAt: string;
  approvalRef?: string;
}

export interface CoaSampleSnapshot {
  sampleId: string;
  sampleRegisterNo?: string;
  samplingPointId: string;
  sampleType: string;
  customer: string;
  samplingPoint: string;
  site: string;
  samplingDate: string;
  receivedDate: string;
  sampleCondition: string;
  testRequestNo?: string;
}

export interface CoaCompanySnapshot {
  organizationName: string;
  laboratoryName: string;
  companyLogoDataUrl?: string;
  address: string;
  contactEmail: string;
  contactPhone: string;
  website?: string;
  reportHeader: string;
  reportFooter: string;
  disclaimerText: string;
}

export interface CoaDocument {
  id: string;
  organizationId: string;
  siteId: string;
  certificateNo: string;
  version: number;
  status: CoaStatus;
  parentCoaId?: string;
  previousCertificateNo?: string;
  rootCoaId?: string;

  // Public QR verification (non-guessable token)
  verificationToken: string;
  verificationUrl: string;

  // Immutable snapshots captured at generation/issue time
  companySnapshot: CoaCompanySnapshot;
  sampleSnapshot: CoaSampleSnapshot;
  /** Optional multi-sample report snapshots (primary sample stays in sampleSnapshot for backward compatibility) */
  additionalSampleSnapshots?: CoaSampleSnapshot[];
  resultsSnapshot: CoaResultSnapshot[];
  authorizationSnapshot: CoaAuthorizationSnapshot;
  displayOptionsSnapshot: CoaDisplayOptions;

  // Lifecycle metadata
  issueDate?: string;
  issuedBy?: string;
  issuedByEmail?: string;
  cancelledAt?: string;
  cancelledBy?: string;
  cancelReason?: string;
  revisionReason?: string;
  changedInfo?: string;
  revisions: CoaRevisionEntry[];
  pdfChecksum?: string;
  internalNotes?: string;
  hasOosResults?: boolean;
  needsReviewFlag?: boolean;
  needsReviewReason?: string;

  createdBy: string;
  createdByEmail?: string;
  createdAt: string;
  updatedAt: string;
}

export interface CoaNumberSequence {
  id: string; // `${organizationId}::${siteCode}::${periodKey}`
  organizationId: string;
  siteCode: string;
  periodKey: string; // e.g. "2026", "2026-12", "ALL"
  lastNumber: number;
  updatedAt: string;
}

export type CoaDistributionChannel = 'PDF Download' | 'Print' | 'Email';
export type CoaDistributionStatus = 'Completed' | 'Delivered' | 'Failed';

export interface CoaDistributionLog {
  id: string;
  organizationId: string;
  coaId: string;
  certificateNo: string;
  certificateVersion: number;
  channel: CoaDistributionChannel;
  recipient?: string;
  cc?: string;
  subject?: string;
  status: CoaDistributionStatus;
  messageId?: string;
  errorMessage?: string;
  sentBy: string;
  sentAt: string;
}

/** Strictly sanitized public QR verification payload — never includes private notes, emails, or attachments */
export interface PublicCoaVerificationPayload {
  certificateNo: string;
  organizationName: string;
  laboratoryName: string;
  sampleReference: string;
  sampleType: string;
  issueDate: string;
  status: CoaStatus;
  version: number;
  isValid: boolean;
  validityNote: string;
  previousCertificateNo?: string;
  supersededByCertificateNo?: string;
  verifiedAt: string;
  source: 'server' | 'local-db';
}

// ============================================================
// QUALITY CONTROL (QC) MANAGEMENT MODULE
// ============================================================
export type QcTypeCode =
  | 'Blank'
  | 'Duplicate'
  | 'CRM'
  | 'LCS'
  | 'Spike Recovery'
  | 'Matrix Spike'
  | 'Control Sample'
  | string;

export interface QcTypeConfig {
  code: QcTypeCode;
  label: string;
  formulaMode: 'blank' | 'duplicate' | 'crm' | 'spike' | 'recovery' | 'range';
  requiresParentSample: boolean;
  requiresReferenceValue: boolean;
  description?: string;
  active: boolean;
  isBuiltIn?: boolean;
}

export type QcEvaluationStatus =
  | 'PASS'
  | 'WARNING'
  | 'FAIL'
  | 'NOT EVALUATED'
  | 'PENDING REVIEW';

export type QcWorkflowStatus =
  | 'Draft'
  | 'Submitted'
  | 'Under Review'
  | 'Revision Required'
  | 'Reviewed'
  | 'Approved'
  | 'Rejected';

export type QcBatchStatus =
  | 'Draft'
  | 'In Progress'
  | 'Awaiting QC Evaluation'
  | 'QC Passed'
  | 'QC Failed'
  | 'On Hold'
  | 'Released'
  | 'Closed';

export type QcHoldScope =
  | 'batch'
  | 'method'
  | 'instrument'
  | 'method_and_instrument';

export interface QcControlChartRulesConfig {
  enable2SdWarning: boolean;
  enable3SdAction: boolean;
  enableShiftRule: boolean;
  shiftConsecutiveCount: number; // e.g. 7 or 8 points on one side of mean
  enableTrendRule: boolean;
  trendConsecutiveCount: number; // e.g. 6 points steadily increasing/decreasing
  minBaselinePoints: number; // minimum historical points before limits are active
  warningSdMultiplier: number; // default 2
  actionSdMultiplier: number; // default 3
}

export interface QcOrgSettings {
  organizationId: string;
  qcTypes: QcTypeConfig[];
  defaultQcFrequencyPercent: number; // e.g. 10 -> 1 QC per 10 routine samples
  defaultHoldScope: QcHoldScope;
  blockCoaOnActiveQcHold: boolean;
  allowManagerCoaHoldOverride: boolean;
  requireDeviationOnFailure: boolean;
  requireSelfApprovalBlock: boolean;
  autoHoldBatchOnQcFail: boolean;
  notifyOnFailure: boolean;
  defaultChartRules: QcControlChartRulesConfig;
  defaultReportFooter: string;
  updatedBy: string;
  updatedAt: string;
}

export interface QcCriteriaRevision {
  version: number;
  summary: string;
  changedBy: string;
  changedAt: string;
  reason: string;
}

export interface QcAcceptanceCriteria {
  id: string;
  organizationId: string;
  siteId?: string;
  qcType: QcTypeCode;
  parameterName: string;
  sampleType?: SampleType | 'ALL';
  method?: string;
  methodRevision?: string;
  instrumentId?: string;
  instrumentTag?: string;
  unit: string;
  effectiveDate: string; // YYYY-MM-DD
  version: number;
  active: boolean;

  // Blank limits
  maxBlankLimit?: number;
  maxContaminationLimit?: number;

  // Duplicate precision limits
  maxRpdPercent?: number;
  maxAbsDiff?: number;
  nearZeroThreshold?: number; // denominator below this uses maxAbsDiff instead of RPD

  // Recovery limits (CRM / LCS / Spike / Matrix Spike / Control Sample)
  recoveryMinPercent?: number;
  recoveryMaxPercent?: number;
  warningRecoveryMinPercent?: number;
  warningRecoveryMaxPercent?: number;
  useCertifiedUncertainty?: boolean;
  crmCertificateRef?: string;
  crmExpiryDate?: string;

  // Generic / range control limits
  minValue?: number;
  maxValue?: number;

  notes?: string;
  revisions: QcCriteriaRevision[];
  createdBy: string;
  createdAt: string;
  updatedBy: string;
  updatedAt: string;
}

export interface QcAttachment {
  id: string;
  name: string;
  type: string;
  size: number;
  dataUrl: string;
  uploadedBy: string;
  uploadedAt: string;
}

export interface QcEvaluationRecord {
  id: string;
  criteriaId?: string;
  criteriaVersion?: number;
  ruleVersion: string;
  inputValues: Record<string, string | number | null | undefined>;
  calculatedValues: Record<string, number | string | null | undefined>;
  status: QcEvaluationStatus;
  reason: string;
  evaluatedBy: string;
  evaluatedAt: string;
  isManualException?: boolean;
}

export interface QcApprovalEntry {
  id: string;
  role: 'Analyst' | 'Reviewer' | 'Laboratory Manager';
  decision: 'Submitted' | 'Reviewed' | 'Revision Required' | 'Approved' | 'Rejected' | 'Released' | 'Exception Approved';
  actor: string;
  actorEmail?: string;
  comments: string;
  version: number;
  signatureRef: string;
  timestamp: string;
}

export interface QcSampleRecord {
  id: string;
  qcId: string; // Sequential display ID e.g. "QC-2026-0001"
  organizationId: string;
  siteId: string;
  qcType: QcTypeCode;
  isStandalone: boolean;

  // Optional links to existing entities (no duplicates)
  batchId?: string;
  batchNo?: string;
  parentSampleReceivingId?: string;
  parentSampleId?: string;
  parentSamplingPointId?: string;
  sampleType?: string;
  testRequestId?: string;
  testRequestNo?: string;
  reagentMaterialId?: string;
  reagentName?: string;
  reagentLot?: string;

  // Analytical metadata
  parameterName: string;
  method: string;
  methodRevision?: string;
  analyst: string;
  analystEmail?: string;
  instrumentId?: string;
  instrumentTag?: string;
  instrumentName?: string;
  calibrationStatusAtTest?: EquipmentCalibrationStatus;
  analysisDate: string; // YYYY-MM-DD
  analysisTime?: string; // HH:mm

  // Measurement inputs
  referenceValue?: number | null;
  referenceUnit?: string;
  measuredValue?: number | null;
  unit: string;
  // Duplicate-specific
  duplicateValue1?: number | null;
  duplicateValue2?: number | null;
  // CRM-specific
  certifiedUncertainty?: number | null;
  certificateRef?: string;
  crmExpiryDate?: string;
  // Spike-specific
  originalSampleValue?: number | null;
  spikedSampleValue?: number | null;
  addedConcentration?: number | null;
  addedConcentrationUnit?: string;
  dilutionFactor?: number;

  // Calculated & evaluation outputs
  absoluteDiff?: number | null;
  rpdPercent?: number | null;
  recoveryPercent?: number | null;
  criteriaId?: string;
  criteriaSummary?: string;
  evaluation: QcEvaluationStatus;
  evaluationReason?: string;
  evaluationHistory: QcEvaluationRecord[];

  // Workflow & failure tracking
  workflowStatus: QcWorkflowStatus;
  version: number;
  approvalHistory: QcApprovalEntry[];
  remarks?: string;
  attachments: QcAttachment[];

  // Failure / CAPA integration
  isFlaggedFailure?: boolean;
  linkedFollowUpId?: string;
  rootCause?: string;
  correctiveAction?: string;
  preventiveAction?: string;
  retestRequested?: boolean;
  retestQcSampleId?: string;
  exceptionApprovedBy?: string;
  exceptionApprovedAt?: string;
  exceptionReason?: string;

  createdBy: string;
  createdAt: string;
  updatedBy: string;
  updatedAt: string;
}

export interface QcBatchRecord {
  id: string;
  batchNo: string; // Unique e.g. "QCB-2026-0001"
  organizationId: string;
  siteId: string;
  method: string;
  methodRevision?: string;
  parameterName: string;
  instrumentId?: string;
  instrumentTag?: string;
  instrumentName?: string;
  analyst: string;
  startDate: string; // YYYY-MM-DD
  endDate?: string; // YYYY-MM-DD

  // Associations (FK references only — never duplicate results)
  associatedSamplingPointIds: string[];
  associatedSampleIds: string[];
  associatedQcSampleIds: string[];
  requiredQcFrequencyPercent?: number;

  // Status & hold governance
  status: QcBatchStatus;
  reviewStatus: 'Pending' | 'Reviewed' | 'Revision Required';
  releaseStatus: 'Not Released' | 'On Hold' | 'Released' | 'Released with Exception';
  holdScope: QcHoldScope;
  holdReason?: string;
  heldAt?: string;
  affectedSampleIds?: string[]; // Impact assessment scope (only affected samples, never all lab samples)

  // Investigation & CAPA
  linkedFollowUpIds: string[];
  rootCause?: string;
  correctiveAction?: string;
  preventiveAction?: string;
  investigationFindings?: string;
  releaseRemarks?: string;
  releasedBy?: string;
  releasedAt?: string;
  releaseSignatureRef?: string;
  approvalHistory: QcApprovalEntry[];

  notes?: string;
  createdBy: string;
  createdAt: string;
  updatedBy: string;
  updatedAt: string;
}

export type QcControlChartType = 'Levey-Jennings' | 'Shewhart';

export interface QcControlChartConfig {
  id: string;
  organizationId: string;
  siteId?: string;
  title: string;
  chartType: QcControlChartType;
  parameterName: string;
  qcType: QcTypeCode;
  method?: string;
  instrumentId?: string;
  instrumentTag?: string;
  unit: string;
  metricMode: 'measured' | 'recovery' | 'rpd';

  // Approved baseline provenance (never synthetic)
  baselineStartDate: string;
  baselineEndDate: string;
  baselineQcSampleIds: string[];
  baselineCount: number;
  mean?: number;
  sd?: number;
  warningUpper?: number;
  warningLower?: number;
  actionUpper?: number;
  actionLower?: number;
  revision: string;
  approvalStatus: 'Draft' | 'Approved' | 'Superseded';
  approvedBy?: string;
  approvedAt?: string;
  rules: QcControlChartRulesConfig;
  notes?: string;

  createdBy: string;
  createdAt: string;
  updatedBy: string;
  updatedAt: string;
}

export interface QcChartPointEvaluation {
  qcSampleId: string;
  qcId: string;
  analysisDate: string;
  value: number;
  zScore: number | null;
  flags: string[];
  severity: 'ok' | 'warning' | 'action' | 'trend' | 'shift';
}

export interface QcProficiencyHistoryEntry {
  id: string;
  action: string;
  previousStatus?: string;
  newStatus: string;
  note: string;
  actor: string;
  timestamp: string;
}

export interface QcProficiencyTestRecord {
  id: string;
  organizationId: string;
  siteId: string;
  programName: string;
  provider: string;
  ptSampleId: string;
  parameterName: string;
  method: string;
  assignedAnalyst: string;
  submissionDate: string; // YYYY-MM-DD
  dueDate?: string;
  unit: string;

  labResult?: number | null;
  assignedValue?: number | null;
  proficiencySd?: number | null; // Provider's sigma_p (never invented)
  zScore?: number | null;
  satisfactoryLimit: number; // configurable, e.g. |z| <= 2
  questionableLimit: number; // configurable, e.g. 2 < |z| <= 3
  evaluation: 'Pending' | 'Satisfactory' | 'Questionable' | 'Unsatisfactory' | 'Not Evaluated';
  providerEvaluationText?: string;
  providerReportRef?: string;
  providerReportAttachment?: QcAttachment;
  correctiveAction?: string;
  linkedFollowUpId?: string;
  history: QcProficiencyHistoryEntry[];

  createdBy: string;
  createdAt: string;
  updatedBy: string;
  updatedAt: string;
}

export type QcReportType =
  | 'daily_qc'
  | 'weekly_summary'
  | 'monthly_performance'
  | 'qc_failure'
  | 'control_chart'
  | 'duplicate_precision'
  | 'crm_recovery'
  | 'spike_recovery'
  | 'proficiency_testing'
  | 'batch_release';

// ============================================================
// QUALITY & COMPLIANCE (QMS, DOCUMENT CONTROL, DEVIATION/CAPA)
// ============================================================
export interface QmsAuditFinding {
  id: string;
  clause?: string;
  severity: 'Major NC' | 'Minor NC' | 'Observation' | 'OFI';
  description: string;
  owner: string;
  dueDate: string;
  status: 'Open' | 'In Progress' | 'Closed';
  linkedFollowUpId?: string;
}

export interface QmsAuditRecord {
  id: string;
  auditNo: string;
  organizationId: string;
  siteId: string;
  title: string;
  standard: 'ISO/IEC 17025' | 'ISO 9001' | 'ISO 14001' | 'ISO 45001' | 'Internal Procedure';
  scope: string;
  auditDate: string; // YYYY-MM-DD
  leadAuditor: string;
  auditeeDepartment: string;
  status: 'Planned' | 'In Progress' | 'Completed' | 'Closed';
  summary?: string;
  findings: QmsAuditFinding[];
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface QmsRiskRecord {
  id: string;
  riskNo: string;
  organizationId: string;
  siteId: string;
  category: 'Quality Risk' | 'Compliance Risk' | 'Operational Risk' | 'Opportunity';
  title: string;
  description: string;
  likelihood: 1 | 2 | 3 | 4 | 5;
  impact: 1 | 2 | 3 | 4 | 5;
  riskScore: number; // likelihood * impact
  mitigationPlan: string;
  owner: string;
  reviewDate: string;
  status: 'Open' | 'Mitigating' | 'Controlled' | 'Closed';
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface QmsObjectiveKpi {
  id: string;
  objective: string;
  target: string;
  actual: string;
  status: 'On Track' | 'At Risk' | 'Off Track' | 'Achieved';
}

export interface QmsManagementReviewRecord {
  id: string;
  reviewNo: string;
  organizationId: string;
  siteId: string;
  title: string;
  reviewDate: string;
  chairperson: string;
  attendees: string;
  linkedMeetingId?: string;
  minutes: string;
  decisions: string;
  objectives: QmsObjectiveKpi[];
  status: 'Scheduled' | 'Completed' | 'Approved';
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export type ControlledDocCategory = 'SOP' | 'Work Instruction' | 'Test Method' | 'Form' | 'SDS' | 'Policy' | 'Certificate';
export type ControlledDocStatus = 'Draft' | 'Review' | 'Approved' | 'Obsolete';

export interface ControlledDocAcknowledgement {
  id: string;
  userName: string;
  userEmail?: string;
  acknowledgedAt: string;
  version: string;
}

export interface ControlledDocRevision {
  id: string;
  version: string;
  changeSummary: string;
  changedBy: string;
  changedAt: string;
  status: ControlledDocStatus;
}

export interface ControlledDocumentRecord {
  id: string;
  docNo: string;
  organizationId: string;
  siteId: string;
  title: string;
  category: ControlledDocCategory;
  department: string;
  version: string;
  status: ControlledDocStatus;
  effectiveDate: string;
  nextReviewDate: string;
  owner: string;
  reviewer?: string;
  approver?: string;
  approvedAt?: string;
  summary: string;
  tags: string[];
  attachment?: PlatformAttachment;
  acknowledgements: ControlledDocAcknowledgement[];
  revisions: ControlledDocRevision[];
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export type DeviationSource = 'Quality' | 'OOS Result' | 'QC Failure' | 'HSE Incident' | 'Equipment' | 'Customer Complaint' | 'Internal Audit';
export type DeviationStatus = 'Open' | 'RCA In Progress' | 'CAPA Assigned' | 'Effectiveness Check' | 'Closed';

export interface DeviationCapaRecord {
  id: string;
  caseNo: string;
  organizationId: string;
  siteId: string;
  title: string;
  source: DeviationSource;
  severity: 'Low' | 'Medium' | 'High' | 'Critical';
  eventDate: string; // YYYY-MM-DD
  description: string;
  immediateContainment: string;
  impactAssessment: string;
  rcaMethod: '5-Why' | 'Fishbone';
  fiveWhys?: string[];
  fishboneFactors?: {
    man: string;
    machine: string;
    method: string;
    material: string;
    measurement: string;
    environment: string;
  };
  rootCauseSummary: string;
  correctiveAction: string;
  preventiveAction: string;
  owner: string;
  dueDate: string;
  linkedFollowUpId?: string;
  linkedEntityRef?: string;
  effectivenessVerifiedBy?: string;
  effectivenessVerifiedAt?: string;
  effectivenessNotes?: string;
  effectivenessResult?: 'Effective' | 'Not Effective';
  status: DeviationStatus;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

// ============================================================
// ASSET & OPERATIONS (OPERATIONAL MONITORING, SAMPLING SCHEDULE)
// ============================================================
export interface OperationalReading {
  id: string;
  parameter: string;
  unit: string;
  value: number | null;
  minLimit?: number;
  maxLimit?: number;
  alarmStatus: 'Normal' | 'Low Alarm' | 'High Alarm' | 'Not Recorded';
  remarks?: string;
}

export interface OperationalLogsheetRecord {
  id: string;
  logNo: string;
  organizationId: string;
  siteId: string;
  unitName: string;
  logDate: string; // YYYY-MM-DD
  shift: 'Morning' | 'Afternoon' | 'Night' | 'Day';
  operatorName: string;
  readings: OperationalReading[];
  handoverNotes: string;
  incomingOperator?: string;
  status: 'Draft' | 'Submitted' | 'Handed Over';
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export type SamplingFrequency = 'Daily' | 'Weekly' | 'Monthly' | 'Ad-hoc';
export type SamplingScheduleStatus = 'Scheduled' | 'Collected' | 'Missed' | 'Delayed';

export interface SamplingScheduleRecord {
  id: string;
  scheduleNo: string;
  organizationId: string;
  siteId: string;
  samplingPointName: string;
  linkedSamplingPointId?: string;
  sampleType: string;
  frequency: SamplingFrequency;
  scheduledDate: string; // YYYY-MM-DD
  scheduledTime: string; // HH:mm
  nextDueDate: string; // YYYY-MM-DD
  assignedSampler: string;
  requiredContainers: string;
  parametersSummary: string;
  status: SamplingScheduleStatus;
  collectedAt?: string;
  createdSampleReceivingId?: string;
  remarks?: string;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

// ============================================================
// SYSTEM ADMINISTRATION (ORG/SITES, USERS/ROLES, BUILDERS)
// ============================================================
export interface OrgSiteRecord {
  id: string;
  organizationId: string;
  code: string;
  name: string;
  type: 'Organization' | 'Site' | 'Facility' | 'Department';
  parentId?: string;
  timezone: string;
  defaultLanguage: Language;
  numberingPrefix: string;
  brandingTagline?: string;
  address?: string;
  contactEmail?: string;
  active: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface DirectoryUserRecord {
  id: string;
  organizationId: string;
  fullName: string;
  email: string;
  title: string;
  roleId: string;
  siteIds: string[];
  status: 'Active' | 'Invited' | 'Suspended';
  lastAccessNote?: string;
  createdAt: string;
  updatedAt: string;
}

export interface CustomRoleRecord {
  id: string;
  organizationId: string;
  name: string;
  description: string;
  permissions: string[];
  isSystem?: boolean;
  createdAt: string;
  updatedAt: string;
}

export type DynamicFieldType = 'text' | 'number' | 'select' | 'date' | 'file' | 'signature';

export interface DynamicFormField {
  id: string;
  key: string;
  label: string;
  type: DynamicFieldType;
  required: boolean;
  placeholder?: string;
  options?: string[]; // for select
  conditionalFieldKey?: string;
  conditionalValue?: string;
}

export interface FormTemplateRecord {
  id: string;
  organizationId: string;
  moduleKey: string;
  name: string;
  version: number;
  status: 'Draft' | 'Published' | 'Archived';
  description?: string;
  fields: DynamicFormField[];
  updatedBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface WorkflowStageDef {
  id: string;
  name: string;
  role: string;
  slaHours: number;
  requireSignature: boolean;
  notifyOnEnter: boolean;
}

export interface WorkflowTemplateRecord {
  id: string;
  organizationId: string;
  moduleKey: string;
  name: string;
  description?: string;
  active: boolean;
  stages: WorkflowStageDef[];
  updatedBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface DashboardWidgetDef {
  id: string;
  key: string;
  title: string;
  sourceModule: string;
  size: 'sm' | 'md' | 'lg';
  visible: boolean;
  order: number;
}

export interface DashboardLayoutRecord {
  id: string;
  organizationId: string;
  roleProfile: 'Executive' | 'Lab Manager' | 'Maintenance' | 'HSE';
  widgets: DashboardWidgetDef[];
  updatedBy: string;
  updatedAt: string;
}

// ============================================================
// ADVANCED ANALYTICS & REPORTING ENGINE (v10)
// ============================================================
export type AnalyticsDatePreset =
  | 'today'
  | 'yesterday'
  | 'this_week'
  | 'last_week'
  | 'this_month'
  | 'last_month'
  | 'this_quarter'
  | 'this_year'
  | 'custom';

export type AnalyticsTatDefinition =
  | 'collection_to_receipt'
  | 'receipt_to_analysis'
  | 'analysis_to_approval'
  | 'receipt_to_approval'
  | 'end_to_end';

export interface AnalyticsFilterState {
  organizationId: string;
  siteId: string; // 'ALL' or site code/name
  department: string; // 'ALL' or dept name
  businessUnit: string; // 'ALL' or wellOrUnit/area
  datePreset: AnalyticsDatePreset;
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
  timezone: string;
  activityCategory: string; // 'ALL' or WorkCategory
  sampleType: string; // 'ALL' or SampleType
  testParameter: string; // 'ALL' or param name
  equipmentId: string; // 'ALL' or EquipmentRecord.id
  status: string; // 'ALL' or status
  priority: string; // 'ALL' or priority
}

export interface AnalyticsFilterPresetRecord {
  id: string;
  organizationId: string;
  name: string;
  description?: string;
  filters: AnalyticsFilterState;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export type AnalyticsDataSourceKey =
  | 'activities'
  | 'followUps'
  | 'sampleReceivings'
  | 'testRequests'
  | 'samplingPoints'
  | 'analyticalResults'
  | 'qcSamples'
  | 'qcBatches'
  | 'coaDocuments'
  | 'equipment'
  | 'materialInventory'
  | 'reagentConsumptions'
  | 'deviations'
  | 'qmsAudits'
  | 'controlledDocuments'
  | 'hse'
  | 'meetings'
  | 'operationalLogsheets'
  | 'samplingSchedules';

export type CustomKpiAggregation =
  | 'COUNT'
  | 'SUM'
  | 'AVERAGE'
  | 'MIN'
  | 'MAX'
  | 'MEDIAN'
  | 'PERCENTAGE'
  | 'RATIO'
  | 'FORMULA';

export interface AnalyticsFieldCondition {
  id: string;
  field: string;
  operator: 'eq' | 'neq' | 'contains' | 'gt' | 'gte' | 'lt' | 'lte';
  value: string;
}

export interface CustomKpiDefinition {
  id: string;
  organizationId: string;
  siteId?: string;
  name: string;
  description: string;
  dataSource: AnalyticsDataSourceKey;
  dataField: string;
  secondaryDataField?: string;
  aggregation: CustomKpiAggregation;
  /** Safe arithmetic expression using allowlisted variable names (e.g. (a / b) * 100) */
  formula?: string;
  filters: AnalyticsFieldCondition[];
  groupBy?: string;
  unit: string;
  decimalPrecision: number;
  targetValue?: number;
  warningThreshold?: number;
  criticalThreshold?: number;
  reportingPeriod: AnalyticsDatePreset;
  visualization: 'number' | 'progress' | 'trend' | 'badge';
  allowedRoles: string[];
  active: boolean;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export type ReportTemplateType =
  | 'tabular'
  | 'summary'
  | 'trend'
  | 'comparative'
  | 'pivot'
  | 'kpi';

export type ReportExportFormat = 'PDF' | 'Excel' | 'CSV';

export interface ReportBrandingConfig {
  organizationLogoDataUrl?: string;
  companyName: string;
  reportTitle: string;
  headerText: string;
  footerText: string;
  confidentialityLabel: 'Public' | 'Internal' | 'Confidential' | 'Restricted';
  preparedBy: string;
  reviewedBy: string;
  includePageNumbers: boolean;
  includeTimestamp: boolean;
}

export interface CustomReportTemplate {
  id: string;
  organizationId: string;
  siteId?: string;
  name: string;
  description?: string;
  reportType: ReportTemplateType;
  dataSource: AnalyticsDataSourceKey;
  columns: string[];
  filters: AnalyticsFieldCondition[];
  groupBy?: string;
  secondaryGroupBy?: string;
  sortBy?: string;
  sortDirection: 'asc' | 'desc';
  aggregation: 'COUNT' | 'SUM' | 'AVERAGE' | 'MIN' | 'MAX' | 'MEDIAN';
  aggregationField?: string;
  chartType: 'none' | 'bar' | 'line' | 'pie' | 'area';
  branding: ReportBrandingConfig;
  allowedRoles: string[];
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export type ReportScheduleFrequency =
  | 'daily'
  | 'weekly'
  | 'monthly'
  | 'quarterly'
  | 'annual'
  | 'custom';

export interface ScheduledReportRecord {
  id: string;
  organizationId: string;
  siteId: string;
  name: string;
  reportTemplateId: string;
  reportTemplateName: string;
  reportingPeriod: AnalyticsDatePreset;
  frequency: ReportScheduleFrequency;
  customCronOrDays?: string;
  timezone: string;
  recipients: string[];
  format: ReportExportFormat;
  deliveryMethod: 'Download Only (Local)' | 'Email (Requires Backend SMTP)' | 'Webhook (Requires Backend)';
  active: boolean;
  lastRunAt?: string;
  nextRunAt: string;
  lastStatus?: 'Completed' | 'Failed' | 'Pending Infrastructure';
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface ReportExecutionHistoryRecord {
  id: string;
  organizationId: string;
  siteId?: string;
  reportName: string;
  templateId?: string;
  scheduleId?: string;
  dataSource: string;
  format: ReportExportFormat;
  rowCount: number;
  trigger: 'Manual Export' | 'Schedule Run (Manual)' | 'Scheduled Job';
  status: 'Completed' | 'Failed' | 'Pending Backend';
  deliveryStatus: 'Downloaded Locally' | 'Skipped (No SMTP Backend)' | 'Failed';
  errorMessage?: string;
  retryCount: number;
  filterSummary: string;
  sourceSummary: string;
  checksum: string;
  executedBy: string;
  executedAt: string;
}
