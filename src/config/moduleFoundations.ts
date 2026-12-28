import type { NavModule } from '../context/AppContext';

export type FoundationMetricKey =
  | 'activities'
  | 'followUps'
  | 'overdueFollowUps'
  | 'labRecords'
  | 'outOfSpecLab'
  | 'samplingPoints'
  | 'pendingLabApprovals'
  | 'sampleReceivings'
  | 'materialInventory'
  | 'chemicalItems'
  | 'equipment'
  | 'equipmentWithCalibration'
  | 'equipmentMaintenanceDue'
  | 'hse'
  | 'openHse'
  | 'meetings'
  | 'reports';

export interface LinkedModuleRef {
  route: NavModule;
  labelId: string;
  labelEn: string;
  descriptionId: string;
  descriptionEn: string;
}

export interface FoundationMetricDef {
  key: FoundationMetricKey;
  labelId: string;
  labelEn: string;
  sourceLabel: string;
  targetRoute: NavModule;
}

export interface ModuleFoundationSpec {
  route: NavModule;
  phaseLabel: string;
  summaryId: string;
  summaryEn: string;
  dataStrategyId: string;
  dataStrategyEn: string;
  plannedCapabilitiesId: readonly string[];
  plannedCapabilitiesEn: readonly string[];
  dependencies: readonly string[];
  liveMetrics: readonly FoundationMetricDef[];
  linkedModules: readonly LinkedModuleRef[];
}

export const MODULE_FOUNDATION_SPECS: Partial<Record<NavModule, ModuleFoundationSpec>> = {};
