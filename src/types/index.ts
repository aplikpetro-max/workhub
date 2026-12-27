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
  value: number | null; // null when notAnalyzed is true ("Belum tersedia")
  notAnalyzed?: boolean;
  unit: string; // e.g. "%", "ppm", "psig", "°C"
  minSpec?: number;
  maxSpec?: number;
  status: 'In Spec' | 'Warning' | 'Out of Spec' | 'Not Analyzed';
  remarks?: string;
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
  createdAt: string;
  updatedAt: string;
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

export interface UserProfile {
  name: string;
  title: string;
  company: string;
  facility: string;
  badgeId: string;
  email: string;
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
  createdAt: string;
  updatedAt: string;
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
  | 'In Analysis'
  | 'Completed'
  | 'Dispatched'
  | 'Delivered'
  | 'Rejected';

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
  remarks?: string;
  linkedSamplingPointId?: string;
  createdAt: string;
  updatedAt: string;
}

