import {
  ActivityRecord,
  FollowUpRecord,
  LabMonitoringRecord,
  EquipmentRecord,
  HSEObservationRecord,
  MeetingRecord,
  WeeklyReportRecord,
  ReportFormat,
  Language,
} from '../types';
import { getTodayDateStr, isFollowUpClosed, isFollowUpOverdue } from '../utils/operations';

export interface ReportGenerationInput {
  startDate: string;
  endDate: string;
  format: ReportFormat;
  language: Language;
  author: string;
  activities: ActivityRecord[];
  followUps: FollowUpRecord[];
  labRecords: LabMonitoringRecord[];
  equipment: EquipmentRecord[];
  hse: HSEObservationRecord[];
  meetings: MeetingRecord[];
}

export function generateReport(input: ReportGenerationInput): WeeklyReportRecord {
  const {
    startDate,
    endDate,
    format,
    language,
    author,
    activities,
    followUps,
    labRecords,
    equipment,
    hse,
    meetings,
  } = input;

  const isId = language === 'id';

  // 1. Filter records strictly within [startDate, endDate]
  const periodActivities = activities.filter(
    (a) => a.activityDate >= startDate && a.activityDate <= endDate
  );
  const periodLab = labRecords.filter(
    (l) => l.sampleDate >= startDate && l.sampleDate <= endDate
  );
  const periodEquipment = equipment.filter(
    (e) => e.issueDate >= startDate && e.issueDate <= endDate
  );
  const periodHSE = hse.filter(
    (h) => h.date >= startDate && h.date <= endDate
  );
  const periodMeetings = meetings.filter(
    (m) => m.date >= startDate && m.date <= endDate
  );

  // Follow-ups active during this period (created before/during, or due within)
  const activeFollowUps = followUps.filter(
    (f) =>
      (f.startDate <= endDate && (f.completionDate ? f.completionDate >= startDate : true)) ||
      (f.dueDate >= startDate && f.dueDate <= endDate)
  );

  // Statistics
  const completedActivities = periodActivities.filter((a) => a.status === 'Completed');
  const inProgressActivities = periodActivities.filter((a) => a.status === 'In Progress');
  const cancelledActivities = periodActivities.filter((a) => a.status === 'Cancelled');
  const scheduledActivities = periodActivities.filter((a) => a.status === 'Scheduled');

  const completedFollowUps = activeFollowUps.filter((f) => f.status === 'Completed');
  const openFollowUps = activeFollowUps.filter((f) => !isFollowUpClosed(f.status));
  const overdueFollowUps = activeFollowUps.filter((f) => isFollowUpOverdue(f));
  const criticalActions = activeFollowUps.filter(
    (f) => f.priority === 'Critical' && !isFollowUpClosed(f.status)
  );

  // Lab stats
  const outOfSpecLab = periodLab.filter((l) => l.status === 'Out of Spec');
  const inSpecLab = periodLab.filter((l) => l.status === 'In Spec');

  // Title
  const reportId = `REP-${startDate.replace(/-/g, '')}-${endDate.replace(/-/g, '')}`;
  const title = isId
    ? `Laporan Sorotan Operasional Mingguan (${startDate} s/d ${endDate})`
    : `Weekly Operational Highlight Report (${startDate} to ${endDate})`;

  // Summary builder (bullet points)
  const summaryPoints: string[] = [];
  const keyAccomplishments: string[] = [];
  const importantFindings: string[] = [];
  const outstandingIssues: string[] = [];
  const nextWeekPriorities: string[] = [];

  // Compose Executive Summary as concise bullet points
  if (isId) {
    summaryPoints.push(
      `Periode operasional ${startDate} hingga ${endDate}: tercatat ${periodActivities.length} kegiatan kerja harian (${completedActivities.length} selesai, ${inProgressActivities.length} sedang berjalan, ${cancelledActivities.length} dibatalkan).`
    );
    if (completedActivities.length > 0) {
      summaryPoints.push(
        `Pekerjaan yang telah diselesaikan: ${completedActivities.map((a) => a.title).join(', ')}.`
      );
    }
    if (inProgressActivities.length > 0) {
      summaryPoints.push(
        `Pekerjaan aktif yang sedang berjalan di lapangan: ${inProgressActivities.map((a) => `${a.title} (${a.location})`).join(', ')}.`
      );
    }
    if (periodHSE.length > 0) {
      const safeCount = periodHSE.filter((h) => h.type === 'Safe Act').length;
      summaryPoints.push(
        `Aspek HSE mencatat ${periodHSE.length} observasi keselamatan (${safeCount} tindakan aman terkonfirmasi).`
      );
    } else {
      summaryPoints.push(
        `Tidak ada observasi HSE yang tercatat selama periode ini.`
      );
    }
    if (outOfSpecLab.length > 0) {
      summaryPoints.push(
        `Hasil laboratorium mendeteksi ${outOfSpecLab.length} parameter di luar spesifikasi teknis yang memerlukan mitigasi kimia berkelanjutan.`
      );
    }
    summaryPoints.push(
      `Sebanyak ${openFollowUps.length + inProgressActivities.length} item pekerjaan dan action tracker masih aktif di lapangan.`
    );
  } else {
    summaryPoints.push(
      `Operational period ${startDate} to ${endDate}: ${periodActivities.length} daily work activities recorded (${completedActivities.length} completed, ${inProgressActivities.length} in progress, ${cancelledActivities.length} cancelled).`
    );
    if (completedActivities.length > 0) {
      summaryPoints.push(
        `Completed tasks: ${completedActivities.map((a) => a.title).join(', ')}.`
      );
    }
    if (inProgressActivities.length > 0) {
      summaryPoints.push(
        `Active in-progress field operations: ${inProgressActivities.map((a) => `${a.title} (${a.location})`).join(', ')}.`
      );
    }
    if (periodHSE.length > 0) {
      const safeCount = periodHSE.filter((h) => h.type === 'Safe Act').length;
      summaryPoints.push(
        `HSE performance documented ${periodHSE.length} safety observations (${safeCount} safe acts acknowledged).`
      );
    } else {
      summaryPoints.push(
        `No HSE observations were recorded during this reporting period.`
      );
    }
    if (outOfSpecLab.length > 0) {
      summaryPoints.push(
        `Laboratory testing flagged ${outOfSpecLab.length} out-of-specification fluid parameter(s) requiring active chemical treatment adjustment.`
      );
    }
    summaryPoints.push(
      `Total active operational workload: ${openFollowUps.length + inProgressActivities.length} operational items and action tasks remain active.`
    );
  }

  const executiveSummary = summaryPoints.map((item) => `- ${item}`).join('\n');

  // Key Accomplishments (Completed activities from Daily Log & completed Follow-ups)
  if (completedActivities.length > 0) {
    completedActivities.forEach((act) => {
      keyAccomplishments.push(
        isId
          ? `[SELESAI - ${act.category}] ${act.title} (${act.location}): ${act.workResults || act.description}`
          : `[COMPLETED - ${act.category}] ${act.title} (${act.location}): ${act.workResults || act.description}`
      );
    });
  }
  if (completedFollowUps.length > 0) {
    completedFollowUps.forEach((fu) => {
      keyAccomplishments.push(
        isId
          ? `[Tindak Lanjut Selesai] ${fu.title} (PIC: ${fu.pic}): ${fu.latestUpdate || fu.requiredAction}`
          : `[Completed Action] ${fu.title} (PIC: ${fu.pic}): ${fu.latestUpdate || fu.requiredAction}`
      );
    });
  }
  if (keyAccomplishments.length === 0) {
    keyAccomplishments.push(
      isId
        ? 'Tidak ada kegiatan dengan status selesai pada rentang tanggal ini.'
        : 'No activities with Completed status recorded within this reporting period.'
    );
  }

  // Important Findings (Extracted from Daily Log activities + Lab out-of-spec + Equipment)
  periodActivities.forEach((act) => {
    const text = `${act.title} ${act.workResults} ${act.description}`.toLowerCase();
    const isAnomalous = /highlight|higlight|leak|bocor|anomali|out of spec|trouble|rusak|shock|maintenance|not meet|spesification|kendala|issue|fault/i.test(text);
    if (isAnomalous || act.priority === 'High' || act.priority === 'Critical') {
      importantFindings.push(
        isId
          ? `[Temuan Operasi - ${act.category}] ${act.location}: ${act.title}. Hasil/Temuan: ${act.workResults || act.description}`
          : `[Operational Finding - ${act.category}] ${act.location}: ${act.title}. Finding: ${act.workResults || act.description}`
      );
    }
  });

  if (outOfSpecLab.length > 0) {
    outOfSpecLab.forEach((lab) => {
      importantFindings.push(
        isId
          ? `[Laboratorium Out-of-Spec] ${lab.wellOrUnit} - ${lab.parameterName}: ${lab.value} ${lab.unit} (Spesifikasi: ${lab.minSpec ?? 0} - ${lab.maxSpec ?? 0} ${lab.unit}). Titik: ${lab.samplingPoint}.`
          : `[Laboratory Alert] ${lab.wellOrUnit} - ${lab.parameterName}: ${lab.value} ${lab.unit} (Spec: ${lab.minSpec ?? 0} - ${lab.maxSpec ?? 0} ${lab.unit}). Sampling point: ${lab.samplingPoint}.`
      );
    });
  }
  if (periodEquipment.length > 0) {
    periodEquipment.forEach((eq) => {
      importantFindings.push(
        isId
          ? `[Integritas Peralatan] ${eq.tagNumber} (${eq.name}): ${eq.problemDescription} (Downtime: ${eq.downtimeHours} jam, Status: ${eq.status}).`
          : `[Equipment Reliability] ${eq.tagNumber} (${eq.name}): ${eq.problemDescription} (Downtime: ${eq.downtimeHours} hrs, Status: ${eq.status}).`
      );
    });
  }
  if (periodHSE.filter((h) => h.type !== 'Safe Act').length > 0) {
    periodHSE
      .filter((h) => h.type !== 'Safe Act')
      .forEach((h) => {
        importantFindings.push(
          isId
            ? `[Temuan HSE] Lokasi ${h.location} (${h.type}): ${h.description}. Tindakan: ${h.immediateAction}.`
            : `[HSE Finding] Location ${h.location} (${h.type}): ${h.description}. Action: ${h.immediateAction}.`
        );
      });
  }
  if (importantFindings.length === 0) {
    importantFindings.push(
      isId
        ? 'Seluruh parameter laboratorium dan integritas peralatan berada dalam batas nominal standar.'
        : 'All monitored laboratory parameters and equipment operating parameters were within nominal thresholds.'
    );
  }

  // Outstanding Issues & In-Progress Work
  // 1. In-Progress activities from Daily Work Log
  if (inProgressActivities.length > 0) {
    inProgressActivities.forEach((act) => {
      outstandingIssues.push(
        isId
          ? `[SEDANG BERJALAN - ${act.category}] ${act.title} (${act.location}): ${act.workResults || act.description}`
          : `[IN PROGRESS - ${act.category}] ${act.title} (${act.location}): ${act.workResults || act.description}`
      );
    });
  }
  // 2. Critical & Overdue Follow-ups
  if (criticalActions.length > 0) {
    criticalActions.forEach((fu) => {
      outstandingIssues.push(
        isId
          ? `[TINDAK LANJUT KRITIS] ${fu.title} (PIC: ${fu.pic}, Due: ${fu.dueDate}, Progres: ${fu.progressPercentage}%): ${fu.latestUpdate || fu.findingDescription}`
          : `[CRITICAL ACTION] ${fu.title} (PIC: ${fu.pic}, Due: ${fu.dueDate}, Progress: ${fu.progressPercentage}%): ${fu.latestUpdate || fu.findingDescription}`
      );
    });
  }
  if (overdueFollowUps.length > 0) {
    overdueFollowUps.forEach((fu) => {
      if (fu.priority !== 'Critical') {
        outstandingIssues.push(
          isId
            ? `[TERLAMBAT] ${fu.title} (Batas Waktu: ${fu.dueDate}, PIC: ${fu.pic}): ${fu.requiredAction}`
            : `[OVERDUE] ${fu.title} (Due: ${fu.dueDate}, PIC: ${fu.pic}): ${fu.requiredAction}`
        );
      }
    });
  }
  const pendingActions = activeFollowUps.filter((f) => f.status === 'Pending');
  if (pendingActions.length > 0) {
    pendingActions.forEach((fu) => {
      outstandingIssues.push(
        isId
          ? `[TERTUNDA] ${fu.title} (Departemen: ${fu.department}): Menunggu dukungan material/approval.`
          : `[PENDING] ${fu.title} (Dept: ${fu.department}): Pending operational approval or parts delivery.`
      );
    });
  }
  if (outstandingIssues.length === 0) {
    outstandingIssues.push(
      isId
        ? 'Tidak ada kendala kritis atau pekerjaan tertunda yang belum tertangani.'
        : 'No critical roadblocks or overdue action items currently pending.'
    );
  }

  // Next Week Priorities & Carry-Over
  // Carry over in-progress work
  if (inProgressActivities.length > 0) {
    inProgressActivities.forEach((act) => {
      nextWeekPriorities.push(
        isId
          ? `Lanjutkan penyelesaian pekerjaan berjalan: ${act.title} (${act.location}) - Target penyelesaian & verifikasi hasil.`
          : `Continue execution of ongoing activity: ${act.title} (${act.location}) - Target completion and verification.`
      );
    });
  }
  if (scheduledActivities.length > 0) {
    scheduledActivities.forEach((act) => {
      nextWeekPriorities.push(
        isId
          ? `Eksekusi kegiatan terjadwal: ${act.title} (${act.location}).`
          : `Execute scheduled activity: ${act.title} (${act.location}).`
      );
    });
  }
  if (openFollowUps.length > 0) {
    [...openFollowUps]
      .sort((a, b) => (a.priority === 'Critical' ? -1 : 1))
      .slice(0, 4)
      .forEach((fu) => {
        nextWeekPriorities.push(
          isId
            ? `Penyelesaian tindak lanjut: ${fu.title} (Target: ${fu.dueDate}, PIC: ${fu.pic}).`
            : `Close-out action item: ${fu.title} (Target: ${fu.dueDate}, PIC: ${fu.pic}).`
        );
      });
  }
  if (periodEquipment.some((e) => e.status === 'Under Observation' || e.status === 'Awaiting Spares')) {
    nextWeekPriorities.push(
      isId
        ? 'Monitoring intensif dan inspeksi berkala pada unit peralatan rotating under observation.'
        : 'Conduct follow-up vibration monitoring and spectral analysis on rotating equipment under observation.'
    );
  }
  if (nextWeekPriorities.length === 0) {
    nextWeekPriorities.push(
      isId
        ? 'Lanjutkan monitoring rutin produksi, analisis lab harian, dan koordinasi operasional.'
        : 'Continue daily production monitoring, chemical dosage QA/QC, and field surveillance.'
    );
  }

  // Construct markdown preview
  let rawMarkdownContent = '';
  if (format === 'executive') {
    rawMarkdownContent = `# ${title}
**${isId ? 'Penulis' : 'Author'}:** ${author} | **${isId ? 'Periode' : 'Period'}:** ${startDate} - ${endDate} | **Format:** ${format.toUpperCase()}

## 1. ${isId ? 'Ringkasan Eksekutif' : 'Executive Summary'}
${executiveSummary}

## 2. ${isId ? 'Pencapaian Utama (Key Accomplishments)' : 'Key Accomplishments'}
${keyAccomplishments.map((item) => `- ${item}`).join('\n')}

## 3. ${isId ? 'Temuan & Observasi Kunci (Important Findings)' : 'Important Findings & Anomalies'}
${importantFindings.map((item) => `- ${item}`).join('\n')}

## 4. ${isId ? 'Isu yang Masih Tertunda (Outstanding Issues)' : 'Outstanding Issues & Action Items'}
${outstandingIssues.map((item) => `- ${item}`).join('\n')}

## 5. ${isId ? 'Prioritas Minggu Depan (Next Week Priorities)' : "Next Week's Operational Priorities"}
${nextWeekPriorities.map((item) => `- ${item}`).join('\n')}
`;
  } else if (format === 'detailed') {
    rawMarkdownContent = `# ${title}
**${isId ? 'Penulis' : 'Author'}:** ${author} | **${isId ? 'Periode' : 'Period'}:** ${startDate} - ${endDate}

## 1. ${isId ? 'Ringkasan Operasional Lengkap' : 'Comprehensive Operational Summary'}
${executiveSummary}

## 2. ${isId ? 'Pekerjaan Selesai (Completed Work)' : 'Completed Work Activities'}
${
  completedActivities.length > 0
    ? completedActivities
        .map(
          (a) =>
            `### ${a.title} (${a.activityDate} ${a.activityTime})\n- **${isId ? 'Kategori' : 'Category'}:** ${a.category} | **${isId ? 'Lokasi' : 'Location'}:** ${a.location}\n- **${isId ? 'Hasil Kerja' : 'Results'}:** ${a.workResults}\n- **${isId ? 'Peralatan/PIC' : 'Equipment/PIC'}:** ${a.relatedEquipment || '-'} / ${a.relatedPersonOrDept}`
        )
        .join('\n\n')
    : isId
    ? '*Tidak ada kegiatan berstatus selesai pada periode ini.*'
    : '*No completed activities recorded during this period.*'
}

## 3. ${isId ? 'Pekerjaan Sedang Berjalan (Work In Progress)' : 'Work In Progress'}
${
  inProgressActivities.length > 0
    ? inProgressActivities
        .map(
          (a) =>
            `- **${a.title}** (${a.activityDate} ${a.activityTime} · ${a.location}) - PIC: ${a.relatedPersonOrDept}. ${a.workResults ? `Temuan/Progres: ${a.workResults}. ` : ''}${a.description}`
        )
        .join('\n')
    : isId
    ? '*Tidak ada pekerjaan aktif yang sedang berjalan.*'
    : '*No in-progress activities recorded.*'
}

## 4. ${isId ? 'Sorotan Pemantauan Laboratorium' : 'Laboratory & Quality Highlights'}
${
  periodLab.length > 0
    ? periodLab
        .map(
          (l) =>
            `- **${l.sampleDate} ${l.sampleTime}** | ${l.wellOrUnit} | **${l.parameterName}**: ${l.value} ${l.unit} [${l.status}] - *${l.samplingPoint}* (${l.remarks || ''})`
        )
        .join('\n')
    : isId
    ? '*Tidak ada data laboratorium pada periode ini.*'
    : '*No laboratory test data recorded for this period.*'
}

## 5. ${isId ? 'Peralatan & Troubleshooting' : 'Equipment Integrity & Troubleshooting'}
${
  periodEquipment.length > 0
    ? periodEquipment
        .map(
          (e) =>
            `- **${e.tagNumber} (${e.name})** [Status: ${e.status}] - Downtime: ${e.downtimeHours} jam. Masalah: ${e.problemDescription}. Tindakan: ${e.actionTaken}.`
        )
        .join('\n')
    : isId
    ? '*Tidak ada insiden peralatan tercatat.*'
    : '*No equipment failure or troubleshooting events recorded.*'
}

## 6. ${isId ? 'Observasi HSE & Keselamatan' : 'HSE & Safety Observations'}
${
  periodHSE.length > 0
    ? periodHSE
        .map(
          (h) =>
            `- **${h.date}** [${h.type} - Severity: ${h.severity}] Lokasi: ${h.location}. Deskripsi: ${h.description}. Tindakan: ${h.immediateAction} (Status: ${h.status}).`
        )
        .join('\n')
    : isId
    ? '*Nol observasi keselamatan dilaporkan.*'
    : '*Zero HSE incident / observations recorded.*'
}

## 7. ${isId ? 'Daftar Tindak Lanjut Terbuka' : 'Outstanding Action Items'}
${
  openFollowUps.length > 0
    ? openFollowUps
        .map(
          (f) =>
            `- [${f.priority.toUpperCase()}] **${f.title}** | PIC: ${f.pic} (${f.department}) | Batas: ${f.dueDate} | Progres: ${f.progressPercentage}% | Catatan: ${f.latestUpdate}`
        )
        .join('\n')
    : isId
    ? '*Seluruh tindak lanjut telah diselesaikan.*'
    : '*All operational action items closed out.*'
}
`;
  } else {
    // presentation format
    rawMarkdownContent = `# ${title}
## ${isId ? 'Sorotan Utama Rapat Operasi' : 'Operational Meeting Presentation Deck'}
**${isId ? 'Disusun oleh' : 'Compiled by'}:** ${author} | **${isId ? 'Tanggal' : 'Date'}:** ${getTodayDateStr()}

---

### Slide 1: ${isId ? 'Status Operasi & KPI Mingguan' : 'Operational Status & Weekly KPIs'}
- **${isId ? 'Total Aktivitas' : 'Total Activities'}:** ${periodActivities.length} (${completedActivities.length} ${isId ? 'selesai' : 'completed'}, ${inProgressActivities.length} ${isId ? 'berjalan' : 'in-progress'})
- **${isId ? 'Observasi HSE' : 'HSE Observations'}:** ${periodHSE.length} ${isId ? 'observasi' : 'observations'} (${periodHSE.filter((h) => h.type !== 'Safe Act' && h.status !== 'Closed').length} ${isId ? 'temuan aktif' : 'open findings'})
- **${isId ? 'Kualitas Fluida Lab' : 'Lab Fluid Quality'}:** ${inSpecLab.length} In-Spec / ${outOfSpecLab.length} Out-of-Spec
- **${isId ? 'Tindak Lanjut Terbuka' : 'Open Action Items'}:** ${openFollowUps.length} (${criticalActions.length} Critical, ${overdueFollowUps.length} Overdue)

---

### Slide 2: ${isId ? 'Pencapaian & Hasil Kunci' : 'Key Results & Accomplishments'}
${keyAccomplishments.map((item) => `- ${item}`).join('\n')}

---

### Slide 3: ${isId ? 'Isu yang Memerlukan Perhatian Manajemen' : 'Issues Requiring Management Attention'}
${outstandingIssues.map((item) => `- ${item}`).join('\n')}

---

### Slide 4: ${isId ? 'Keputusan & Dukungan yang Dibutuhkan' : 'Required Decisions & Management Support'}
${
  periodMeetings.length > 0
    ? periodMeetings
        .map(
          (m) =>
            `- Dari ${m.title}: ${m.decisionsMade}`
        )
        .join('\n')
    : criticalActions.length > 0 || inProgressActivities.length > 0
    ? [
        ...criticalActions.map((f) => `- [${f.priority}] ${f.title}: ${f.requiredAction} (PIC: ${f.pic})`),
        ...inProgressActivities.map((a) => `- [In Progress] ${a.title} (${a.location}): ${a.workResults || a.description}`),
      ].join('\n')
    : isId
    ? '- Tidak ada keputusan rapat atau eskalasi dukungan manajemen tambahan yang tercatat pada periode ini.'
    : '- No additional meeting decisions or management escalation items recorded for this period.'
}
`;
  }

  return {
    id: reportId,
    title,
    startDate,
    endDate,
    format,
    language,
    author,
    status: 'Draft',
    executiveSummary,
    keyAccomplishments,
    importantFindings,
    outstandingIssues,
    nextWeekPriorities,
    rawMarkdownContent,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
}
