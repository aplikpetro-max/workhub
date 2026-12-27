import React, { useState, useMemo } from 'react';
import {
  Wrench,
  Plus,
  Search,
  AlertTriangle,
  Clock,
  CheckCircle2,
  Trash2,
  Edit2,
  CalendarClock,
  Gauge,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import {
  EquipmentCalibrationStatus,
  EquipmentOperationalStatus,
  EquipmentRecord,
} from '../../types';
import {
  getEffectiveEquipmentOperationalStatus,
  isEquipmentMaintenanceDue,
  getTodayDateStr,
} from '../../utils/operations';

export const EquipmentView: React.FC = () => {
  const {
    equipment,
    saveEquipment,
    deleteEquipment,
    language,
    userProfile,
  } = useApp();

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedOpStatus, setSelectedOpStatus] = useState<string>('ALL');
  const [selectedCalibration, setSelectedCalibration] = useState<string>('ALL');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<EquipmentRecord | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const todayStr = getTodayDateStr();

  // Form states
  const [tagNumber, setTagNumber] = useState('');
  const [name, setName] = useState('');
  const [area, setArea] = useState('CPP Train-1');
  const [system, setSystem] = useState('Pumping & Export');
  const [issueDate, setIssueDate] = useState(todayStr);
  const [problemDescription, setProblemDescription] = useState('');
  const [rootCauseAnalysis, setRootCauseAnalysis] = useState('');
  const [actionTaken, setActionTaken] = useState('');
  const [downtimeHours, setDowntimeHours] = useState<number>(0);
  const [sparesUsed, setSparesUsed] = useState('');
  const [status, setStatus] = useState<EquipmentRecord['status']>('Under Observation');
  const [operationalStatus, setOperationalStatus] =
    useState<EquipmentOperationalStatus>('Operational');
  const [lastMaintenanceDate, setLastMaintenanceDate] = useState('');
  const [nextMaintenanceDate, setNextMaintenanceDate] = useState('');
  const [calibrationStatus, setCalibrationStatus] =
    useState<EquipmentCalibrationStatus>('Not Required');
  const [calibrationDate, setCalibrationDate] = useState('');
  const [pic, setPic] = useState(userProfile?.name?.split(',')[0] || 'Reliability Eng');

  const openAdd = () => {
    setEditingItem(null);
    setTagNumber('');
    setName('');
    setArea('Central Processing Plant');
    setSystem('Process Pumping');
    setIssueDate(todayStr);
    setProblemDescription('');
    setRootCauseAnalysis('');
    setActionTaken('');
    setDowntimeHours(0);
    setSparesUsed('');
    setStatus('Under Observation');
    setOperationalStatus('Operational');
    setLastMaintenanceDate('');
    setNextMaintenanceDate('');
    setCalibrationStatus('Not Required');
    setCalibrationDate('');
    setPic(userProfile?.name?.split(',')[0] || 'Maintenance PIC');
    setIsModalOpen(true);
  };

  const openEdit = (item: EquipmentRecord) => {
    setEditingItem(item);
    setTagNumber(item.tagNumber);
    setName(item.name);
    setArea(item.area);
    setSystem(item.system);
    setIssueDate(item.issueDate);
    setProblemDescription(item.problemDescription);
    setRootCauseAnalysis(item.rootCauseAnalysis || '');
    setActionTaken(item.actionTaken);
    setDowntimeHours(item.downtimeHours);
    setSparesUsed(item.sparesUsed || '');
    setStatus(item.status);
    setOperationalStatus(getEffectiveEquipmentOperationalStatus(item, todayStr));
    setLastMaintenanceDate(item.lastMaintenanceDate || '');
    setNextMaintenanceDate(item.nextMaintenanceDate || '');
    setCalibrationStatus(item.calibrationStatus || 'Not Required');
    setCalibrationDate(item.calibrationDate || '');
    setPic(item.pic);
    setIsModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const idSuffix = Math.floor(1000 + Math.random() * 9000);
    const nowIso = new Date().toISOString();

    const record: EquipmentRecord = {
      id: editingItem ? editingItem.id : `EQP-2026-${idSuffix}`,
      tagNumber,
      name,
      area,
      system,
      issueDate,
      problemDescription,
      rootCauseAnalysis: rootCauseAnalysis.trim() || undefined,
      actionTaken,
      downtimeHours: Number(downtimeHours) || 0,
      sparesUsed: sparesUsed.trim() || undefined,
      status,
      operationalStatus,
      lastMaintenanceDate: lastMaintenanceDate || undefined,
      nextMaintenanceDate: nextMaintenanceDate || undefined,
      calibrationStatus,
      calibrationDate: calibrationDate || undefined,
      pic,
      createdAt: editingItem ? editingItem.createdAt : nowIso,
      updatedAt: nowIso,
    };

    await saveEquipment(record);
    setIsModalOpen(false);
  };

  const filtered = useMemo(() => {
    return equipment.filter((e) => {
      const effOp = getEffectiveEquipmentOperationalStatus(e, todayStr);
      if (selectedOpStatus !== 'ALL' && effOp !== selectedOpStatus) return false;
      const cal = e.calibrationStatus || 'Not Required';
      if (selectedCalibration !== 'ALL' && cal !== selectedCalibration) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matches =
          e.tagNumber.toLowerCase().includes(q) ||
          e.name.toLowerCase().includes(q) ||
          e.problemDescription.toLowerCase().includes(q) ||
          e.area.toLowerCase().includes(q) ||
          e.system.toLowerCase().includes(q) ||
          e.pic.toLowerCase().includes(q);
        if (!matches) return false;
      }
      return true;
    });
  }, [equipment, selectedOpStatus, selectedCalibration, searchQuery, todayStr]);

  const operationalCount = equipment.filter(
    (e) => getEffectiveEquipmentOperationalStatus(e, todayStr) === 'Operational'
  ).length;
  const maintenanceDueCount = equipment.filter((e) =>
    isEquipmentMaintenanceDue(e, todayStr)
  ).length;
  const totalDowntime = equipment.reduce((acc, curr) => acc + curr.downtimeHours, 0);

  const getOpBadge = (op: EquipmentOperationalStatus) => {
    switch (op) {
      case 'Operational':
        return 'bg-[#16A085]/10 text-[#16A085] border-[#16A085]/25';
      case 'Under Maintenance':
        return 'bg-[#3986D8]/10 text-[#3986D8] border-[#3986D8]/25';
      case 'Maintenance Due':
        return 'bg-[#E5A52B]/15 text-[#9f6812] dark:text-amber-300 border-[#E5A52B]/30';
      case 'Out of Service':
        return 'bg-[#E05252]/10 text-[#E05252] border-[#E05252]/25';
    }
  };

  const getCalBadge = (cal: EquipmentCalibrationStatus) => {
    switch (cal) {
      case 'Valid':
        return 'text-[#16A085]';
      case 'Due Soon':
        return 'text-[#9f6812] dark:text-amber-300 font-semibold';
      case 'Overdue':
        return 'text-[#E05252] font-semibold';
      default:
        return 'text-[#718096]';
    }
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4 border-b border-[#E5EAF0] dark:border-slate-800 pb-4">
        <div>
          <h1 className="text-[24px] font-bold tracking-tight text-[#172033] dark:text-white leading-tight">
            Equipment & Maintenance
          </h1>
          <p className="text-[13px] text-[#718096] dark:text-slate-400 mt-1">
            {language === 'id'
              ? 'Pemantauan kondisi aset, jadwal perawatan, status kalibrasi, serta riwayat troubleshooting & downtime.'
              : 'Track asset operational status, maintenance schedules, calibration status, RCA, and downtime.'}
          </p>
        </div>

        <button
          type="button"
          onClick={openAdd}
          className="inline-flex items-center gap-1.5 rounded-lg bg-[#12B8A6] px-3.5 py-2 text-[13px] font-semibold text-white hover:bg-[#0ea393] transition-colors whitespace-nowrap"
        >
          <Plus className="h-4 w-4" />
          <span>{language === 'id' ? 'Add Equipment Record' : 'Add Equipment Record'}</span>
        </button>
      </div>

      {/* Summary KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="rounded-xl border border-[#E5EAF0] dark:border-slate-800 bg-white dark:bg-[#11192C] p-4">
          <div className="flex items-center justify-between text-xs text-[#718096]">
            <span>Total Assets</span>
            <Wrench className="h-4 w-4 text-[#718096]" />
          </div>
          <div className="mt-2 text-2xl font-bold font-mono text-[#172033] dark:text-white">
            {equipment.length}
          </div>
        </div>

        <div className="rounded-xl border border-[#E5EAF0] dark:border-slate-800 bg-white dark:bg-[#11192C] p-4">
          <div className="flex items-center justify-between text-xs text-[#718096]">
            <span>Operational</span>
            <CheckCircle2 className="h-4 w-4 text-[#16A085]" />
          </div>
          <div className="mt-2 text-2xl font-bold font-mono text-[#16A085]">
            {operationalCount}
          </div>
        </div>

        <div className="rounded-xl border border-[#E5EAF0] dark:border-slate-800 bg-white dark:bg-[#11192C] p-4">
          <div className="flex items-center justify-between text-xs text-[#718096]">
            <span>Maintenance Due</span>
            <AlertTriangle className="h-4 w-4 text-[#E5A52B]" />
          </div>
          <div className="mt-2 text-2xl font-bold font-mono text-[#9f6812] dark:text-amber-400">
            {maintenanceDueCount}
          </div>
        </div>

        <div className="rounded-xl border border-[#E5EAF0] dark:border-slate-800 bg-white dark:bg-[#11192C] p-4">
          <div className="flex items-center justify-between text-xs text-[#718096]">
            <span>Total Downtime</span>
            <Clock className="h-4 w-4 text-[#3986D8]" />
          </div>
          <div className="mt-2 text-2xl font-bold font-mono text-[#172033] dark:text-white">
            {totalDowntime.toFixed(1)} <span className="text-xs font-sans font-normal text-[#718096]">hrs</span>
          </div>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="rounded-xl border border-[#E5EAF0] dark:border-slate-800 bg-white dark:bg-[#11192C] p-4">
        <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-md">
            <Search className="absolute left-3 top-2.5 h-3.5 w-3.5 text-[#718096]" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={
                language === 'id'
                  ? 'Cari tag (P-102A), nama unit, area, PIC...'
                  : 'Search tag, equipment name, area, PIC...'
              }
              className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-[#F5F7FA] dark:bg-slate-900/60 pl-9 pr-3 py-1.5 text-[13px] text-[#172033] dark:text-slate-100 placeholder-[#718096] focus:border-[#12B8A6] focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={selectedOpStatus}
              onChange={(e) => setSelectedOpStatus(e.target.value)}
              className="rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-[#F5F7FA] dark:bg-slate-900/60 px-3 py-1.5 text-xs text-[#172033] dark:text-slate-100 focus:border-[#12B8A6] focus:outline-none"
            >
              <option value="ALL">All Operational Status</option>
              <option value="Operational">Operational</option>
              <option value="Maintenance Due">Maintenance Due</option>
              <option value="Under Maintenance">Under Maintenance</option>
              <option value="Out of Service">Out of Service</option>
            </select>

            <select
              value={selectedCalibration}
              onChange={(e) => setSelectedCalibration(e.target.value)}
              className="rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-[#F5F7FA] dark:bg-slate-900/60 px-3 py-1.5 text-xs text-[#172033] dark:text-slate-100 focus:border-[#12B8A6] focus:outline-none"
            >
              <option value="ALL">All Calibration</option>
              <option value="Valid">Valid</option>
              <option value="Due Soon">Due Soon</option>
              <option value="Overdue">Overdue</option>
              <option value="Not Required">Not Required</option>
            </select>
          </div>
        </div>
      </div>

      {/* Equipment Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {filtered.length === 0 ? (
          <div className="col-span-full py-12 text-center text-xs text-[#718096] rounded-xl border border-[#E5EAF0] dark:border-slate-800 bg-white dark:bg-[#11192C]">
            {language === 'id'
              ? 'Tidak ada catatan peralatan yang ditemukan.'
              : 'No equipment maintenance records found.'}
          </div>
        ) : (
          filtered.map((item) => {
            const effOp = getEffectiveEquipmentOperationalStatus(item, todayStr);
            const cal = item.calibrationStatus || 'Not Required';
            const maintDue = isEquipmentMaintenanceDue(item, todayStr);
            return (
              <div
                key={item.id}
                className="rounded-xl border border-[#E5EAF0] dark:border-slate-800 bg-white dark:bg-[#11192C] p-5 flex flex-col justify-between hover:border-[#12B8A6]/45 transition-colors"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <span className="font-mono font-bold text-[#12B8A6] text-xs">
                      {item.tagNumber}
                    </span>
                    <span
                      className={`rounded border px-2 py-0.5 text-[10px] font-semibold ${getOpBadge(
                        effOp
                      )}`}
                    >
                      {effOp}
                    </span>
                  </div>

                  <h3 className="text-[14px] font-semibold text-[#172033] dark:text-white line-clamp-1">
                    {item.name}
                  </h3>
                  <div className="text-[11px] text-[#718096] mt-0.5 mb-3">
                    {item.area} · {item.system} · {item.status}
                  </div>

                  {/* Structured Maintenance & Calibration Rows */}
                  <div className="grid grid-cols-2 gap-2 rounded-lg border border-[#E5EAF0] dark:border-slate-800 bg-[#F5F7FA] dark:bg-slate-900/50 p-2.5 text-[11px] mb-3">
                    <div>
                      <span className="text-[#718096] block">Last Maintenance</span>
                      <span className="font-mono font-medium text-[#172033] dark:text-slate-200">
                        {item.lastMaintenanceDate || '—'}
                      </span>
                    </div>
                    <div>
                      <span className="text-[#718096] flex items-center gap-1">
                        <CalendarClock className="h-3 w-3" />
                        Next Maint.
                      </span>
                      <span
                        className={`font-mono font-medium ${
                          maintDue
                            ? 'text-[#E05252] font-semibold'
                            : 'text-[#172033] dark:text-slate-200'
                        }`}
                      >
                        {item.nextMaintenanceDate || '—'}
                      </span>
                    </div>
                    <div className="col-span-2 pt-1.5 border-t border-[#E5EAF0] dark:border-slate-800 flex items-center justify-between">
                      <span className="text-[#718096] inline-flex items-center gap-1">
                        <Gauge className="h-3 w-3" />
                        Calibration Status
                      </span>
                      <span className={`font-medium ${getCalBadge(cal)}`}>
                        {cal}
                        {item.calibrationDate ? ` (${item.calibrationDate})` : ''}
                      </span>
                    </div>
                  </div>

                  <div className="space-y-1.5 text-xs">
                    <p className="text-[#718096] dark:text-slate-300 line-clamp-2">
                      <strong className="text-[#172033] dark:text-slate-100">Issue:</strong>{' '}
                      {item.problemDescription}
                    </p>
                    {item.actionTaken && (
                      <p className="text-[#718096] dark:text-slate-300 line-clamp-2">
                        <strong className="text-[#12B8A6]">Action:</strong> {item.actionTaken}
                      </p>
                    )}
                    {item.sparesUsed && (
                      <p className="text-[11px] text-[#718096]">Part: {item.sparesUsed}</p>
                    )}
                  </div>
                </div>

                <div className="flex items-center justify-between pt-3 mt-4 border-t border-[#E5EAF0] dark:border-slate-800 text-[11px]">
                  <div className="text-[#718096] font-mono">
                    Downtime:{' '}
                    <span className="font-semibold text-[#172033] dark:text-slate-200">
                      {item.downtimeHours}h
                    </span>
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => openEdit(item)}
                      className="rounded p-1 text-[#718096] hover:text-[#12B8A6] hover:bg-[#F5F7FA] dark:hover:bg-slate-800"
                      title="Edit"
                    >
                      <Edit2 className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeletingId(item.id)}
                      className="rounded p-1 text-[#718096] hover:text-[#E05252] hover:bg-[#E05252]/10"
                      title="Delete"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Add / Edit Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#10172A]/60 p-4 backdrop-blur-[2px] overflow-y-auto">
          <div className="relative w-full max-w-2xl rounded-xl border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-[#11192C] shadow-2xl my-8 max-h-[90vh] flex flex-col">
            <div className="flex items-center justify-between border-b border-[#E5EAF0] dark:border-slate-800 px-6 py-4 shrink-0">
              <h3 className="text-base font-bold text-[#172033] dark:text-white">
                {editingItem ? 'Edit Equipment & Maintenance' : 'New Equipment & Maintenance Record'}
              </h3>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="text-[#718096] hover:text-[#172033] dark:hover:text-white text-xl leading-none"
              >
                ×
              </button>
            </div>

            <form onSubmit={handleSave} className="p-6 space-y-4 overflow-y-auto">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[#172033] dark:text-slate-300 mb-1">
                    Tag Number *
                  </label>
                  <input
                    type="text"
                    required
                    value={tagNumber}
                    onChange={(e) => setTagNumber(e.target.value)}
                    placeholder="e.g. P-102A"
                    className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-[#F5F7FA] dark:bg-slate-900 px-3 py-2 text-xs font-mono text-[#172033] dark:text-slate-100 focus:border-[#12B8A6] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#172033] dark:text-slate-300 mb-1">
                    Equipment Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. Main Crude Transfer Pump"
                    className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-[#F5F7FA] dark:bg-slate-900 px-3 py-2 text-xs text-[#172033] dark:text-slate-100 focus:border-[#12B8A6] focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[#172033] dark:text-slate-300 mb-1">
                    Area
                  </label>
                  <input
                    type="text"
                    value={area}
                    onChange={(e) => setArea(e.target.value)}
                    className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-[#F5F7FA] dark:bg-slate-900 px-3 py-2 text-xs text-[#172033] dark:text-slate-100 focus:border-[#12B8A6] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#172033] dark:text-slate-300 mb-1">
                    System
                  </label>
                  <input
                    type="text"
                    value={system}
                    onChange={(e) => setSystem(e.target.value)}
                    className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-[#F5F7FA] dark:bg-slate-900 px-3 py-2 text-xs text-[#172033] dark:text-slate-100 focus:border-[#12B8A6] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#172033] dark:text-slate-300 mb-1">
                    Issue Date
                  </label>
                  <input
                    type="date"
                    value={issueDate}
                    onChange={(e) => setIssueDate(e.target.value)}
                    className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-[#F5F7FA] dark:bg-slate-900 px-3 py-2 text-xs font-mono text-[#172033] dark:text-slate-100 focus:border-[#12B8A6] focus:outline-none"
                  />
                </div>
              </div>

              {/* Structured Maintenance & Calibration Block */}
              <div className="rounded-xl border border-[#E5EAF0] dark:border-slate-800 bg-[#F5F7FA] dark:bg-slate-900/50 p-4 space-y-3">
                <h4 className="text-xs font-semibold text-[#172033] dark:text-slate-200">
                  Maintenance Schedule & Calibration (Optional)
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  <div>
                    <label className="block text-[11px] font-medium text-[#718096] mb-1">
                      Operational Status
                    </label>
                    <select
                      value={operationalStatus}
                      onChange={(e) =>
                        setOperationalStatus(e.target.value as EquipmentOperationalStatus)
                      }
                      className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-[#11192C] px-2.5 py-1.5 text-xs text-[#172033] dark:text-slate-100 focus:border-[#12B8A6] focus:outline-none"
                    >
                      <option value="Operational">Operational</option>
                      <option value="Maintenance Due">Maintenance Due</option>
                      <option value="Under Maintenance">Under Maintenance</option>
                      <option value="Out of Service">Out of Service</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-[#718096] mb-1">
                      Last Maintenance
                    </label>
                    <input
                      type="date"
                      value={lastMaintenanceDate}
                      onChange={(e) => setLastMaintenanceDate(e.target.value)}
                      className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-[#11192C] px-2.5 py-1.5 text-xs font-mono text-[#172033] dark:text-slate-100 focus:border-[#12B8A6] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-[#718096] mb-1">
                      Next Maintenance
                    </label>
                    <input
                      type="date"
                      value={nextMaintenanceDate}
                      onChange={(e) => setNextMaintenanceDate(e.target.value)}
                      className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-[#11192C] px-2.5 py-1.5 text-xs font-mono text-[#172033] dark:text-slate-100 focus:border-[#12B8A6] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-[#718096] mb-1">
                      Calibration Status
                    </label>
                    <select
                      value={calibrationStatus}
                      onChange={(e) =>
                        setCalibrationStatus(e.target.value as EquipmentCalibrationStatus)
                      }
                      className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-[#11192C] px-2.5 py-1.5 text-xs text-[#172033] dark:text-slate-100 focus:border-[#12B8A6] focus:outline-none"
                    >
                      <option value="Not Required">Not Required</option>
                      <option value="Valid">Valid</option>
                      <option value="Due Soon">Due Soon</option>
                      <option value="Overdue">Overdue</option>
                    </select>
                  </div>
                </div>
                {calibrationStatus !== 'Not Required' && (
                  <div className="max-w-xs">
                    <label className="block text-[11px] font-medium text-[#718096] mb-1">
                      Calibration Date
                    </label>
                    <input
                      type="date"
                      value={calibrationDate}
                      onChange={(e) => setCalibrationDate(e.target.value)}
                      className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-[#11192C] px-2.5 py-1.5 text-xs font-mono text-[#172033] dark:text-slate-100 focus:border-[#12B8A6] focus:outline-none"
                    />
                  </div>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#172033] dark:text-slate-300 mb-1">
                  Problem / Issue Description *
                </label>
                <textarea
                  rows={2}
                  required
                  value={problemDescription}
                  onChange={(e) => setProblemDescription(e.target.value)}
                  className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-[#F5F7FA] dark:bg-slate-900 px-3 py-2 text-xs text-[#172033] dark:text-slate-100 focus:border-[#12B8A6] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#172033] dark:text-slate-300 mb-1">
                  Root Cause Analysis (RCA)
                </label>
                <textarea
                  rows={2}
                  value={rootCauseAnalysis}
                  onChange={(e) => setRootCauseAnalysis(e.target.value)}
                  placeholder="e.g. Bearing lubrication degradation, fluid contamination..."
                  className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-[#F5F7FA] dark:bg-slate-900 px-3 py-2 text-xs text-[#172033] dark:text-slate-100 focus:border-[#12B8A6] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#172033] dark:text-slate-300 mb-1">
                  Action Taken *
                </label>
                <textarea
                  rows={2}
                  required
                  value={actionTaken}
                  onChange={(e) => setActionTaken(e.target.value)}
                  className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-[#F5F7FA] dark:bg-slate-900 px-3 py-2 text-xs text-[#172033] dark:text-slate-100 focus:border-[#12B8A6] focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[#172033] dark:text-slate-300 mb-1">
                    Maintenance Log Status
                  </label>
                  <select
                    value={status}
                    onChange={(e) => setStatus(e.target.value as EquipmentRecord['status'])}
                    className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-[#F5F7FA] dark:bg-slate-900 px-3 py-2 text-xs text-[#172033] dark:text-slate-100 focus:border-[#12B8A6] focus:outline-none"
                  >
                    <option value="Under Observation">Under Observation</option>
                    <option value="Repaired">Repaired</option>
                    <option value="Awaiting Spares">Awaiting Spares</option>
                    <option value="Scheduled Overhaul">Scheduled Overhaul</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#172033] dark:text-slate-300 mb-1">
                    Downtime (Hours)
                  </label>
                  <input
                    type="number"
                    step="0.5"
                    value={downtimeHours}
                    onChange={(e) => setDowntimeHours(parseFloat(e.target.value) || 0)}
                    className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-[#F5F7FA] dark:bg-slate-900 px-3 py-2 text-xs font-mono text-[#172033] dark:text-slate-100 focus:border-[#12B8A6] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#172033] dark:text-slate-300 mb-1">
                    Spares Used
                  </label>
                  <input
                    type="text"
                    value={sparesUsed}
                    onChange={(e) => setSparesUsed(e.target.value)}
                    placeholder="e.g. Mechanical Seal Kit"
                    className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-[#F5F7FA] dark:bg-slate-900 px-3 py-2 text-xs text-[#172033] dark:text-slate-100 focus:border-[#12B8A6] focus:outline-none"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-4 border-t border-[#E5EAF0] dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="rounded-lg border border-[#E5EAF0] dark:border-slate-700 px-4 py-2 text-xs font-medium text-[#172033] dark:text-slate-300"
                >
                  {language === 'id' ? 'Batal' : 'Cancel'}
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-[#12B8A6] px-5 py-2 text-xs font-semibold text-white hover:bg-[#0ea393]"
                >
                  {language === 'id' ? 'Save Record' : 'Save Record'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation */}
      {deletingId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#10172A]/60 p-4 backdrop-blur-[2px]">
          <div className="w-full max-w-sm rounded-xl border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-[#11192C] p-6 shadow-2xl">
            <h3 className="text-sm font-bold text-[#172033] dark:text-white mb-2">
              {language === 'id' ? 'Hapus Data Peralatan?' : 'Delete Equipment Record?'}
            </h3>
            <p className="text-xs text-[#718096] mb-4">
              {language === 'id'
                ? `Hapus catatan peralatan "${deletingId}"?`
                : `Permanently delete equipment record "${deletingId}"?`}
            </p>
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeletingId(null)}
                className="rounded-lg border border-[#E5EAF0] dark:border-slate-700 px-3 py-1.5 text-xs text-[#172033] dark:text-slate-300"
              >
                {language === 'id' ? 'Batal' : 'Cancel'}
              </button>
              <button
                type="button"
                onClick={async () => {
                  await deleteEquipment(deletingId);
                  setDeletingId(null);
                }}
                className="rounded-lg bg-[#E05252] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-rose-700"
              >
                {language === 'id' ? 'Hapus' : 'Delete'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
