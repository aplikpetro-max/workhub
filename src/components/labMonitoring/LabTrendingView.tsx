import React, { useMemo, useState, useEffect, useRef } from 'react';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Legend,
  ReferenceLine,
} from 'recharts';
import {
  TrendingUp,
  Download,
  FileSpreadsheet,
  Search,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  Check,
  X,
  AlertTriangle,
  Filter,
  Edit2,
  RotateCcw,
} from 'lucide-react';
import * as XLSX from 'xlsx';
import { useApp } from '../../context/AppContext';
import { LabJobType } from '../../types';
import {
  buildUnifiedTrendRows,
  getTodayLocalYMD,
  offsetLocalYMD,
  UnifiedLabTrendRow,
} from './labHelpers';

const SERIES_COLORS = [
  '#0d9488', // Teal 600
  '#2563eb', // Blue 600
  '#d97706', // Amber 600
  '#e11d48', // Rose 600
  '#7c3aed', // Violet 600
  '#059669', // Emerald 600
  '#0284c7', // Sky 600
  '#ea580c', // Orange 600
];

type SortField = 'date' | 'samplingPoint' | 'value';
type SortDir = 'asc' | 'desc';
type DateAxisMode = 'sampling' | 'analysis';

interface ChartTooltipMeta {
  seriesKey: string;
  samplingPoint: string;
  sampleDate: string;
  sampleTime: string;
  analysisDate: string;
  analysisTime: string;
  sampleId: string;
  sampleTypeDisplay: string;
  parameterName: string;
  value: number;
  unit: string;
  method: string;
  jobType: LabJobType;
  testedBy: string;
  status: string;
}

interface SeriesConfig {
  key: string;
  parameterName: string;
  unit: string;
  color: string;
  yAxisId: 'left' | 'right';
}

interface SpecReferenceLine {
  id: string;
  parameterName: string;
  boundType: 'min' | 'max';
  value: number;
  unit: string;
  label: string;
  color: string;
  yAxisId: 'left' | 'right';
}

function computeAxisDomain(
  values: number[],
  specValues: number[]
): [number, number] | ['auto', 'auto'] {
  const combined = [...values, ...specValues].filter((v) => Number.isFinite(v));
  if (combined.length === 0) return ['auto', 'auto'];
  const minVal = Math.min(...combined);
  const maxVal = Math.max(...combined);
  const span = maxVal - minVal;
  const pad = span > 0 ? span * 0.14 : Math.max(Math.abs(maxVal) * 0.1, 1);
  const lower = Number((minVal - pad).toFixed(2));
  const upper = Number((maxVal + pad).toFixed(2));
  return [minVal >= 0 && lower < 0 ? 0 : lower, upper];
}

interface MultiSelectDropdownProps {
  label: string;
  placeholder: string;
  searchPlaceholder: string;
  emptyText: string;
  options: string[];
  selected: string[];
  onToggle: (value: string) => void;
  onSelectAll: () => void;
  onClear: () => void;
  colorByOption?: (value: string, selectedIdx: number) => string | undefined;
}

const CompactMultiSelect: React.FC<MultiSelectDropdownProps> = ({
  label,
  placeholder,
  searchPlaceholder,
  emptyText,
  options,
  selected,
  onToggle,
  onSelectAll,
  onClear,
  colorByOption,
}) => {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const wrapperRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const handleOutside = (e: MouseEvent) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleKey);
    };
  }, [open]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return options;
    return options.filter((opt) => opt.toLowerCase().includes(q));
  }, [options, query]);

  const summaryText =
    selected.length === 0
      ? placeholder
      : selected.length === 1
      ? selected[0]
      : `${selected.length} dipilih · ${selected.slice(0, 2).join(', ')}${
          selected.length > 2 ? ` +${selected.length - 2}` : ''
        }`;

  return (
    <div ref={wrapperRef} className="relative">
      <div className="flex items-center justify-between mb-1">
        <label className="text-[11px] font-semibold text-slate-700 dark:text-slate-300">
          {label}
        </label>
        <span className="text-[10px] font-medium text-slate-400">
          {selected.length}/{options.length} terdaftar
        </span>
      </div>

      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        title={selected.join(', ') || placeholder}
        className={`w-full flex items-center justify-between gap-2 rounded-lg border px-3 py-2 text-xs text-left transition-colors ${
          open
            ? 'border-teal-500 ring-2 ring-teal-500/15 bg-white dark:bg-slate-900'
            : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:border-slate-300 dark:hover:border-slate-600'
        }`}
      >
        <span
          className={`truncate ${
            selected.length === 0
              ? 'text-slate-400'
              : 'text-slate-900 dark:text-slate-100 font-medium'
          }`}
        >
          {summaryText}
        </span>
        <div className="flex items-center gap-1 shrink-0">
          {selected.length > 0 && (
            <span
              role="button"
              tabIndex={0}
              aria-label={`Kosongkan ${label}`}
              onClick={(e) => {
                e.stopPropagation();
                onClear();
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  e.stopPropagation();
                  onClear();
                }
              }}
              className="rounded p-0.5 text-slate-400 hover:text-rose-500 hover:bg-slate-200/70 dark:hover:bg-slate-700"
            >
              <X className="h-3.5 w-3.5" />
            </span>
          )}
          <ChevronDown
            className={`h-4 w-4 text-slate-400 transition-transform ${open ? 'rotate-180' : ''}`}
          />
        </div>
      </button>

      {open && (
        <div className="absolute z-40 mt-1.5 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-lg overflow-hidden">
          <div className="p-2 border-b border-slate-100 dark:border-slate-800 space-y-2">
            <div className="relative">
              <Search className="h-3.5 w-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                autoFocus
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={searchPlaceholder}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 pl-8 pr-2.5 py-1.5 text-xs text-slate-800 dark:text-slate-100 focus:border-teal-500 focus:outline-none"
              />
            </div>
            <div className="flex items-center justify-between text-[11px] px-0.5">
              <span className="text-slate-400">{filtered.length} opsi</span>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={onSelectAll}
                  className="font-semibold text-teal-600 dark:text-teal-400 hover:underline"
                >
                  Pilih Semua
                </button>
                <button
                  type="button"
                  onClick={onClear}
                  className="font-medium text-slate-500 hover:text-slate-700 dark:hover:text-slate-300 hover:underline"
                >
                  Kosongkan
                </button>
              </div>
            </div>
          </div>

          <div className="max-h-60 overflow-y-auto p-1.5 space-y-0.5">
            {filtered.length === 0 ? (
              <div className="px-3 py-4 text-center text-xs text-slate-400 italic">
                {emptyText}
              </div>
            ) : (
              filtered.map((item) => {
                const idx = selected.indexOf(item);
                const checked = idx >= 0;
                const swatch = checked && colorByOption ? colorByOption(item, idx) : undefined;
                return (
                  <button
                    key={item}
                    type="button"
                    onClick={() => onToggle(item)}
                    className={`w-full flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs text-left transition-colors ${
                      checked
                        ? 'bg-teal-500/10 text-slate-900 dark:text-white font-semibold'
                        : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    <span
                      className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border ${
                        checked
                          ? swatch
                            ? 'border-transparent text-white'
                            : 'border-transparent bg-teal-600 text-white'
                          : 'border-slate-300 dark:border-slate-600'
                      }`}
                      style={swatch ? { backgroundColor: swatch } : undefined}
                    >
                      {checked && <Check className="h-3 w-3" />}
                    </span>
                    <span className="truncate">{item}</span>
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export const LabTrendingView: React.FC = () => {
  const { samplingPoints, labTemplates } = useApp();

  // Only include registered samplingPoints records (exclude orphaned unlinked legacy labRecords)
  const allTrendRows = useMemo(
    () => buildUnifiedTrendRows(samplingPoints, []),
    [samplingPoints]
  );

  // Unique registered Sampling Points & Parameters derived strictly from registered records
  const registeredPointNames = useMemo(() => {
    const s = new Set<string>();
    labTemplates.forEach((tpl) => {
      if (tpl.samplingPoint?.trim()) s.add(tpl.samplingPoint.trim().toLowerCase());
    });
    samplingPoints.forEach((sp) => {
      if (sp.samplingPoint?.trim()) s.add(sp.samplingPoint.trim().toLowerCase());
    });
    return s;
  }, [labTemplates, samplingPoints]);

  const allSamplingPoints = useMemo(() => {
    const s = new Set<string>();
    allTrendRows.forEach((r) => {
      if (registeredPointNames.has(r.samplingPoint.trim().toLowerCase())) {
        s.add(r.samplingPoint);
      }
    });
    return Array.from(s).sort((a, b) => a.localeCompare(b));
  }, [allTrendRows, registeredPointNames]);

  const allParameters = useMemo(() => {
    const s = new Set<string>();
    allTrendRows.forEach((r) => {
      if (r.parameterName?.trim()) s.add(r.parameterName);
    });
    return Array.from(s).sort((a, b) => a.localeCompare(b));
  }, [allTrendRows]);

  const allMethods = useMemo(() => {
    const s = new Set<string>();
    allTrendRows.forEach((r) => {
      if (r.method && r.method !== '-') s.add(r.method);
    });
    return Array.from(s).sort((a, b) => a.localeCompare(b));
  }, [allTrendRows]);

  const allSampleTypes = useMemo(() => {
    const s = new Set<string>();
    allTrendRows.forEach((r) => {
      if (r.sampleTypeDisplay?.trim()) s.add(r.sampleTypeDisplay);
    });
    return Array.from(s).sort((a, b) => a.localeCompare(b));
  }, [allTrendRows]);

  // Date Axis Mode (defaults to Sampling Date, optional Analysis Date)
  const [dateAxisMode, setDateAxisMode] = useState<DateAxisMode>('sampling');

  const getRowDate = (r: UnifiedLabTrendRow, mode: DateAxisMode = dateAxisMode) =>
    mode === 'analysis' ? r.analysisDate : r.sampleDate;

  // Date bounds across database for active date axis
  const dbDateBounds = useMemo(() => {
    if (allTrendRows.length === 0) {
      const today = getTodayLocalYMD();
      return { min: offsetLocalYMD(-30), max: today };
    }
    const dates = allTrendRows
      .map((r) => (dateAxisMode === 'analysis' ? r.analysisDate : r.sampleDate))
      .sort();
    return { min: dates[0], max: dates[dates.length - 1] };
  }, [allTrendRows, dateAxisMode]);

  // Multi-select Filter states
  const [selectedSamplingPoints, setSelectedSamplingPoints] = useState<string[]>([]);
  const [hasInitializedPoints, setHasInitializedPoints] = useState<boolean>(false);

  const [selectedParameters, setSelectedParameters] = useState<string[]>([]);
  const [hasInitializedParams, setHasInitializedParams] = useState<boolean>(false);

  const [startDate, setStartDate] = useState<string>(dbDateBounds.min);
  const [endDate, setEndDate] = useState<string>(dbDateBounds.max);
  const [hasInitializedDates, setHasInitializedDates] = useState<boolean>(false);
  const [jobTypeFilter, setJobTypeFilter] = useState<'ALL' | LabJobType>('ALL');
  const [sampleTypeFilter, setSampleTypeFilter] = useState<string>('ALL');
  const [methodFilter, setMethodFilter] = useState<string>('ALL');
  const [selectedUnit, setSelectedUnit] = useState<string>('ALL');

  // Table states
  const [tableSearch, setTableSearch] = useState<string>('');
  const [sortField, setSortField] = useState<SortField>('date');
  const [sortDir, setSortDir] = useState<SortDir>('desc');
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [pageSize, setPageSize] = useState<number>(10);

  // Initialize default parameter & sampling point once registered data loads
  useEffect(() => {
    if (!hasInitializedParams && allParameters.length > 0) {
      const preferred =
        allParameters.find((p) => p.toLowerCase().includes('water cut')) || allParameters[0];
      setSelectedParameters([preferred]);
      setHasInitializedParams(true);
    }
  }, [hasInitializedParams, allParameters]);

  useEffect(() => {
    if (!hasInitializedPoints && allSamplingPoints.length > 0) {
      const initialParam =
        allParameters.find((p) => p.toLowerCase().includes('water cut')) || allParameters[0];
      const matchingPoints = allTrendRows
        .filter((r) => !initialParam || r.parameterName === initialParam)
        .map((r) => r.samplingPoint);
      const uniqueMatched = Array.from(new Set(matchingPoints));
      if (uniqueMatched.length > 0) {
        setSelectedSamplingPoints(uniqueMatched.slice(0, 3));
      } else {
        setSelectedSamplingPoints([allSamplingPoints[0]]);
      }
      setHasInitializedPoints(true);
    }
  }, [hasInitializedPoints, allSamplingPoints, allParameters, allTrendRows]);

  // Keep selections valid if records are deleted
  useEffect(() => {
    setSelectedParameters((prev) => {
      const next = prev.filter((p) => allParameters.includes(p));
      return next.length === prev.length ? prev : next;
    });
  }, [allParameters]);

  useEffect(() => {
    setSelectedSamplingPoints((prev) => {
      const next = prev.filter((sp) => allSamplingPoints.includes(sp));
      return next.length === prev.length ? prev : next;
    });
  }, [allSamplingPoints]);

  useEffect(() => {
    if (!hasInitializedDates && allTrendRows.length > 0) {
      setStartDate(dbDateBounds.min);
      setEndDate(dbDateBounds.max);
      setHasInitializedDates(true);
    }
  }, [hasInitializedDates, allTrendRows.length, dbDateBounds]);

  const handleDateAxisModeChange = (mode: DateAxisMode) => {
    setDateAxisMode(mode);
    if (allTrendRows.length > 0) {
      const dates = allTrendRows.map((r) => getRowDate(r, mode)).sort();
      setStartDate(dates[0]);
      setEndDate(dates[dates.length - 1]);
    }
    setCurrentPage(1);
  };

  // Toggle sampling point selection
  const toggleSamplingPoint = (sp: string) => {
    setSelectedSamplingPoints((prev) =>
      prev.includes(sp) ? prev.filter((item) => item !== sp) : [...prev, sp]
    );
    setCurrentPage(1);
  };

  // Toggle parameter selection
  const toggleParameter = (param: string) => {
    setSelectedParameters((prev) =>
      prev.includes(param) ? prev.filter((item) => item !== param) : [...prev, param]
    );
    setCurrentPage(1);
  };

  // Filtered rows (before optional unit filter)
  const preUnitFilteredRows = useMemo(() => {
    return allTrendRows.filter((r) => {
      if (selectedParameters.length === 0 || !selectedParameters.includes(r.parameterName)) {
        return false;
      }
      if (
        selectedSamplingPoints.length === 0 ||
        !selectedSamplingPoints.includes(r.samplingPoint)
      ) {
        return false;
      }
      const activeDate = dateAxisMode === 'analysis' ? r.analysisDate : r.sampleDate;
      if (startDate && activeDate < startDate) return false;
      if (endDate && activeDate > endDate) return false;
      if (jobTypeFilter !== 'ALL' && r.jobType !== jobTypeFilter) return false;
      if (sampleTypeFilter !== 'ALL' && r.sampleTypeDisplay !== sampleTypeFilter) return false;
      if (methodFilter !== 'ALL' && r.method !== methodFilter) return false;
      return true;
    });
  }, [
    allTrendRows,
    selectedParameters,
    selectedSamplingPoints,
    dateAxisMode,
    startDate,
    endDate,
    jobTypeFilter,
    sampleTypeFilter,
    methodFilter,
  ]);

  // Distinct units present across currently selected parameters & points
  const distinctUnits = useMemo(() => {
    const s = new Set<string>();
    preUnitFilteredRows.forEach((r) => {
      if (r.unit) s.add(r.unit);
    });
    return Array.from(s);
  }, [preUnitFilteredRows]);

  // Reset unit filter to 'ALL' if selectedUnit disappears from active dataset
  useEffect(() => {
    if (selectedUnit !== 'ALL' && !distinctUnits.includes(selectedUnit)) {
      setSelectedUnit('ALL');
    }
  }, [distinctUnits, selectedUnit]);

  const filteredRows = useMemo(() => {
    if (selectedUnit === 'ALL') {
      return preUnitFilteredRows;
    }
    return preUnitFilteredRows.filter((r) => r.unit === selectedUnit);
  }, [preUnitFilteredRows, selectedUnit]);

  // Determine whether dual Y-axis should be used (2 distinct units while viewing ALL)
  const useDualYAxis = selectedUnit === 'ALL' && distinctUnits.length === 2;

  const activeUnitLabel = useMemo(() => {
    if (selectedUnit !== 'ALL') return selectedUnit;
    if (distinctUnits.length === 1) return distinctUnits[0];
    if (distinctUnits.length > 1) return distinctUnits.join(' / ');
    return '';
  }, [distinctUnits, selectedUnit]);

  // Summary KPI stats (Latest, Average, Min/Max, Out of Spec, Warnings)
  const trendSummaryStats = useMemo(() => {
    if (filteredRows.length === 0) return null;
    const chrono = [...filteredRows].sort((a, b) => {
      const da =
        dateAxisMode === 'analysis'
          ? `${a.analysisDate}T${a.analysisTime}`
          : `${a.sampleDate}T${a.sampleTime}`;
      const db =
        dateAxisMode === 'analysis'
          ? `${b.analysisDate}T${b.analysisTime}`
          : `${b.sampleDate}T${b.sampleTime}`;
      return da.localeCompare(db);
    });
    const vals = chrono.map((r) => r.value);
    const sameUnit = distinctUnits.length === 1 || selectedUnit !== 'ALL';
    const unit = selectedUnit !== 'ALL' ? selectedUnit : distinctUnits.length === 1 ? distinctUnits[0] : '';
    const sum = vals.reduce((a, b) => a + b, 0);
    return {
      count: vals.length,
      sameUnit,
      unit,
      latest: vals[vals.length - 1],
      avg: sum / vals.length,
      min: Math.min(...vals),
      max: Math.max(...vals),
      oos: chrono.filter((r) => r.status === 'Out of Spec').length,
      warn: chrono.filter((r) => r.status === 'Warning').length,
    };
  }, [filteredRows, dateAxisMode, distinctUnits, selectedUnit]);

  // Build Recharts multi-series dataset (supports multiple sampling points AND multiple parameters)
  const { chartData, seriesConfigs, specLines, leftDomain, rightDomain } = useMemo(() => {
    const chrono = [...filteredRows].sort((a, b) => {
      const da =
        dateAxisMode === 'analysis'
          ? `${a.analysisDate}T${a.analysisTime}`
          : `${a.sampleDate}T${a.sampleTime}`;
      const db =
        dateAxisMode === 'analysis'
          ? `${b.analysisDate}T${b.analysisTime}`
          : `${b.sampleDate}T${b.sampleTime}`;
      return da.localeCompare(db);
    });

    if (chrono.length === 0) {
      return {
        chartData: [],
        seriesConfigs: [] as SeriesConfig[],
        specLines: [] as SpecReferenceLine[],
        leftDomain: ['auto', 'auto'] as ['auto', 'auto'],
        rightDomain: ['auto', 'auto'] as ['auto', 'auto'],
      };
    }

    const activePointSet = new Set(chrono.map((r) => r.samplingPoint));
    const activeParamSet = new Set(chrono.map((r) => r.parameterName));
    const singleParamMode = activeParamSet.size === 1;
    const singlePointMode = activePointSet.size === 1;

    const getSeriesKey = (r: UnifiedLabTrendRow) => {
      if (singleParamMode) return r.samplingPoint;
      if (singlePointMode) return r.parameterName;
      return `${r.samplingPoint} — ${r.parameterName}`;
    };

    const countPerSeriesDate = new Map<string, number>();
    let hasMultipleSameDay = false;
    for (const r of chrono) {
      const d = dateAxisMode === 'analysis' ? r.analysisDate : r.sampleDate;
      const sk = getSeriesKey(r);
      const k = `${sk}__${d}`;
      const nextCount = (countPerSeriesDate.get(k) || 0) + 1;
      countPerSeriesDate.set(k, nextCount);
      if (nextCount > 1) hasMultipleSameDay = true;
    }

    const bucketMap = new Map<
      string,
      {
        xLabel: string;
        sortKey: string;
        values: Record<string, number>;
        meta: Record<string, ChartTooltipMeta>;
      }
    >();

    const seriesUnitMap = new Map<string, string>();
    const seriesParamMap = new Map<string, string>();

    chrono.forEach((r) => {
      const activeDate = dateAxisMode === 'analysis' ? r.analysisDate : r.sampleDate;
      const activeTime = dateAxisMode === 'analysis' ? r.analysisTime : r.sampleTime;
      const bucketKey = hasMultipleSameDay ? `${activeDate} ${activeTime}` : activeDate;
      const seriesKey = getSeriesKey(r);

      if (!seriesUnitMap.has(seriesKey)) {
        seriesUnitMap.set(seriesKey, r.unit || '');
        seriesParamMap.set(seriesKey, r.parameterName);
      }

      if (!bucketMap.has(bucketKey)) {
        bucketMap.set(bucketKey, {
          xLabel: bucketKey,
          sortKey: `${activeDate}T${activeTime}`,
          values: {},
          meta: {},
        });
      }

      const bucket = bucketMap.get(bucketKey)!;
      bucket.values[seriesKey] = r.value;
      bucket.meta[seriesKey] = {
        seriesKey,
        samplingPoint: r.samplingPoint,
        sampleDate: r.sampleDate,
        sampleTime: r.sampleTime,
        analysisDate: r.analysisDate,
        analysisTime: r.analysisTime,
        sampleId: r.sampleId,
        sampleTypeDisplay: r.sampleTypeDisplay,
        parameterName: r.parameterName,
        value: r.value,
        unit: r.unit,
        method: r.method,
        jobType: r.jobType,
        testedBy: r.testedBy,
        status: r.status,
      };
    });

    const formatted = Array.from(bucketMap.values())
      .sort((a, b) => a.sortKey.localeCompare(b.sortKey))
      .map((b) => {
        const flat: Record<string, unknown> = {
          xLabel: b.xLabel,
          __meta: b.meta,
        };
        Object.entries(b.values).forEach(([sk, val]) => {
          flat[sk] = val;
        });
        return flat;
      });

    const configs: SeriesConfig[] = Array.from(seriesUnitMap.entries()).map(
      ([key, unit], idx) => ({
        key,
        parameterName: seriesParamMap.get(key) || key,
        unit,
        color: SERIES_COLORS[idx % SERIES_COLORS.length],
        yAxisId: useDualYAxis && unit === distinctUnits[1] ? 'right' : 'left',
      })
    );

    // Collect minSpec & maxSpec for each active parameter (scanning newest -> oldest)
    const paramSpecMap = new Map<
      string,
      { minSpec?: number; maxSpec?: number; unit: string }
    >();
    for (let i = chrono.length - 1; i >= 0; i--) {
      const r = chrono[i];
      const existing = paramSpecMap.get(r.parameterName) || { unit: r.unit || '' };
      if (
        existing.minSpec === undefined &&
        r.minSpec !== undefined &&
        !Number.isNaN(Number(r.minSpec))
      ) {
        existing.minSpec = Number(r.minSpec);
      }
      if (
        existing.maxSpec === undefined &&
        r.maxSpec !== undefined &&
        !Number.isNaN(Number(r.maxSpec))
      ) {
        existing.maxSpec = Number(r.maxSpec);
      }
      paramSpecMap.set(r.parameterName, existing);
    }

    // Fallback to sibling records or saved templates on selected sampling point(s)
    paramSpecMap.forEach((info, paramName) => {
      if (info.minSpec !== undefined && info.maxSpec !== undefined) return;
      const matchingSibling = allTrendRows.find(
        (r) =>
          r.parameterName === paramName &&
          activePointSet.has(r.samplingPoint) &&
          (r.minSpec !== undefined || r.maxSpec !== undefined)
      );
      if (matchingSibling) {
        if (info.minSpec === undefined && matchingSibling.minSpec !== undefined) {
          info.minSpec = Number(matchingSibling.minSpec);
        }
        if (info.maxSpec === undefined && matchingSibling.maxSpec !== undefined) {
          info.maxSpec = Number(matchingSibling.maxSpec);
        }
      }
      if (info.minSpec === undefined || info.maxSpec === undefined) {
        const lowerActivePoints = new Set(
          Array.from(activePointSet).map((p) => p.trim().toLowerCase())
        );
        for (const tpl of labTemplates) {
          if (!lowerActivePoints.has(tpl.samplingPoint.trim().toLowerCase())) continue;
          const tplParam = tpl.parameters.find(
            (tp) => tp.name.trim().toLowerCase() === paramName.trim().toLowerCase()
          );
          if (tplParam) {
            if (info.minSpec === undefined && tplParam.minSpec !== undefined) {
              info.minSpec = Number(tplParam.minSpec);
            }
            if (info.maxSpec === undefined && tplParam.maxSpec !== undefined) {
              info.maxSpec = Number(tplParam.maxSpec);
            }
          }
        }
      }
    });

    const specLines: SpecReferenceLine[] = [];
    const paramList = Array.from(paramSpecMap.entries());
    paramList.forEach(([paramName, info]) => {
      const matchedSeries = configs.find((c) => c.parameterName === paramName);
      const yAxisId: 'left' | 'right' =
        matchedSeries?.yAxisId ||
        (useDualYAxis && info.unit === distinctUnits[1] ? 'right' : 'left');
      const unitSuffix = info.unit && info.unit !== '-' ? ` ${info.unit}` : '';
      const paramPrefix = paramList.length > 1 ? `${paramName} ` : '';
      const baseSeriesColor = matchedSeries?.color;

      if (info.minSpec !== undefined) {
        specLines.push({
          id: `min-${paramName}`,
          parameterName: paramName,
          boundType: 'min',
          value: info.minSpec,
          unit: info.unit,
          label: `Min ${paramPrefix}(${info.minSpec}${unitSuffix})`,
          color: paramList.length === 1 ? '#f59e0b' : baseSeriesColor || '#f59e0b',
          yAxisId,
        });
      }
      if (info.maxSpec !== undefined) {
        specLines.push({
          id: `max-${paramName}`,
          parameterName: paramName,
          boundType: 'max',
          value: info.maxSpec,
          unit: info.unit,
          label: `Max ${paramPrefix}(${info.maxSpec}${unitSuffix})`,
          color: paramList.length === 1 ? '#ef4444' : baseSeriesColor || '#ef4444',
          yAxisId,
        });
      }
    });

    // Compute Y-axis domains so spec lines are never clipped off-chart
    const leftDataVals: number[] = [];
    const rightDataVals: number[] = [];
    chrono.forEach((r) => {
      const isRight = useDualYAxis && (r.unit || '') === distinctUnits[1];
      if (isRight) rightDataVals.push(r.value);
      else leftDataVals.push(r.value);
    });

    const leftSpecVals = specLines.filter((s) => s.yAxisId === 'left').map((s) => s.value);
    const rightSpecVals = specLines.filter((s) => s.yAxisId === 'right').map((s) => s.value);

    return {
      chartData: formatted,
      seriesConfigs: configs,
      specLines,
      leftDomain: computeAxisDomain(leftDataVals, leftSpecVals),
      rightDomain: computeAxisDomain(rightDataVals, rightSpecVals),
    };
  }, [filteredRows, dateAxisMode, useDualYAxis, distinctUnits, allTrendRows, labTemplates]);

  // Table search & sorting
  const tableRows = useMemo(() => {
    const searched = tableSearch.trim()
      ? filteredRows.filter((r) => {
          const q = tableSearch.toLowerCase();
          return (
            r.samplingPoint.toLowerCase().includes(q) ||
            r.sampleId.toLowerCase().includes(q) ||
            r.sampleTypeDisplay.toLowerCase().includes(q) ||
            r.testedBy.toLowerCase().includes(q) ||
            r.parameterName.toLowerCase().includes(q) ||
            r.method.toLowerCase().includes(q) ||
            r.remarks.toLowerCase().includes(q) ||
            r.parameterNotes.toLowerCase().includes(q) ||
            r.jobType.toLowerCase().includes(q)
          );
        })
      : filteredRows;

    const sorted = [...searched].sort((a, b) => {
      let cmp = 0;
      if (sortField === 'date') {
        const da =
          dateAxisMode === 'analysis'
            ? `${a.analysisDate}T${a.analysisTime}`
            : `${a.sampleDate}T${a.sampleTime}`;
        const db =
          dateAxisMode === 'analysis'
            ? `${b.analysisDate}T${b.analysisTime}`
            : `${b.sampleDate}T${b.sampleTime}`;
        cmp = da.localeCompare(db);
      } else if (sortField === 'samplingPoint') {
        cmp = a.samplingPoint.localeCompare(b.samplingPoint);
      } else if (sortField === 'value') {
        cmp = a.value - b.value;
      }
      return sortDir === 'asc' ? cmp : -cmp;
    });

    return sorted;
  }, [filteredRows, tableSearch, sortField, sortDir, dateAxisMode]);

  const totalPages = Math.max(1, Math.ceil(tableRows.length / pageSize));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedRows = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return tableRows.slice(start, start + pageSize);
  }, [tableRows, safePage, pageSize]);

  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortField(field);
      setSortDir(field === 'date' ? 'desc' : 'asc');
    }
    setCurrentPage(1);
  };

  const getExportParamFileSlug = () => {
    if (selectedParameters.length === 1) {
      return selectedParameters[0].replace(/[^a-zA-Z0-9_-]/g, '_');
    }
    if (selectedParameters.length > 1) {
      return `${selectedParameters.length}_parameters`;
    }
    return 'all';
  };

  // Export CSV following current filters
  const handleExportCSV = () => {
    const headers = [
      'Sampling Date',
      'Sampling Time',
      'Analysis Date',
      'Analysis Time',
      'Sampling Point',
      'Sample ID',
      'Sample Type',
      'Parameter',
      'Metode',
      'Unit',
      'Hasil Analisis',
      'Status QC',
      'Analyst / Operator',
      'Kategori Pekerjaan',
      'Catatan Parameter',
      'Keterangan Sampel',
    ];

    const escapeCsv = (val: string | number) => `"${String(val).replace(/"/g, '""')}"`;

    const lines = tableRows.map((r: UnifiedLabTrendRow) =>
      [
        escapeCsv(r.sampleDate),
        escapeCsv(r.sampleTime),
        escapeCsv(r.analysisDate),
        escapeCsv(r.analysisTime),
        escapeCsv(r.samplingPoint),
        escapeCsv(r.sampleId),
        escapeCsv(r.sampleTypeDisplay),
        escapeCsv(r.parameterName),
        escapeCsv(r.method),
        escapeCsv(r.unit),
        r.value,
        escapeCsv(r.status),
        escapeCsv(r.testedBy),
        escapeCsv(r.jobType),
        escapeCsv(r.parameterNotes || ''),
        escapeCsv(
          r.remarks ||
            (r.additionalJobType
              ? `${r.additionalJobType}${r.analysisPurpose ? ` - ${r.analysisPurpose}` : ''}`
              : '')
        ),
      ].join(',')
    );

    const csvContent = '\uFEFF' + [headers.join(','), ...lines].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `WorkHub_Trending_${getExportParamFileSlug()}_${startDate}_to_${endDate}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  // Export Excel (.xlsx) following current filters
  const handleExportExcel = () => {
    const metaRows: (string | number)[][] = [
      ['WORKHUB - LAPORAN TRENDING ANALISIS LABORATORIUM'],
      ['Parameter Analisis', selectedParameters.join(', ') || '-'],
      ['Unit Pengukuran', activeUnitLabel || '-'],
      ['Sampling Point Dipilih', selectedSamplingPoints.join(', ') || '-'],
      [
        'Sumbu Tanggal Filter',
        dateAxisMode === 'analysis' ? 'Analysis Date (Analisis Lab)' : 'Sampling Date (Pengambilan)',
      ],
      ['Rentang Tanggal', `${startDate || '-'} s/d ${endDate || '-'}`],
      [
        'Kategori Pekerjaan',
        jobTypeFilter === 'ALL' ? 'Semua (Daily Routine & Additional Job)' : jobTypeFilter,
      ],
      ['Diekspor Pada', new Date().toLocaleString('id-ID')],
      [],
      [
        'Sampling Date',
        'Sampling Time',
        'Analysis Date',
        'Analysis Time',
        'Sampling Point',
        'Sample ID',
        'Sample Type',
        'Parameter',
        'Metode',
        'Unit',
        'Hasil Analisis',
        'Status QC',
        'Analyst / Operator',
        'Kategori Pekerjaan',
        'Catatan Parameter',
        'Keterangan Sampel',
      ],
    ];

    const dataRows = tableRows.map((r) => [
      r.sampleDate,
      r.sampleTime,
      r.analysisDate,
      r.analysisTime,
      r.samplingPoint,
      r.sampleId,
      r.sampleTypeDisplay,
      r.parameterName,
      r.method,
      r.unit,
      r.value,
      r.status,
      r.testedBy,
      r.jobType,
      r.parameterNotes || '-',
      r.remarks ||
        (r.additionalJobType
          ? `${r.additionalJobType}${r.analysisPurpose ? ` - ${r.analysisPurpose}` : ''}`
          : '-'),
    ]);

    const worksheet = XLSX.utils.aoa_to_sheet([...metaRows, ...dataRows]);
    worksheet['!cols'] = [
      { wch: 14 }, // Sampling Date
      { wch: 10 }, // Sampling Time
      { wch: 14 }, // Analysis Date
      { wch: 10 }, // Analysis Time
      { wch: 30 }, // Sampling Point
      { wch: 18 }, // Sample ID
      { wch: 16 }, // Sample Type
      { wch: 24 }, // Parameter
      { wch: 16 }, // Metode
      { wch: 10 }, // Unit
      { wch: 15 }, // Hasil Analisis
      { wch: 13 }, // Status QC
      { wch: 20 }, // Analyst
      { wch: 18 }, // Kategori Pekerjaan
      { wch: 26 }, // Catatan Parameter
      { wch: 32 }, // Keterangan Sampel
    ];

    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, 'Trending Lab');

    XLSX.writeFile(
      workbook,
      `WorkHub_Trending_${getExportParamFileSlug()}_${startDate || 'all'}_to_${endDate || 'all'}.xlsx`
    );
  };

  // Custom Recharts Tooltip showing complete metadata per series
  const renderCustomTooltip = ({
    active,
    payload,
    label,
  }: {
    active?: boolean;
    payload?: ReadonlyArray<{
      name?: string | number;
      color?: string;
      value?: unknown;
      payload?: unknown;
    }>;
    label?: string | number;
  }) => {
    if (!active || !payload || payload.length === 0) return null;
    const rawPoint = (payload[0]?.payload as Record<string, unknown> | undefined) || {};
    const metaMap = (rawPoint.__meta as Record<string, ChartTooltipMeta> | undefined) || {};

    return (
      <div className="rounded-xl border border-slate-700 bg-slate-900/95 p-3 shadow-xl text-xs text-slate-100 max-w-sm space-y-2">
        <div className="border-b border-slate-700/80 pb-1.5 font-mono text-[11px] font-bold text-teal-400">
          {dateAxisMode === 'analysis' ? 'Analysis Date' : 'Sampling Date'}: {String(label ?? '')}
        </div>
        {payload.map((entry, i) => {
          const seriesKey = String(entry.name || '');
          const meta = metaMap[seriesKey];
          const displayValue =
            meta?.value ??
            (entry.value !== undefined && entry.value !== null ? String(entry.value) : '');
          return (
            <div
              key={i}
              className="space-y-0.5 border-b last:border-b-0 border-slate-800 pb-1.5 last:pb-0"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-1.5 font-bold text-white">
                  <span
                    className="inline-block h-2.5 w-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: entry.color || '#14b8a6' }}
                  />
                  {meta?.samplingPoint || seriesKey}
                </span>
                <span className="font-mono font-extrabold text-teal-300">
                  {displayValue} {meta?.unit || ''}
                </span>
              </div>
              {meta && (
                <div className="pl-4 text-[10px] text-slate-300 space-y-0.5 font-mono">
                  <div>
                    Sample ID: <span className="text-white">{meta.sampleId}</span> ·{' '}
                    <span className="text-teal-200 font-sans">{meta.sampleTypeDisplay}</span>
                  </div>
                  <div>
                    Sampling:{' '}
                    <span className="text-white">
                      {meta.sampleDate} {meta.sampleTime}
                    </span>
                  </div>
                  <div>
                    Analisis:{' '}
                    <span className="text-white">
                      {meta.analysisDate} {meta.analysisTime}
                    </span>
                  </div>
                  <div>
                    Parameter: <span className="text-white font-sans">{meta.parameterName}</span> (
                    {meta.method})
                  </div>
                  <div>
                    Analis: <span className="text-white font-sans">{meta.testedBy}</span> ·{' '}
                    <span className="text-cyan-300 font-sans">{meta.jobType}</span>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    );
  };


  const chartTitleSamplingPoints =
    selectedSamplingPoints.length === 0
      ? 'Sampling Point'
      : selectedSamplingPoints.length <= 3
      ? selectedSamplingPoints.join(', ')
      : `${selectedSamplingPoints.slice(0, 2).join(', ')} (+${
          selectedSamplingPoints.length - 2
        } lainnya)`;

  const [customChartTitle, setCustomChartTitle] = useState<string | null>(null);
  const [isEditingChartTitle, setIsEditingChartTitle] = useState<boolean>(false);
  const [draftChartTitle, setDraftChartTitle] = useState<string>('');

  const displayedChartTitle = customChartTitle || chartTitleSamplingPoints;

  const startEditChartTitle = () => {
    setDraftChartTitle(displayedChartTitle);
    setIsEditingChartTitle(true);
  };

  const commitChartTitle = () => {
    const trimmed = draftChartTitle.trim();
    if (!trimmed || trimmed === chartTitleSamplingPoints) {
      setCustomChartTitle(null);
    } else {
      setCustomChartTitle(trimmed);
    }
    setIsEditingChartTitle(false);
  };

  return (
    <div className="space-y-5">
      {/* Filter Card */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-3">
          <div className="flex items-center gap-2">
            <Filter className="h-4 w-4 text-teal-500" />
            <div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                Filter Trending Analisis Laboratorium
              </h2>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Pilih satu atau beberapa Sampling Point dan Parameter Analisis untuk melihat grafik &amp; perbandingan tren.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={tableRows.length === 0}
              onClick={handleExportExcel}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 px-3.5 py-1.5 text-xs font-bold text-white shadow-xs transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
            >
              <FileSpreadsheet className="h-3.5 w-3.5" />
              <span>Export Excel</span>
            </button>
            <button
              type="button"
              disabled={tableRows.length === 0}
              onClick={handleExportCSV}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Export CSV</span>
            </button>
          </div>
        </div>

        {/* Row 1: Date Axis Mode, Date Range, Sample Type, Job Type, Method */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
          <div>
            <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Sumbu Tanggal (X-Axis)
            </label>
            <select
              value={dateAxisMode}
              onChange={(e) => handleDateAxisModeChange(e.target.value as DateAxisMode)}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs font-semibold text-teal-700 dark:text-teal-300 focus:border-teal-500 focus:outline-none"
            >
              <option value="sampling">Sampling Date (Default)</option>
              <option value="analysis">Analysis Date (Lab)</option>
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Tanggal Mulai
            </label>
            <input
              type="date"
              value={startDate}
              onChange={(e) => {
                setStartDate(e.target.value);
                setCurrentPage(1);
              }}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs font-mono text-slate-900 dark:text-slate-100 focus:border-teal-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Tanggal Akhir
            </label>
            <input
              type="date"
              value={endDate}
              onChange={(e) => {
                setEndDate(e.target.value);
                setCurrentPage(1);
              }}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs font-mono text-slate-900 dark:text-slate-100 focus:border-teal-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Jenis Pekerjaan
            </label>
            <select
              value={jobTypeFilter}
              onChange={(e) => {
                setJobTypeFilter(e.target.value as 'ALL' | LabJobType);
                setCurrentPage(1);
              }}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs font-medium text-slate-900 dark:text-slate-100 focus:border-teal-500 focus:outline-none"
            >
              <option value="ALL">All (Daily + Additional)</option>
              <option value="Daily Routine">Daily Routine</option>
              <option value="Additional Job">Additional Job</option>
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Metode Analisis
            </label>
            <select
              value={methodFilter}
              onChange={(e) => {
                setMethodFilter(e.target.value);
                setCurrentPage(1);
              }}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs font-medium text-slate-900 dark:text-slate-100 focus:border-teal-500 focus:outline-none"
            >
              <option value="ALL">Semua Metode</option>
              {allMethods.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Tipe Sampel
            </label>
            <select
              value={sampleTypeFilter}
              onChange={(e) => {
                setSampleTypeFilter(e.target.value);
                setCurrentPage(1);
              }}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs font-medium text-slate-900 dark:text-slate-100 focus:border-teal-500 focus:outline-none"
            >
              <option value="ALL">Semua Tipe</option>
              {allSampleTypes.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Date Quick Presets + Multi-unit scale selector */}
        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-slate-500 font-medium mr-1">Rentang cepat:</span>
            <button
              type="button"
              onClick={() => {
                setStartDate(offsetLocalYMD(-7));
                setEndDate(getTodayLocalYMD());
                setCurrentPage(1);
              }}
              className="rounded-md border border-slate-200 dark:border-slate-700 px-2 py-0.5 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300"
            >
              7 Hari Terakhir
            </button>
            <button
              type="button"
              onClick={() => {
                setStartDate(offsetLocalYMD(-30));
                setEndDate(getTodayLocalYMD());
                setCurrentPage(1);
              }}
              className="rounded-md border border-slate-200 dark:border-slate-700 px-2 py-0.5 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300"
            >
              30 Hari Terakhir
            </button>
            <button
              type="button"
              onClick={() => {
                setStartDate(dbDateBounds.min);
                setEndDate(dbDateBounds.max);
                setCurrentPage(1);
              }}
              className="rounded-md border border-teal-500/30 bg-teal-500/10 px-2 py-0.5 text-teal-700 dark:text-teal-300 font-semibold"
            >
              Semua Data ({dbDateBounds.min} s/d {dbDateBounds.max})
            </button>
          </div>

          {distinctUnits.length > 1 && (
            <div className="flex items-center gap-2 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-1 text-amber-700 dark:text-amber-300">
              <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
              <span>
                {useDualYAxis
                  ? `Mode Dual Sumbu-Y aktif (${distinctUnits[0]} kiri & ${distinctUnits[1]} kanan)`
                  : `Multi-unit (${distinctUnits.join(', ')})`}
                :
              </span>
              <select
                value={selectedUnit}
                onChange={(e) => setSelectedUnit(e.target.value)}
                className="rounded border border-amber-500/40 bg-white dark:bg-slate-900 px-1.5 py-0.5 text-[11px] font-mono font-bold"
              >
                <option value="ALL">Semua Unit</option>
                {distinctUnits.map((u) => (
                  <option key={u} value={u}>
                    Hanya {u}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>

        {/* Compact Multi-select Dropdowns: Parameter Analisis & Sampling Point */}
        <div className="border-t border-slate-100 dark:border-slate-800 pt-3 grid grid-cols-1 md:grid-cols-2 gap-3">
          <CompactMultiSelect
            label="Parameter Analisis"
            placeholder="Pilih parameter analisis..."
            searchPlaceholder="Cari parameter..."
            emptyText="Belum ada parameter analisis terdaftar."
            options={allParameters}
            selected={selectedParameters}
            onToggle={toggleParameter}
            onSelectAll={() => {
              setSelectedParameters(allParameters);
              setCurrentPage(1);
            }}
            onClear={() => {
              setSelectedParameters([]);
              setCurrentPage(1);
            }}
          />

          <CompactMultiSelect
            label="Sampling Point"
            placeholder="Pilih sampling point..."
            searchPlaceholder="Cari sampling point..."
            emptyText="Belum ada sampling point terdaftar."
            options={allSamplingPoints}
            selected={selectedSamplingPoints}
            onToggle={toggleSamplingPoint}
            onSelectAll={() => {
              setSelectedSamplingPoints(allSamplingPoints);
              setCurrentPage(1);
            }}
            onClear={() => {
              setSelectedSamplingPoints([]);
              setCurrentPage(1);
            }}
            colorByOption={(_, idx) => SERIES_COLORS[idx % SERIES_COLORS.length]}
          />
        </div>
      </div>

      {/* Chart Card */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-3">
          <div className="flex items-center gap-2.5 flex-1 min-w-0">
            <TrendingUp className="h-5 w-5 text-teal-500 shrink-0" />
            {isEditingChartTitle ? (
              <div className="flex items-center gap-1.5 flex-1 max-w-md">
                <input
                  type="text"
                  autoFocus
                  value={draftChartTitle}
                  onChange={(e) => setDraftChartTitle(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      commitChartTitle();
                    } else if (e.key === 'Escape') {
                      setIsEditingChartTitle(false);
                    }
                  }}
                  placeholder="Masukkan judul grafik..."
                  className="w-full rounded-lg border border-teal-500 bg-white dark:bg-slate-800 px-2.5 py-1 text-sm font-bold text-slate-900 dark:text-white focus:outline-none"
                />
                <button
                  type="button"
                  onClick={commitChartTitle}
                  className="rounded-lg bg-teal-600 hover:bg-teal-500 p-1.5 text-white shrink-0"
                  title="Simpan judul"
                >
                  <Check className="h-3.5 w-3.5" />
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-1.5 min-w-0">
                <h3
                  onClick={startEditChartTitle}
                  className="text-sm font-bold text-slate-900 dark:text-white truncate cursor-pointer hover:text-teal-600 dark:hover:text-teal-400 transition-colors"
                  title="Klik untuk mengubah judul grafik"
                >
                  {displayedChartTitle}
                </h3>
                <button
                  type="button"
                  onClick={startEditChartTitle}
                  className="rounded p-1 text-slate-400 hover:text-teal-600 dark:hover:text-teal-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors shrink-0"
                  title="Edit judul grafik"
                >
                  <Edit2 className="h-3.5 w-3.5" />
                </button>
                {customChartTitle && (
                  <button
                    type="button"
                    onClick={() => setCustomChartTitle(null)}
                    className="rounded p-1 text-slate-400 hover:text-amber-500 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors shrink-0"
                    title="Kembalikan ke nama Sampling Point"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            )}
          </div>
        </div>

        {/* KPI Summary Cards (Latest, Average, Min/Max, Out of Spec, Warnings) */}
        {trendSummaryStats && (
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
            <div className="rounded-lg border border-[#E5EAF0] dark:border-slate-800 bg-[#F5F7FA]/70 dark:bg-slate-800/40 px-3 py-2">
              <div className="text-[10px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                Latest
              </div>
              <div className="mt-0.5 font-mono text-sm font-bold text-[#172033] dark:text-white">
                {trendSummaryStats.sameUnit
                  ? `${trendSummaryStats.latest.toFixed(2)}${trendSummaryStats.unit ? ` ${trendSummaryStats.unit}` : ''}`
                  : 'Multi-unit'}
              </div>
            </div>
            <div className="rounded-lg border border-[#E5EAF0] dark:border-slate-800 bg-[#F5F7FA]/70 dark:bg-slate-800/40 px-3 py-2">
              <div className="text-[10px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                Average
              </div>
              <div className="mt-0.5 font-mono text-sm font-bold text-[#172033] dark:text-white">
                {trendSummaryStats.sameUnit
                  ? `${trendSummaryStats.avg.toFixed(2)}${trendSummaryStats.unit ? ` ${trendSummaryStats.unit}` : ''}`
                  : 'Multi-unit'}
              </div>
            </div>
            <div className="rounded-lg border border-[#E5EAF0] dark:border-slate-800 bg-[#F5F7FA]/70 dark:bg-slate-800/40 px-3 py-2">
              <div className="text-[10px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                Min / Max
              </div>
              <div className="mt-0.5 font-mono text-sm font-bold text-[#172033] dark:text-white">
                {trendSummaryStats.sameUnit
                  ? `${trendSummaryStats.min.toFixed(2)} / ${trendSummaryStats.max.toFixed(2)}`
                  : '—'}
              </div>
            </div>
            <div className="rounded-lg border border-[#E5EAF0] dark:border-slate-800 bg-[#F5F7FA]/70 dark:bg-slate-800/40 px-3 py-2">
              <div className="text-[10px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                Out of Spec
              </div>
              <div className="mt-0.5 font-mono text-sm font-bold text-rose-600 dark:text-rose-400">
                {trendSummaryStats.oos}
              </div>
            </div>
            <div className="rounded-lg border border-[#E5EAF0] dark:border-slate-800 bg-[#F5F7FA]/70 dark:bg-slate-800/40 px-3 py-2">
              <div className="text-[10px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                Warnings
              </div>
              <div className="mt-0.5 font-mono text-sm font-bold text-amber-600 dark:text-amber-400">
                {trendSummaryStats.warn}
              </div>
            </div>
          </div>
        )}

        {chartData.length === 0 ? (
          <div className="flex h-64 flex-col items-center justify-center text-center text-xs text-slate-400">
            <TrendingUp className="h-8 w-8 text-slate-300 dark:text-slate-700 mb-2" />
            <p className="font-medium text-slate-600 dark:text-slate-300">
              Tidak ada data tren untuk kombinasi filter saat ini.
            </p>
            <p className="text-[11px] mt-1">
              Pastikan Sampling Point, Parameter Analisis, dan Rentang Tanggal sudah dipilih.
            </p>
          </div>
        ) : (
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={chartData} margin={{ top: 14, right: useDualYAxis ? 28 : 20, left: 4, bottom: 8 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#64748b" opacity={0.18} vertical={false} />
                <XAxis
                  dataKey="xLabel"
                  stroke="#94a3b8"
                  fontSize={11}
                  tickLine={false}
                  minTickGap={16}
                />
                <YAxis
                  yAxisId="left"
                  domain={leftDomain}
                  stroke="#94a3b8"
                  fontSize={11}
                  tickLine={false}
                  width={56}
                  tickFormatter={(val) => `${val}`}
                  label={
                    useDualYAxis
                      ? {
                          value: distinctUnits[0],
                          angle: -90,
                          position: 'insideLeft',
                          fill: '#94a3b8',
                          fontSize: 11,
                        }
                      : activeUnitLabel && distinctUnits.length <= 1
                      ? {
                          value: activeUnitLabel,
                          angle: -90,
                          position: 'insideLeft',
                          fill: '#94a3b8',
                          fontSize: 11,
                        }
                      : undefined
                  }
                />
                {useDualYAxis && (
                  <YAxis
                    yAxisId="right"
                    domain={rightDomain}
                    orientation="right"
                    stroke="#94a3b8"
                    fontSize={11}
                    tickLine={false}
                    width={56}
                    tickFormatter={(val) => `${val}`}
                    label={{
                      value: distinctUnits[1],
                      angle: 90,
                      position: 'insideRight',
                      fill: '#94a3b8',
                      fontSize: 11,
                    }}
                  />
                )}
                <Tooltip content={renderCustomTooltip} />
                <Legend wrapperStyle={{ fontSize: '12px', paddingTop: '8px' }} />

                {specLines.map((spec, sIdx) => (
                  <ReferenceLine
                    key={spec.id}
                    yAxisId={spec.yAxisId}
                    y={spec.value}
                    stroke={spec.color}
                    strokeWidth={1.5}
                    strokeDasharray="5 4"
                    label={{
                      value: spec.label,
                      fill: spec.color,
                      fontSize: 10,
                      fontWeight: 600,
                      position:
                        spec.boundType === 'min'
                          ? sIdx % 2 === 0
                            ? 'insideBottomLeft'
                            : 'insideBottomRight'
                          : sIdx % 2 === 0
                          ? 'insideTopRight'
                          : 'insideTopLeft',
                    }}
                  />
                ))}

                {seriesConfigs.map((cfg) => (
                  <Line
                    key={cfg.key}
                    yAxisId={cfg.yAxisId}
                    type="monotone"
                    dataKey={cfg.key}
                    name={cfg.key}
                    stroke={cfg.color}
                    strokeWidth={2.5}
                    connectNulls={true}
                    dot={{ r: 4, fill: cfg.color, strokeWidth: 1.5, stroke: '#ffffff' }}
                    activeDot={{ r: 6 }}
                  />
                ))}
              </LineChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>

      {/* Trending Data Table */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 p-4 border-b border-slate-200 dark:border-slate-800">
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              Tabel Data Hasil Analisis Trending ({tableRows.length} Baris)
            </h3>
            <p className="text-[11px] text-slate-500">
              Klik judul kolom Tanggal, Sampling Point, atau Hasil Analisis untuk mengurutkan data.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative w-full sm:w-64">
              <Search className="absolute left-2.5 top-2 h-3.5 w-3.5 text-slate-400" />
              <input
                type="text"
                value={tableSearch}
                onChange={(e) => {
                  setTableSearch(e.target.value);
                  setCurrentPage(1);
                }}
                placeholder="Cari Sample ID, parameter, analis..."
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 pl-8 pr-3 py-1.5 text-xs text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:border-teal-500 focus:outline-none"
              />
            </div>

            <select
              value={pageSize}
              onChange={(e) => {
                setPageSize(Number(e.target.value));
                setCurrentPage(1);
              }}
              className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 py-1.5 text-xs text-slate-700 dark:text-slate-200"
            >
              <option value={10}>10 / hal</option>
              <option value={25}>25 / hal</option>
              <option value={50}>50 / hal</option>
            </select>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-950/50 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="py-3 px-4">
                  <button
                    type="button"
                    onClick={() => handleSort('date')}
                    className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-white uppercase"
                  >
                    <span>Sampling Date</span>
                    <ArrowUpDown className={`h-3 w-3 ${sortField === 'date' ? 'text-teal-500' : ''}`} />
                  </button>
                </th>
                <th className="py-3 px-4">Analysis Date</th>
                <th className="py-3 px-4">
                  <button
                    type="button"
                    onClick={() => handleSort('samplingPoint')}
                    className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-white uppercase"
                  >
                    <span>Sampling Point</span>
                    <ArrowUpDown
                      className={`h-3 w-3 ${sortField === 'samplingPoint' ? 'text-teal-500' : ''}`}
                    />
                  </button>
                </th>
                <th className="py-3 px-4">Sample ID</th>
                <th className="py-3 px-4">Sample Type</th>
                <th className="py-3 px-4">Parameter</th>
                <th className="py-3 px-4">Metode</th>
                <th className="py-3 px-4">Unit</th>
                <th className="py-3 px-4 text-right">
                  <button
                    type="button"
                    onClick={() => handleSort('value')}
                    className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-white uppercase"
                  >
                    <span>Hasil Analisis</span>
                    <ArrowUpDown className={`h-3 w-3 ${sortField === 'value' ? 'text-teal-500' : ''}`} />
                  </button>
                </th>
                <th className="py-3 px-4">Analyst</th>
                <th className="py-3 px-4">Kategori</th>
                <th className="py-3 px-4">Keterangan</th>
              </tr>
            </thead>

            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
              {paginatedRows.length === 0 ? (
                <tr>
                  <td colSpan={12} className="py-10 text-center text-slate-400">
                    Tidak ada data hasil analisis yang sesuai dengan filter.
                  </td>
                </tr>
              ) : (
                paginatedRows.map((row) => (
                  <tr
                    key={row.uniqueKey}
                    className="hover:bg-slate-50 dark:hover:bg-slate-800/30 transition-colors"
                  >
                    <td className="py-3 px-4 font-mono whitespace-nowrap">
                      <div className="font-semibold text-slate-900 dark:text-slate-100">
                        {row.sampleDate}
                      </div>
                      <div className="text-[10px] text-slate-400">{row.sampleTime}</div>
                    </td>
                    <td className="py-3 px-4 font-mono whitespace-nowrap">
                      <div className="text-slate-700 dark:text-slate-300">{row.analysisDate}</div>
                      <div className="text-[10px] text-slate-400">{row.analysisTime}</div>
                    </td>
                    <td className="py-3 px-4 font-semibold text-slate-800 dark:text-slate-200">
                      {row.samplingPoint}
                    </td>
                    <td className="py-3 px-4 font-mono text-teal-600 dark:text-teal-400 whitespace-nowrap">
                      {row.sampleId}
                    </td>
                    <td className="py-3 px-4 text-slate-700 dark:text-slate-300 whitespace-nowrap">
                      {row.sampleTypeDisplay}
                    </td>
                    <td className="py-3 px-4 font-medium text-slate-800 dark:text-slate-200 whitespace-nowrap">
                      {row.parameterName}
                    </td>
                    <td className="py-3 px-4 font-mono text-[11px] text-slate-600 dark:text-slate-400 whitespace-nowrap">
                      {row.method}
                    </td>
                    <td className="py-3 px-4 font-mono text-slate-600 dark:text-slate-400 whitespace-nowrap">
                      {row.unit}
                    </td>
                    <td className="py-3 px-4 text-right font-mono font-bold tabular-nums whitespace-nowrap">
                      <span
                        className={
                          row.status === 'Out of Spec'
                            ? 'text-rose-500'
                            : 'text-slate-900 dark:text-white'
                        }
                      >
                        {row.value}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-slate-700 dark:text-slate-300 whitespace-nowrap">
                      {row.testedBy}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <span
                        className={`inline-flex rounded-md px-2 py-0.5 text-[10px] font-semibold ${
                          row.jobType === 'Additional Job'
                            ? 'bg-cyan-500/15 text-cyan-700 dark:text-cyan-300'
                            : 'bg-teal-500/15 text-teal-700 dark:text-teal-300'
                        }`}
                      >
                        {row.jobType}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-slate-600 dark:text-slate-400 max-w-xs truncate">
                      {row.parameterNotes ||
                        row.remarks ||
                        (row.additionalJobType
                          ? `${row.additionalJobType}${row.analysisPurpose ? ` — ${row.analysisPurpose}` : ''}`
                          : '-')}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        {tableRows.length > pageSize && (
          <div className="flex items-center justify-between border-t border-slate-200 dark:border-slate-800 px-4 py-3 text-xs text-slate-500">
            <span>
              Menampilkan {(safePage - 1) * pageSize + 1} -{' '}
              {Math.min(safePage * pageSize, tableRows.length)} dari {tableRows.length} data
            </span>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={safePage <= 1}
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
                <span>Prev</span>
              </button>
              <span className="px-2 font-mono font-semibold text-slate-700 dark:text-slate-300">
                Hal {safePage} / {totalPages}
              </span>
              <button
                type="button"
                disabled={safePage >= totalPages}
                onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40"
              >
                <span>Next</span>
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
