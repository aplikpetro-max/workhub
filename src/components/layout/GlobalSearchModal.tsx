import React, { useState, useMemo, useEffect, useRef } from 'react';
import {
  Search,
  X,
  ClipboardList,
  CheckSquare,
  FlaskConical,
  Wrench,
  ShieldAlert,
  Users,
  ArrowRight,
  Boxes,
  PackageCheck,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { getEffectiveFollowUpStatus } from '../../utils/operations';

export const GlobalSearchModal: React.FC = () => {
  const {
    isSearchOpen,
    closeSearch,
    activities,
    followUps,
    labRecords,
    equipment,
    hse,
    meetings,
    materialInventory,
    sampleReceivings,
    testRequests,
    setCurrentModule,
    language,
  } = useApp();

  const [query, setQuery] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isSearchOpen) {
      setTimeout(() => inputRef.current?.focus(), 50);
    } else {
      setQuery('');
    }
  }, [isSearchOpen]);

  const searchResults = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];

    const results: Array<{
      id: string;
      title: string;
      subtitle: string;
      module:
        | 'daily-log'
        | 'follow-up'
        | 'lab-monitoring'
        | 'sample-receiving'
        | 'test-requests'
        | 'material-inventory'
        | 'equipment'
        | 'hse'
        | 'meetings';
      category: string;
      date: string;
    }> = [];

    // Search activities
    activities.forEach((a) => {
      if (
        a.title.toLowerCase().includes(q) ||
        a.description.toLowerCase().includes(q) ||
        a.location.toLowerCase().includes(q) ||
        a.category.toLowerCase().includes(q) ||
        (a.relatedEquipment && a.relatedEquipment.toLowerCase().includes(q))
      ) {
        results.push({
          id: a.id,
          title: a.title,
          subtitle: `${a.location} · ${a.workResults || a.description}`,
          module: 'daily-log',
          category: a.category,
          date: a.activityDate,
        });
      }
    });

    // Search follow-ups
    followUps.forEach((f) => {
      if (
        f.title.toLowerCase().includes(q) ||
        f.findingDescription.toLowerCase().includes(q) ||
        f.pic.toLowerCase().includes(q) ||
        f.department.toLowerCase().includes(q)
      ) {
        results.push({
          id: f.id,
          title: f.title,
          subtitle: `PIC: ${f.pic} (${f.department}) · Status: ${getEffectiveFollowUpStatus(f)} (${f.progressPercentage}%)`,
          module: 'follow-up',
          category: 'Follow-Up',
          date: f.dueDate,
        });
      }
    });

    // Search lab records
    labRecords.forEach((l) => {
      if (
        l.parameterName.toLowerCase().includes(q) ||
        l.wellOrUnit.toLowerCase().includes(q) ||
        l.samplingPoint.toLowerCase().includes(q)
      ) {
        results.push({
          id: l.id,
          title: `${l.wellOrUnit} - ${l.parameterName}: ${l.value} ${l.unit}`,
          subtitle: `${l.samplingPoint} · ${l.status}`,
          module: 'lab-monitoring',
          category: 'Laboratory',
          date: l.sampleDate,
        });
      }
    });

    // Search equipment
    equipment.forEach((e) => {
      if (
        e.tagNumber.toLowerCase().includes(q) ||
        e.name.toLowerCase().includes(q) ||
        e.problemDescription.toLowerCase().includes(q)
      ) {
        results.push({
          id: e.id,
          title: `${e.tagNumber} - ${e.name}`,
          subtitle: `${e.area} · ${e.problemDescription}`,
          module: 'equipment',
          category: 'Equipment',
          date: e.issueDate,
        });
      }
    });

    // Search HSE
    hse.forEach((h) => {
      if (
        h.description.toLowerCase().includes(q) ||
        h.location.toLowerCase().includes(q) ||
        h.type.toLowerCase().includes(q)
      ) {
        results.push({
          id: h.id,
          title: `[${h.type}] ${h.location}`,
          subtitle: h.description,
          module: 'hse',
          category: 'HSE',
          date: h.date,
        });
      }
    });

    // Search meetings
    meetings.forEach((m) => {
      if (
        m.title.toLowerCase().includes(q) ||
        m.keyDiscussions.toLowerCase().includes(q) ||
        m.decisionsMade.toLowerCase().includes(q)
      ) {
        results.push({
          id: m.id,
          title: m.title,
          subtitle: `${m.location} · ${m.decisionsMade}`,
          module: 'meetings',
          category: 'Meeting',
          date: m.date,
        });
      }
    });

    // Search sample receivings
    sampleReceivings.forEach((s) => {
      if (
        s.registerNo.toLowerCase().includes(q) ||
        s.sampleId.toLowerCase().includes(q) ||
        s.samplingPoint.toLowerCase().includes(q) ||
        s.originFacility.toLowerCase().includes(q) ||
        s.receivedBy.toLowerCase().includes(q) ||
        (s.submittedBy && s.submittedBy.toLowerCase().includes(q))
      ) {
        results.push({
          id: s.id,
          title: `${s.registerNo} — ${s.sampleId || s.samplingPoint}`,
          subtitle: `${s.samplingPoint} (${s.originFacility}) · ${s.status}`,
          module: 'sample-receiving',
          category: 'Receiving',
          date: s.receivedDate,
        });
      }
    });

    // Search material inventory
    materialInventory.forEach((m) => {
      if (
        m.material.toLowerCase().includes(q) ||
        String(m.docNo).toLowerCase().includes(q) ||
        (m.cabinet && m.cabinet.toLowerCase().includes(q)) ||
        (m.attention && m.attention.toLowerCase().includes(q)) ||
        (m.signBy && m.signBy.toLowerCase().includes(q)) ||
        (m.remarks && m.remarks.toLowerCase().includes(q))
      ) {
        results.push({
          id: m.id,
          title: `#${m.docNo} — ${m.material} (${m.qty} ${m.unit})`,
          subtitle: `${m.fromLocation} → ${m.goToLocation} · ${m.status}${m.cabinet ? ` · ${m.cabinet}` : ''}`,
          module: 'material-inventory',
          category: 'Inventory',
          date: m.date,
        });
      }
    });

    // Search test requests (opens inside unified Sample Management)
    testRequests.forEach((tr) => {
      if (
        tr.requestNo.toLowerCase().includes(q) ||
        tr.sampleId.toLowerCase().includes(q) ||
        tr.sampleRegisterNo.toLowerCase().includes(q) ||
        tr.samplingPoint.toLowerCase().includes(q) ||
        tr.requesterName.toLowerCase().includes(q)
      ) {
        results.push({
          id: tr.id,
          title: `${tr.requestNo} — ${tr.sampleId}`,
          subtitle: `${tr.samplingPoint} · ${tr.category} · ${tr.status}`,
          module: 'test-requests',
          category: 'Sample Mgmt',
          date: tr.dueDate,
        });
      }
    });

    return results.slice(0, 15);
  }, [query, activities, followUps, labRecords, equipment, hse, meetings, sampleReceivings, testRequests, materialInventory]);

  if (!isSearchOpen) return null;

  const getModuleIcon = (module: string) => {
    switch (module) {
      case 'daily-log':
        return <ClipboardList className="h-4 w-4 text-teal-400 shrink-0" />;
      case 'follow-up':
        return <CheckSquare className="h-4 w-4 text-emerald-400 shrink-0" />;
      case 'lab-monitoring':
        return <FlaskConical className="h-4 w-4 text-cyan-400 shrink-0" />;
      case 'sample-receiving':
      case 'test-requests':
        return <PackageCheck className="h-4 w-4 text-teal-400 shrink-0" />;
      case 'material-inventory':
        return <Boxes className="h-4 w-4 text-orange-400 shrink-0" />;
      case 'equipment':
        return <Wrench className="h-4 w-4 text-amber-400 shrink-0" />;
      case 'hse':
        return <ShieldAlert className="h-4 w-4 text-rose-400 shrink-0" />;
      default:
        return <Users className="h-4 w-4 text-purple-400 shrink-0" />;
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center bg-slate-950/70 p-4 pt-16 sm:pt-24 backdrop-blur-sm">
      <div className="relative w-full max-w-2xl overflow-hidden rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl transition-all">
        {/* Search Input Bar */}
        <div className="flex items-center border-b border-slate-200 dark:border-slate-800 px-4 py-3">
          <Search className="h-5 w-5 text-slate-400 mr-3 shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={
              language === 'id'
                ? 'Ketik kata kunci untuk mencari seluruh modul...'
                : 'Type keywords to search across all operational modules...'
            }
            className="flex-1 bg-transparent text-sm text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:outline-none"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 mr-2"
            >
              <X className="h-4 w-4" />
            </button>
          )}
          <button
            type="button"
            onClick={closeSearch}
            className="rounded border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 px-2 py-0.5 text-xs text-slate-500 hover:text-slate-900 dark:hover:text-white"
          >
            ESC
          </button>
        </div>

        {/* Results List */}
        <div className="max-h-[60vh] overflow-y-auto p-2">
          {query.trim() === '' ? (
            <div className="px-4 py-8 text-center text-xs text-slate-400">
              <p className="font-medium text-slate-600 dark:text-slate-300 mb-1">
                {language === 'id' ? 'Pencarian Global Operasi' : 'Global Operational Search'}
              </p>
              <p>
                {language === 'id'
                  ? 'Cari nama sumur (TB-04), tag pompa (P-102A), PIC, bahan kimia, atau temuan HSE.'
                  : 'Search well names (TB-04), equipment tags (P-102A), PICs, chemicals, or HSE findings.'}
              </p>
            </div>
          ) : searchResults.length === 0 ? (
            <div className="px-4 py-8 text-center text-xs text-slate-400">
              {language === 'id'
                ? `Tidak ditemukan hasil yang cocok dengan "${query}"`
                : `No records found matching "${query}"`}
            </div>
          ) : (
            <div className="space-y-1">
              {searchResults.map((item) => (
                <div
                  key={`${item.module}-${item.id}`}
                  onClick={() => {
                    setCurrentModule(item.module);
                    closeSearch();
                  }}
                  className="flex items-center justify-between rounded-lg p-2.5 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer transition-colors"
                >
                  <div className="flex items-start gap-3 min-w-0 flex-1">
                    <div className="mt-0.5">{getModuleIcon(item.module)}</div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                          {item.title}
                        </span>
                        <span className="text-[10px] text-slate-400 font-mono">
                          {item.category}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                        {item.subtitle}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 text-right ml-3 shrink-0">
                    <span className="text-[10px] font-mono text-slate-400">
                      {item.date}
                    </span>
                    <ArrowRight className="h-3.5 w-3.5 text-slate-400" />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
