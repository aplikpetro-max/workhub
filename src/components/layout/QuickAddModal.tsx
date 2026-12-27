import React, { useState, useEffect } from 'react';
import {
  X,
  ClipboardList,
  CheckSquare,
  FlaskConical,
  Wrench,
  ShieldAlert,
  Users,
  Check,
  ArrowRightLeft,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import {
  ActivityRecord,
  FollowUpRecord,
  LabMonitoringRecord,
  EquipmentRecord,
  HSEObservationRecord,
  MeetingRecord,
  WorkCategory,
  Priority,
  ActivityStatus,
  FollowUpStatus,
  LabMonitoringCategory,
} from '../../types';
import { formatLocalDateStr, getTodayDateStr } from '../../utils/operations';

export const QuickAddModal: React.FC = () => {
  const {
    isQuickAddOpen,
    closeQuickAdd,
    quickAddInitialType,
    saveActivity,
    saveFollowUp,
    saveLabRecord,
    saveEquipment,
    saveHSE,
    saveMeeting,
    activities,
    language,
    userProfile,
  } = useApp();

  type TabType = 'activity' | 'followup' | 'lab' | 'equipment' | 'hse' | 'meeting';
  const [activeTab, setActiveTab] = useState<TabType>(quickAddInitialType);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [successToast, setSuccessToast] = useState(false);

  useEffect(() => {
    if (isQuickAddOpen) {
      setActiveTab(quickAddInitialType);
      setSuccessToast(false);
      setActIncludeInHandover(false);
      setActHandoverNotes('');
    }
  }, [isQuickAddOpen, quickAddInitialType]);

  const todayStr = getTodayDateStr();
  const nowTime = new Date().toTimeString().slice(0, 5);

  // Form states
  // 1. Activity Form
  const [actTitle, setActTitle] = useState('');
  const [actCategory, setActCategory] = useState<WorkCategory>('Production Monitoring');
  const [actDate, setActDate] = useState(todayStr);
  const [actTime, setActTime] = useState(nowTime);
  const [actLocation, setActLocation] = useState('FPU Jangkrik');
  const [actDesc, setActDesc] = useState('');
  const [actResults, setActResults] = useState('');
  const [actEquip, setActEquip] = useState('');
  const [actPerson, setActPerson] = useState(userProfile?.title || 'Production Ops');
  const [actPriority, setActPriority] = useState<Priority>('Medium');
  const [actStatus, setActStatus] = useState<ActivityStatus>('Completed');
  const [actIncludeInHandover, setActIncludeInHandover] = useState(false);
  const [actHandoverNotes, setActHandoverNotes] = useState('');

  // 2. Follow-Up Form
  const [fuTitle, setFuTitle] = useState('');
  const [fuRelatedAct, setFuRelatedAct] = useState('');
  const [fuFinding, setFuFinding] = useState('');
  const [fuAction, setFuAction] = useState('');
  const [fuPic, setFuPic] = useState('Hendra Pratama');
  const [fuDept, setFuDept] = useState('Production Operations');
  const [fuPriority, setFuPriority] = useState<Priority>('High');
  const [fuDueDate, setFuDueDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 3);
    return formatLocalDateStr(d);
  });
  const [fuStatus, setFuStatus] = useState<FollowUpStatus>('Open');

  // 3. Lab Record Form
  const [labWell, setLabWell] = useState('Well TB-04');
  const [labPoint, setLabPoint] = useState('Wellhead Sampling Point');
  const [labCategory, setLabCategory] = useState<LabMonitoringCategory>('Liquid');
  const [labParam, setLabParam] = useState('Water Cut (BS&W)');
  const [labValue, setLabValue] = useState<number>(3.5);
  const [labUnit, setLabUnit] = useState('%');
  const [labMinSpec, setLabMinSpec] = useState<number>(0);
  const [labMaxSpec, setLabMaxSpec] = useState<number>(5.0);
  const [labRemarks, setLabRemarks] = useState('');

  // 4. Equipment Form
  const [eqTag, setEqTag] = useState('');
  const [eqName, setEqName] = useState('');
  const [eqArea, setEqArea] = useState('CPP Train-1');
  const [eqDesc, setEqDesc] = useState('');
  const [eqAction, setEqAction] = useState('');
  const [eqDowntime, setEqDowntime] = useState<number>(0);
  const [eqStatus, setEqStatus] = useState<'Under Observation' | 'Repaired' | 'Awaiting Spares' | 'Scheduled Overhaul'>('Under Observation');

  // 5. HSE Form
  const [hseLocation, setHseLocation] = useState('Field Manifold TB');
  const [hseType, setHseType] = useState<'Safe Act' | 'Unsafe Act' | 'Unsafe Condition' | 'Environmental / Spill' | 'Near Miss'>('Unsafe Condition');
  const [hseSeverity, setHseSeverity] = useState<'Low' | 'Medium' | 'High'>('Medium');
  const [hseDesc, setHseDesc] = useState('');
  const [hseImmediate, setHseImmediate] = useState('');
  const [hseRecom, setHseRecom] = useState('');

  // 6. Meeting Form
  const [mtgTitle, setMtgTitle] = useState('');
  const [mtgAttendees, setMtgAttendees] = useState('Ops Team, Chemist, HSE');
  const [mtgDiscussions, setMtgDiscussions] = useState('');
  const [mtgDecisions, setMtgDecisions] = useState('');

  if (!isQuickAddOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    const idSuffix = Math.floor(1000 + Math.random() * 9000);
    const nowIso = new Date().toISOString();

    try {
      if (activeTab === 'activity') {
        const newAct: ActivityRecord = {
          id: `LOG-2026-${idSuffix}`,
          activityDate: actDate,
          activityTime: actTime,
          category: actCategory,
          title: actTitle || 'Aktivitas Lapangan',
          location: actLocation,
          description: actDesc,
          workResults: actResults,
          relatedEquipment: actEquip || undefined,
          relatedPersonOrDept: actPerson,
          status: actStatus,
          priority: actPriority,
          includeInHandover: actIncludeInHandover,
          handoverNotes: actIncludeInHandover && actHandoverNotes.trim() ? actHandoverNotes.trim() : undefined,
          createdAt: nowIso,
          updatedAt: nowIso,
        };
        await saveActivity(newAct);
      } else if (activeTab === 'followup') {
        const newFu: FollowUpRecord = {
          id: `ACT-2026-${idSuffix}`,
          relatedActivityId: fuRelatedAct ? fuRelatedAct.split(' - ')[0] : undefined,
          relatedActivityTitle: fuRelatedAct ? fuRelatedAct : undefined,
          title: fuTitle || 'Tindak Lanjut Operasional',
          findingDescription: fuFinding,
          requiredAction: fuAction,
          pic: fuPic,
          department: fuDept,
          priority: fuPriority,
          startDate: todayStr,
          dueDate: fuDueDate,
          progressPercentage: fuStatus === 'Completed' ? 100 : 0,
          status: fuStatus,
          latestUpdate: 'Action item baru diterbitkan.',
          history: [
            {
              id: `HIST-${Date.now()}`,
              timestamp: nowIso,
              author: userProfile?.name || 'Lead Ops',
              note: 'Tindak lanjut dibuat via Quick Add.',
              progressPercent: fuStatus === 'Completed' ? 100 : 0,
              newStatus: fuStatus,
            },
          ],
          createdAt: nowIso,
          updatedAt: nowIso,
        };
        await saveFollowUp(newFu);
      } else if (activeTab === 'lab') {
        const isOutOfSpec =
          (labMaxSpec !== undefined && labValue > labMaxSpec) ||
          (labMinSpec !== undefined && labValue < labMinSpec);
        const newLab: LabMonitoringRecord = {
          id: `LAB-2026-${idSuffix}`,
          sampleDate: todayStr,
          sampleTime: nowTime,
          samplingPoint: labPoint,
          wellOrUnit: labWell,
          category: labCategory,
          parameterName: labParam,
          value: Number(labValue),
          unit: labUnit,
          minSpec: labMinSpec,
          maxSpec: labMaxSpec,
          status: isOutOfSpec ? 'Out of Spec' : 'In Spec',
          testedBy: userProfile?.name || 'Chemist',
          shift: 'Day Shift',
          remarks: labRemarks,
          createdAt: nowIso,
        };
        await saveLabRecord(newLab);
      } else if (activeTab === 'equipment') {
        const newEq: EquipmentRecord = {
          id: `EQP-2026-${idSuffix}`,
          tagNumber: eqTag || `EQ-${idSuffix}`,
          name: eqName || 'Unit Peralatan Produksi',
          area: eqArea,
          system: 'Process System',
          issueDate: todayStr,
          problemDescription: eqDesc,
          actionTaken: eqAction,
          downtimeHours: Number(eqDowntime) || 0,
          status: eqStatus,
          pic: userProfile?.name || 'Maintenance PIC',
          createdAt: nowIso,
          updatedAt: nowIso,
        };
        await saveEquipment(newEq);
      } else if (activeTab === 'hse') {
        const newHse: HSEObservationRecord = {
          id: `HSE-2026-${idSuffix}`,
          date: todayStr,
          time: nowTime,
          location: hseLocation,
          type: hseType,
          severity: hseSeverity,
          description: hseDesc,
          immediateAction: hseImmediate,
          recommendation: hseRecom,
          reportedBy: userProfile?.name || 'HSE Observer',
          status: 'Open',
          createdAt: nowIso,
        };
        await saveHSE(newHse);
      } else if (activeTab === 'meeting') {
        const newMtg: MeetingRecord = {
          id: `MTG-2026-${idSuffix}`,
          title: mtgTitle || 'Rapat Koordinasi Operasi',
          date: todayStr,
          time: nowTime,
          location: 'Main Control Room CPP',
          organizer: userProfile?.name || 'Operations Lead',
          attendees: mtgAttendees,
          keyDiscussions: mtgDiscussions,
          decisionsMade: mtgDecisions,
          createdAt: nowIso,
        };
        await saveMeeting(newMtg);
      }

      setSuccessToast(true);
      setTimeout(() => {
        closeQuickAdd();
      }, 700);
    } catch (err) {
      console.error('Failed to quick add record:', err);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-sm overflow-y-auto">
      <div className="relative w-full max-w-2xl rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl overflow-hidden my-8">
        {/* Modal Header */}
        <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 px-6 py-4">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              {language === 'id' ? 'Pencatatan Cepat Operasi' : 'Quick Operations Entry'}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {language === 'id'
                ? 'Tambah catatan kerja harian, tindak lanjut, lab, atau keselamatan langsung ke database.'
                : 'Log activities, action items, lab analysis, or safety records into local database.'}
            </p>
          </div>
          <button
            type="button"
            onClick={closeQuickAdd}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-600 dark:hover:text-slate-200 transition-colors"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Category Tabs */}
        <div className="flex border-b border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/40 px-6 pt-2 overflow-x-auto gap-1">
          {[
            { id: 'activity', labelId: 'Aktivitas', labelEn: 'Activity', icon: ClipboardList },
            { id: 'followup', labelId: 'Tindak Lanjut', labelEn: 'Action Item', icon: CheckSquare },
            { id: 'lab', labelId: 'Uji Lab', labelEn: 'Lab Test', icon: FlaskConical },
            { id: 'equipment', labelId: 'Peralatan', labelEn: 'Equipment', icon: Wrench },
            { id: 'hse', labelId: 'HSE', labelEn: 'HSE', icon: ShieldAlert },
            { id: 'meeting', labelId: 'Rapat', labelEn: 'Meeting', icon: Users },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id as TabType)}
                className={`flex items-center gap-1.5 border-b-2 px-3 py-2 text-xs font-medium whitespace-nowrap transition-colors ${
                  active
                    ? 'border-teal-500 text-teal-600 dark:text-teal-400 font-semibold bg-white dark:bg-slate-900 rounded-t-md'
                    : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-300'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{language === 'id' ? tab.labelId : tab.labelEn}</span>
              </button>
            );
          })}
        </div>

        {/* Tab Forms */}
        <form onSubmit={handleSubmit} className="p-6 space-y-4 max-h-[68vh] overflow-y-auto">
          {successToast ? (
            <div className="flex flex-col items-center justify-center py-12 text-center">
              <div className="flex h-12 w-12 items-center justify-center rounded-full bg-emerald-500/10 text-emerald-500 mb-3 border border-emerald-500/30">
                <Check className="h-6 w-6" />
              </div>
              <p className="text-sm font-semibold text-slate-900 dark:text-white">
                {language === 'id' ? 'Data Berhasil Disimpan ke IndexedDB' : 'Data Saved to Local IndexedDB'}
              </p>
            </div>
          ) : (
            <>
              {activeTab === 'activity' && (
                <>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        {language === 'id' ? 'Judul Kegiatan *' : 'Activity Title *'}
                      </label>
                      <input
                        type="text"
                        required
                        value={actTitle}
                        onChange={(e) => setActTitle(e.target.value)}
                        placeholder="e.g. Monitoring Separator V-101"
                        className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-slate-100 focus:border-teal-500 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        {language === 'id' ? 'Kategori Pekerjaan' : 'Work Category'}
                      </label>
                      <select
                        value={actCategory}
                        onChange={(e) => setActCategory(e.target.value as WorkCategory)}
                        className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-slate-100 focus:border-teal-500 focus:outline-none"
                      >
                        <option value="Production Monitoring">Production Monitoring</option>
                        <option value="Laboratory Activities">Laboratory Activities</option>
                        <option value="Sampling Activities">Sampling Activities</option>
                        <option value="Chemical Injection Monitoring">Chemical Injection Monitoring</option>
                        <option value="Chemical Consumption">Chemical Consumption</option>
                        <option value="Equipment Inspection">Equipment Inspection</option>
                        <option value="Maintenance">Maintenance</option>
                        <option value="Troubleshooting">Troubleshooting</option>
                        <option value="Operational Coordination">Operational Coordination</option>
                        <option value="HSE">HSE</option>
                        <option value="Administration">Administration</option>
                        <option value="Other">Other</option>
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        {language === 'id' ? 'Tanggal' : 'Date'}
                      </label>
                      <input
                        type="date"
                        value={actDate}
                        onChange={(e) => setActDate(e.target.value)}
                        className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-slate-100 focus:border-teal-500 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        {language === 'id' ? 'Waktu' : 'Time'}
                      </label>
                      <input
                        type="time"
                        value={actTime}
                        onChange={(e) => setActTime(e.target.value)}
                        className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-slate-100 focus:border-teal-500 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        {language === 'id' ? 'Lokasi Operasi' : 'Location'}
                      </label>
                      <input
                        type="text"
                        value={actLocation}
                        onChange={(e) => setActLocation(e.target.value)}
                        className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-slate-100 focus:border-teal-500 focus:outline-none"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      {language === 'id' ? 'Deskripsi Kegiatan *' : 'Description *'}
                    </label>
                    <textarea
                      rows={2}
                      required
                      value={actDesc}
                      onChange={(e) => setActDesc(e.target.value)}
                      placeholder={language === 'id' ? 'Uraian pelaksanaan kerja...' : 'Describe activity details...'}
                      className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-slate-100 focus:border-teal-500 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      {language === 'id' ? 'Hasil Kerja & Temuan *' : 'Work Results & Findings *'}
                    </label>
                    <textarea
                      rows={2}
                      required
                      value={actResults}
                      onChange={(e) => setActResults(e.target.value)}
                      placeholder={language === 'id' ? 'Parameter terukur, status kesimpulan...' : 'Measurements, operational outcome...'}
                      className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-slate-100 focus:border-teal-500 focus:outline-none"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        {language === 'id' ? 'Peralatan Terkait' : 'Related Unit/Tag'}
                      </label>
                      <input
                        type="text"
                        value={actEquip}
                        onChange={(e) => setActEquip(e.target.value)}
                        placeholder="e.g. V-101 / P-102A"
                        className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-slate-100 focus:border-teal-500 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        {language === 'id' ? 'PIC / Departemen' : 'PIC / Dept'}
                      </label>
                      <input
                        type="text"
                        value={actPerson}
                        onChange={(e) => setActPerson(e.target.value)}
                        className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-slate-100 focus:border-teal-500 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        {language === 'id' ? 'Prioritas' : 'Priority'}
                      </label>
                      <select
                        value={actPriority}
                        onChange={(e) => setActPriority(e.target.value as Priority)}
                        className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-slate-100 focus:border-teal-500 focus:outline-none"
                      >
                        <option value="Low">Low</option>
                        <option value="Medium">Medium</option>
                        <option value="High">High</option>
                        <option value="Critical">Critical</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        {language === 'id' ? 'Status' : 'Status'}
                      </label>
                      <select
                        value={actStatus}
                        onChange={(e) => setActStatus(e.target.value as ActivityStatus)}
                        className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-slate-100 focus:border-teal-500 focus:outline-none"
                      >
                        <option value="Completed">Completed</option>
                        <option value="In Progress">In Progress</option>
                        <option value="Scheduled">Scheduled</option>
                      </select>
                    </div>
                  </div>

                  <div className="rounded-lg border border-indigo-500/25 bg-indigo-500/5 p-3 space-y-2">
                    <label className="flex items-start gap-2 cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={actIncludeInHandover}
                        onChange={(e) => setActIncludeInHandover(e.target.checked)}
                        className="mt-0.5 h-4 w-4 rounded border-slate-300 dark:border-slate-700 text-indigo-600 focus:ring-indigo-500"
                      />
                      <div className="flex-1">
                        <span className="text-xs font-semibold text-slate-900 dark:text-white flex items-center gap-1.5">
                          <ArrowRightLeft className="h-3.5 w-3.5 text-indigo-500" />
                          <span>
                            {language === 'id'
                              ? 'Masukkan Aktivitas ini ke Handover (Weekly Highlight)'
                              : 'Include Activity in Handover Summary'}
                          </span>
                        </span>
                      </div>
                    </label>
                    {actIncludeInHandover && (
                      <input
                        type="text"
                        value={actHandoverNotes}
                        onChange={(e) => setActHandoverNotes(e.target.value)}
                        placeholder={
                          language === 'id'
                            ? 'Catatan khusus handover (opsional)...'
                            : 'Optional handover note...'
                        }
                        className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 text-xs text-slate-900 dark:text-slate-100 focus:border-indigo-500 focus:outline-none"
                      />
                    )}
                  </div>
                </>
              )}

              {activeTab === 'followup' && (
                <>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        {language === 'id' ? 'Judul Tindak Lanjut *' : 'Action Title *'}
                      </label>
                      <input
                        type="text"
                        required
                        value={fuTitle}
                        onChange={(e) => setFuTitle(e.target.value)}
                        placeholder="e.g. Trial Injeksi Demulsifier BH-402"
                        className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-slate-100 focus:border-teal-500 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        {language === 'id' ? 'Tautkan Kegiatan Terkait' : 'Linked Activity'}
                      </label>
                      <select
                        value={fuRelatedAct}
                        onChange={(e) => setFuRelatedAct(e.target.value)}
                        className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-slate-100 focus:border-teal-500 focus:outline-none truncate"
                      >
                        <option value="">-- {language === 'id' ? 'Tidak ada tautan langsung' : 'No direct link'} --</option>
                        {activities.map((a) => (
                          <option key={a.id} value={`${a.id} - ${a.title}`}>
                            {a.id} - {a.title}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      {language === 'id' ? 'Deskripsi Masalah / Temuan *' : 'Problem / Finding Description *'}
                    </label>
                    <textarea
                      rows={2}
                      required
                      value={fuFinding}
                      onChange={(e) => setFuFinding(e.target.value)}
                      placeholder="e.g. Water cut sumur TB-09 naik menjadi 8.4%..."
                      className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-slate-100 focus:border-teal-500 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      {language === 'id' ? 'Tindakan yang Diperlukan (Action Required) *' : 'Required Action *'}
                    </label>
                    <textarea
                      rows={2}
                      required
                      value={fuAction}
                      onChange={(e) => setFuAction(e.target.value)}
                      placeholder="e.g. Pasang temporary injection quill dan dosis 45 ppm..."
                      className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-slate-100 focus:border-teal-500 focus:outline-none"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        PIC
                      </label>
                      <input
                        type="text"
                        value={fuPic}
                        onChange={(e) => setFuPic(e.target.value)}
                        className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-slate-100 focus:border-teal-500 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        {language === 'id' ? 'Departemen' : 'Department'}
                      </label>
                      <input
                        type="text"
                        value={fuDept}
                        onChange={(e) => setFuDept(e.target.value)}
                        className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-slate-100 focus:border-teal-500 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        {language === 'id' ? 'Batas Waktu (Due Date)' : 'Due Date'}
                      </label>
                      <input
                        type="date"
                        value={fuDueDate}
                        onChange={(e) => setFuDueDate(e.target.value)}
                        className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-slate-100 focus:border-teal-500 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        {language === 'id' ? 'Prioritas' : 'Priority'}
                      </label>
                      <select
                        value={fuPriority}
                        onChange={(e) => setFuPriority(e.target.value as Priority)}
                        className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-slate-100 focus:border-teal-500 focus:outline-none"
                      >
                        <option value="Critical">Critical</option>
                        <option value="High">High</option>
                        <option value="Medium">Medium</option>
                        <option value="Low">Low</option>
                      </select>
                    </div>
                  </div>
                </>
              )}

              {activeTab === 'lab' && (
                <>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        {language === 'id' ? 'Sumur / Unit Pengolahan' : 'Well / Unit'}
                      </label>
                      <input
                        type="text"
                        required
                        value={labWell}
                        onChange={(e) => setLabWell(e.target.value)}
                        placeholder="e.g. Well TB-04 or Separator V-101"
                        className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-slate-100 focus:border-teal-500 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        {language === 'id' ? 'Titik Pengambilan Sampel' : 'Sampling Point'}
                      </label>
                      <input
                        type="text"
                        value={labPoint}
                        onChange={(e) => setLabPoint(e.target.value)}
                        placeholder="e.g. Wellhead Header"
                        className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-slate-100 focus:border-teal-500 focus:outline-none"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        {language === 'id' ? 'Kategori Analisis' : 'Category'}
                      </label>
                      <select
                        value={labCategory}
                        onChange={(e) => setLabCategory(e.target.value as LabMonitoringCategory)}
                        className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-slate-100 focus:border-teal-500 focus:outline-none"
                      >
                        <option value="Liquid">Liquid Monitoring (BS&W, OIW, Salinity)</option>
                        <option value="Chemical">Chemical Injection / Residual</option>
                        <option value="Gas">Gas Composition & H2S/CO2</option>
                        <option value="WellTest">Well Testing & Rate</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        {language === 'id' ? 'Nama Parameter' : 'Parameter Name'}
                      </label>
                      <input
                        type="text"
                        required
                        value={labParam}
                        onChange={(e) => setLabParam(e.target.value)}
                        className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-slate-100 focus:border-teal-500 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        {language === 'id' ? 'Nilai Hasil Uji' : 'Test Value'}
                      </label>
                      <div className="flex gap-2">
                        <input
                          type="number"
                          step="any"
                          required
                          value={labValue}
                          onChange={(e) => setLabValue(parseFloat(e.target.value) || 0)}
                          className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-slate-100 font-mono focus:border-teal-500 focus:outline-none"
                        />
                        <input
                          type="text"
                          value={labUnit}
                          onChange={(e) => setLabUnit(e.target.value)}
                          placeholder="Unit"
                          className="w-20 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2 py-2 text-xs text-slate-900 dark:text-slate-100 font-mono text-center focus:border-teal-500 focus:outline-none"
                        />
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        {language === 'id' ? 'Batas Spesifikasi Maksimal' : 'Max Spec Threshold'}
                      </label>
                      <input
                        type="number"
                        step="any"
                        value={labMaxSpec}
                        onChange={(e) => setLabMaxSpec(parseFloat(e.target.value) || 0)}
                        className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-slate-100 font-mono focus:border-teal-500 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        {language === 'id' ? 'Catatan Pengujian' : 'Test Remarks'}
                      </label>
                      <input
                        type="text"
                        value={labRemarks}
                        onChange={(e) => setLabRemarks(e.target.value)}
                        placeholder="e.g. Centrifuge ASTM D4007"
                        className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-slate-100 focus:border-teal-500 focus:outline-none"
                      />
                    </div>
                  </div>
                </>
              )}

              {activeTab === 'equipment' && (
                <>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        Tag Number *
                      </label>
                      <input
                        type="text"
                        required
                        value={eqTag}
                        onChange={(e) => setEqTag(e.target.value)}
                        placeholder="e.g. P-102A"
                        className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-slate-100 font-mono focus:border-teal-500 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        {language === 'id' ? 'Nama Unit' : 'Equipment Name'}
                      </label>
                      <input
                        type="text"
                        required
                        value={eqName}
                        onChange={(e) => setEqName(e.target.value)}
                        placeholder="e.g. Main Crude Transfer Pump"
                        className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-slate-100 focus:border-teal-500 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        {language === 'id' ? 'Area Lokasi' : 'Location Area'}
                      </label>
                      <input
                        type="text"
                        value={eqArea}
                        onChange={(e) => setEqArea(e.target.value)}
                        className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-slate-100 focus:border-teal-500 focus:outline-none"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      {language === 'id' ? 'Deskripsi Masalah / Indikasi Anomali *' : 'Problem / Anomaly Description *'}
                    </label>
                    <textarea
                      rows={2}
                      required
                      value={eqDesc}
                      onChange={(e) => setEqDesc(e.target.value)}
                      placeholder="e.g. High vibration pada bearing DE dan seal leakage..."
                      className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-slate-100 focus:border-teal-500 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      {language === 'id' ? 'Tindakan yang Telah Dilakukan' : 'Action Taken'}
                    </label>
                    <textarea
                      rows={2}
                      value={eqAction}
                      onChange={(e) => setEqAction(e.target.value)}
                      placeholder="e.g. Top-up barrier fluid dan penjadwalan FFT vibration..."
                      className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-slate-100 focus:border-teal-500 focus:outline-none"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        {language === 'id' ? 'Status Unit' : 'Equipment Status'}
                      </label>
                      <select
                        value={eqStatus}
                        onChange={(e) => setEqStatus(e.target.value as typeof eqStatus)}
                        className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-slate-100 focus:border-teal-500 focus:outline-none"
                      >
                        <option value="Under Observation">Under Observation</option>
                        <option value="Repaired">Repaired</option>
                        <option value="Awaiting Spares">Awaiting Spares</option>
                        <option value="Scheduled Overhaul">Scheduled Overhaul</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        {language === 'id' ? 'Downtime (Jam)' : 'Downtime (Hours)'}
                      </label>
                      <input
                        type="number"
                        step="0.5"
                        value={eqDowntime}
                        onChange={(e) => setEqDowntime(parseFloat(e.target.value) || 0)}
                        className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-slate-100 font-mono focus:border-teal-500 focus:outline-none"
                      />
                    </div>
                  </div>
                </>
              )}

              {activeTab === 'hse' && (
                <>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        {language === 'id' ? 'Tipe Observasi' : 'Observation Type'}
                      </label>
                      <select
                        value={hseType}
                        onChange={(e) => setHseType(e.target.value as typeof hseType)}
                        className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-slate-100 focus:border-teal-500 focus:outline-none"
                      >
                        <option value="Unsafe Condition">Unsafe Condition</option>
                        <option value="Unsafe Act">Unsafe Act</option>
                        <option value="Safe Act">Safe Act (Recognition)</option>
                        <option value="Environmental / Spill">Environmental / Spill</option>
                        <option value="Near Miss">Near Miss</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        {language === 'id' ? 'Tingkat Keparahan (Severity)' : 'Severity'}
                      </label>
                      <select
                        value={hseSeverity}
                        onChange={(e) => setHseSeverity(e.target.value as typeof hseSeverity)}
                        className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-slate-100 focus:border-teal-500 focus:outline-none"
                      >
                        <option value="Low">Low</option>
                        <option value="Medium">Medium</option>
                        <option value="High">High</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        {language === 'id' ? 'Lokasi Observasi' : 'Location'}
                      </label>
                      <input
                        type="text"
                        value={hseLocation}
                        onChange={(e) => setHseLocation(e.target.value)}
                        className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-slate-100 focus:border-teal-500 focus:outline-none"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      {language === 'id' ? 'Deskripsi Temuan Lapangan *' : 'Description of Observation *'}
                    </label>
                    <textarea
                      rows={2}
                      required
                      value={hseDesc}
                      onChange={(e) => setHseDesc(e.target.value)}
                      placeholder="e.g. Drum solvent diletakkan tanpa secondary containment..."
                      className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-slate-100 focus:border-teal-500 focus:outline-none"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        {language === 'id' ? 'Tindakan Seketika (Immediate Action)' : 'Immediate Action Taken'}
                      </label>
                      <input
                        type="text"
                        value={hseImmediate}
                        onChange={(e) => setHseImmediate(e.target.value)}
                        placeholder="e.g. Pasang safety cone dan koordinasi gudang..."
                        className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-slate-100 focus:border-teal-500 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        {language === 'id' ? 'Rekomendasi Pencegahan' : 'Recommendation'}
                      </label>
                      <input
                        type="text"
                        value={hseRecom}
                        onChange={(e) => setHseRecom(e.target.value)}
                        placeholder="e.g. Sediakan spill pallet cadangan..."
                        className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-slate-100 focus:border-teal-500 focus:outline-none"
                      />
                    </div>
                  </div>
                </>
              )}

              {activeTab === 'meeting' && (
                <>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      {language === 'id' ? 'Judul Pertemuan / Rapat *' : 'Meeting Title *'}
                    </label>
                    <input
                      type="text"
                      required
                      value={mtgTitle}
                      onChange={(e) => setMtgTitle(e.target.value)}
                      placeholder="e.g. Daily Operations Coordination & Pigging Preparation"
                      className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-slate-100 focus:border-teal-500 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      {language === 'id' ? 'Daftar Peserta (Attendees)' : 'Attendees'}
                    </label>
                    <input
                      type="text"
                      value={mtgAttendees}
                      onChange={(e) => setMtgAttendees(e.target.value)}
                      className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-slate-100 focus:border-teal-500 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      {language === 'id' ? 'Poin Diskusi Kunci *' : 'Key Discussions *'}
                    </label>
                    <textarea
                      rows={2}
                      required
                      value={mtgDiscussions}
                      onChange={(e) => setMtgDiscussions(e.target.value)}
                      placeholder="e.g. Pembahasan target produksi harian, review vibrasi pompa..."
                      className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-slate-100 focus:border-teal-500 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      {language === 'id' ? 'Keputusan yang Diambil (Decisions Made) *' : 'Decisions Made *'}
                    </label>
                    <textarea
                      rows={2}
                      required
                      value={mtgDecisions}
                      onChange={(e) => setMtgDecisions(e.target.value)}
                      placeholder="e.g. Disepakati trial demulsifier dimulai hari Senin..."
                      className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-slate-100 focus:border-teal-500 focus:outline-none"
                    />
                  </div>
                </>
              )}

              {/* Form Action Buttons */}
              <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  onClick={closeQuickAdd}
                  className="rounded-lg border border-slate-200 dark:border-slate-700 px-4 py-2 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                >
                  {language === 'id' ? 'Batal' : 'Cancel'}
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="flex items-center gap-1.5 rounded-lg bg-teal-600 px-5 py-2 text-xs font-semibold text-white hover:bg-teal-500 disabled:opacity-50 transition-colors shadow-sm"
                >
                  {isSubmitting ? (
                    <span>{language === 'id' ? 'Menyimpan...' : 'Saving...'}</span>
                  ) : (
                    <span>{language === 'id' ? 'Simpan Catatan' : 'Save Record'}</span>
                  )}
                </button>
              </div>
            </>
          )}
        </form>
      </div>
    </div>
  );
};
