import React, { useState } from 'react';
import { Plus, Trash2, X, CheckCircle2 } from 'lucide-react';
import { SamplingPointGroup, PointParameter, LabMonitoringCategory } from '../../types';
import { useApp } from '../../context/AppContext';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  pointToEdit?: SamplingPointGroup | null;
  onSaved: () => void;
}

export const PointSamplingEditModal: React.FC<Props> = ({
  isOpen,
  onClose,
  pointToEdit,
  onSaved,
}) => {
  const { language, userProfile, saveSamplingPoint } = useApp();

  const todayStr = new Date().toISOString().split('T')[0];
  const nowTime = new Date().toTimeString().slice(0, 5);

  const [samplingPoint, setSamplingPoint] = useState(
    pointToEdit?.samplingPoint || 'Wellhead Sampling Point'
  );
  const [wellOrUnit, setWellOrUnit] = useState(pointToEdit?.wellOrUnit || 'Well TB-04');
  const [sampleDate, setSampleDate] = useState(pointToEdit?.sampleDate || todayStr);
  const [sampleTime, setSampleTime] = useState(pointToEdit?.sampleTime || nowTime);
  const [category, setCategory] = useState<LabMonitoringCategory>(
    pointToEdit?.category || 'Liquid'
  );
  const [shift, setShift] = useState<'Day Shift' | 'Night Shift'>(
    pointToEdit?.shift || 'Day Shift'
  );
  const [remarks, setRemarks] = useState(pointToEdit?.remarks || '');
  const [testedBy, setTestedBy] = useState(
    pointToEdit?.testedBy || userProfile?.name || 'Aplik Sumas Arifin'
  );

  const [parameters, setParameters] = useState<PointParameter[]>(
    pointToEdit?.parameters && pointToEdit.parameters.length > 0
      ? pointToEdit.parameters
      : [
          { name: 'Water Cut (BS&W)', value: 3.2, unit: '%', maxSpec: 5.0, status: 'In Spec' },
          { name: 'Salinity (NaCl)', value: 12500, unit: 'ppm', maxSpec: 20000, status: 'In Spec' },
          { name: 'pH', value: 7.2, unit: 'pH', minSpec: 6.5, maxSpec: 8.5, status: 'In Spec' },
        ]
  );

  if (!isOpen) return null;

  const handleParamChange = (index: number, field: keyof PointParameter, val: unknown) => {
    setParameters((prev) => {
      const next = [...prev];
      next[index] = { ...next[index], [field]: val };

      const p = next[index];
      if (p.notAnalyzed || p.value === null || p.value === undefined) {
        p.status = 'Not Analyzed';
      } else {
        const numVal = Number(p.value);
        let isOutOfSpec = false;
        if (p.maxSpec !== undefined && numVal > p.maxSpec) isOutOfSpec = true;
        if (p.minSpec !== undefined && numVal < p.minSpec) isOutOfSpec = true;
        p.status = isOutOfSpec ? 'Out of Spec' : 'In Spec';
      }

      return next;
    });
  };

  const addParamRow = () => {
    setParameters((prev) => [
      ...prev,
      {
        name: 'Parameter Baru',
        method: '',
        value: 0,
        unit: 'ppm',
        status: 'In Spec',
      },
    ]);
  };

  const removeParamRow = (idx: number) => {
    setParameters((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!samplingPoint.trim() || !wellOrUnit.trim() || parameters.length === 0) return;

    const isAnyOutOfSpec = parameters.some((p) => p.status === 'Out of Spec');
    const hasNotAnalyzed = parameters.some((p) => p.notAnalyzed || p.status === 'Not Analyzed');
    const id = pointToEdit?.id || `SP-${Date.now().toString(36).toUpperCase()}`;

    const newGroup: SamplingPointGroup = {
      id,
      jobType: pointToEdit?.jobType || 'Daily Routine',
      sampleId: pointToEdit?.sampleId,
      samplingPoint: samplingPoint.trim(),
      wellOrUnit: wellOrUnit.trim(),
      sampleDate,
      sampleTime,
      category,
      testedBy,
      shift,
      parameters,
      overallStatus: isAnyOutOfSpec ? 'Out of Spec' : hasNotAnalyzed ? 'Partial' : 'In Spec',
      remarks,
      createdAt: pointToEdit?.createdAt || new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    await saveSamplingPoint(newGroup);
    onSaved();
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-sm overflow-y-auto">
      <div className="relative w-full max-w-2xl rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl my-8 overflow-hidden">
        <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 px-6 py-4 bg-slate-50 dark:bg-slate-950/50">
          <div>
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              {pointToEdit
                ? (language === 'id' ? 'Edit Point Sampling' : 'Edit Sampling Point')
                : (language === 'id' ? 'Tambah Point Sampling Baru' : 'Add New Sampling Point')}
            </h3>
            <p className="text-xs text-slate-500">
              {language === 'id'
                ? 'Catat titik sampling spesifik dan ukur seluruh parameter fluida yang terkait.'
                : 'Define sampling point and record all fluid metrics measured at this location.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                {language === 'id' ? 'Titik Sampling (Point Name) *' : 'Sampling Point Name *'}
              </label>
              <input
                type="text"
                required
                value={samplingPoint}
                onChange={(e) => setSamplingPoint(e.target.value)}
                placeholder="e.g. Wellhead Sampling Point, Separator Water Outlet"
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-slate-100 focus:border-teal-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                {language === 'id' ? 'Sumur / Unit Fasilitas *' : 'Well / Unit *'}
              </label>
              <input
                type="text"
                required
                value={wellOrUnit}
                onChange={(e) => setWellOrUnit(e.target.value)}
                placeholder="e.g. Well TB-04, Separator V-101"
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-slate-100 focus:border-teal-500 focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Tanggal Ambil Sampel
              </label>
              <input
                type="date"
                required
                value={sampleDate}
                onChange={(e) => setSampleDate(e.target.value)}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-slate-100 font-mono focus:border-teal-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Waktu Ambil
              </label>
              <input
                type="time"
                required
                value={sampleTime}
                onChange={(e) => setSampleTime(e.target.value)}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-slate-100 font-mono focus:border-teal-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Kategori
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as LabMonitoringCategory)}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-slate-100 focus:border-teal-500 focus:outline-none"
              >
                <option value="Liquid">Liquid (BS&W, OIW, Salinity)</option>
                <option value="Chemical">Chemical (Dosing, Inhibitor)</option>
                <option value="Gas">Gas & H2S/CO2</option>
                <option value="WellTest">Well Test (BFPD/BOPD)</option>
              </select>
            </div>
          </div>

          {/* Parameters Section */}
          <div className="pt-2">
            <div className="flex items-center justify-between mb-2">
              <label className="text-xs font-bold text-slate-900 dark:text-white">
                {language === 'id'
                  ? 'Daftar Parameter di Titik Sampling Ini'
                  : 'Measured Parameters at This Point'}
              </label>
              <button
                type="button"
                onClick={addParamRow}
                className="inline-flex items-center gap-1 rounded bg-teal-50 dark:bg-teal-950/40 px-2.5 py-1 text-xs font-semibold text-teal-600 dark:text-teal-400 hover:bg-teal-100 dark:hover:bg-teal-900/40"
              >
                <Plus className="h-3.5 w-3.5" />
                Tambah Parameter
              </button>
            </div>

            <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
              {parameters.map((p, idx) => (
                <div
                  key={idx}
                  className="grid grid-cols-12 gap-2 items-center rounded-lg border border-slate-200 dark:border-slate-800 p-2 bg-slate-50/50 dark:bg-slate-950/40 text-xs"
                >
                  <div className="col-span-5">
                    <input
                      type="text"
                      required
                      value={p.name}
                      onChange={(e) => handleParamChange(idx, 'name', e.target.value)}
                      placeholder="Nama parameter (mis: BS&W)"
                      className="w-full rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2 py-1 text-xs text-slate-900 dark:text-slate-100"
                    />
                  </div>
                  <div className="col-span-2">
                    <input
                      type="number"
                      step="any"
                      required={!p.notAnalyzed}
                      value={p.value ?? ''}
                      onChange={(e) =>
                        handleParamChange(idx, 'value', e.target.value === '' ? null : parseFloat(e.target.value))
                      }
                      placeholder="Nilai"
                      className="w-full rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2 py-1 text-xs font-mono font-bold text-slate-900 dark:text-slate-100"
                    />
                  </div>
                  <div className="col-span-2">
                    <input
                      type="text"
                      value={p.unit}
                      onChange={(e) => handleParamChange(idx, 'unit', e.target.value)}
                      placeholder="Satuan"
                      className="w-full rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2 py-1 text-xs text-slate-700 dark:text-slate-300 font-mono"
                    />
                  </div>
                  <div className="col-span-2">
                    <input
                      type="number"
                      step="any"
                      value={p.maxSpec ?? ''}
                      onChange={(e) =>
                        handleParamChange(
                          idx,
                          'maxSpec',
                          e.target.value ? parseFloat(e.target.value) : undefined
                        )
                      }
                      placeholder="Max Spec"
                      className="w-full rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2 py-1 text-xs text-slate-500 font-mono"
                    />
                  </div>
                  <div className="col-span-1 text-right">
                    <button
                      type="button"
                      disabled={parameters.length <= 1}
                      onClick={() => removeParamRow(idx)}
                      className="text-slate-400 hover:text-rose-500 disabled:opacity-30"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Petugas / Analis
              </label>
              <input
                type="text"
                value={testedBy}
                onChange={(e) => setTestedBy(e.target.value)}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Shift
              </label>
              <select
                value={shift}
                onChange={(e) => setShift(e.target.value as 'Day Shift' | 'Night Shift')}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
              >
                <option value="Day Shift">Day Shift (07:00 - 19:00)</option>
                <option value="Night Shift">Night Shift (19:00 - 07:00)</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Catatan / Metodologi
            </label>
            <input
              type="text"
              value={remarks}
              onChange={(e) => setRemarks(e.target.value)}
              placeholder="e.g. Centrifuge ASTM D4007, kondisi normal"
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-4 border-t border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-200 dark:border-slate-700 px-4 py-2 text-xs font-semibold text-slate-700 dark:text-slate-300"
            >
              {language === 'id' ? 'Batal' : 'Cancel'}
            </button>
            <button
              type="submit"
              className="flex items-center gap-1.5 rounded-lg bg-teal-600 px-5 py-2 text-xs font-bold text-white hover:bg-teal-500 shadow-md transition-colors"
            >
              <CheckCircle2 className="h-4 w-4" />
              <span>{language === 'id' ? 'Simpan Point Sampling' : 'Save Sampling Point'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
