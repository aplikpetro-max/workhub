import React from 'react';
import { WeeklyReportRecord, UserProfile } from '../../types';

interface PrintableReportProps {
  report: WeeklyReportRecord;
  userProfile: UserProfile;
}

export const PrintableReport: React.FC<PrintableReportProps> = ({ report, userProfile }) => {
  return (
    <div className="print-only hidden font-serif text-black p-8 max-w-4xl mx-auto leading-relaxed text-sm bg-white">
      {/* Official Oil & Gas Header */}
      <div className="border-b-2 border-black pb-4 mb-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-xl font-bold uppercase tracking-wider text-black">
              {userProfile.company}
            </h1>
            <p className="text-xs font-semibold text-neutral-700">
              {userProfile.facility} · FIELD OPERATIONS & LABORATORY
            </p>
          </div>
          <div className="text-right text-xs">
            <p className="font-mono font-bold">DOC REF: {report.id}</p>
            <p className="text-neutral-600">DATE: {new Date().toISOString().split('T')[0]}</p>
          </div>
        </div>
      </div>

      {/* Report Title */}
      <div className="text-center mb-6">
        <h2 className="text-lg font-bold uppercase underline">
          {report.title}
        </h2>
        <p className="text-xs mt-1 text-neutral-600 font-mono">
          REPORTING PERIOD: {report.startDate} TO {report.endDate} · FORMAT: {report.format.toUpperCase()}
        </p>
      </div>

      {/* Author & Approvals Grid */}
      <div className="grid grid-cols-2 gap-4 border border-black p-3 mb-6 text-xs font-sans">
        <div>
          <span className="font-bold">PREPARED BY:</span> {report.author} ({userProfile.title})
        </div>
        <div>
          <span className="font-bold">STATUS:</span> {report.status.toUpperCase()}
        </div>
      </div>

      {/* Executive Summary */}
      <div className="mb-6">
        <h3 className="font-bold text-sm uppercase border-b border-neutral-400 pb-1 mb-2">
          1. Operational Summary
        </h3>
        <ul className="list-disc pl-5 space-y-1">
          {report.executiveSummary
            .split('\n')
            .map((line) => line.replace(/^\s*[-•*]\s+/, '').trim())
            .filter(Boolean)
            .map((item, idx) => (
              <li key={idx} className="text-neutral-800">
                {item}
              </li>
            ))}
        </ul>
      </div>

      {/* Key Accomplishments */}
      <div className="mb-6">
        <h3 className="font-bold text-sm uppercase border-b border-neutral-400 pb-1 mb-2">
          2. Key Accomplishments & Completed Work
        </h3>
        <ul className="list-disc pl-5 space-y-1">
          {report.keyAccomplishments.map((item, idx) => (
            <li key={idx} className="text-neutral-800">
              {item}
            </li>
          ))}
        </ul>
      </div>

      {/* Important Findings */}
      <div className="mb-6">
        <h3 className="font-bold text-sm uppercase border-b border-neutral-400 pb-1 mb-2">
          3. Important Findings & Laboratory / Equipment Anomalies
        </h3>
        <ul className="list-disc pl-5 space-y-1">
          {report.importantFindings.map((item, idx) => (
            <li key={idx} className="text-neutral-800">
              {item}
            </li>
          ))}
        </ul>
      </div>

      {/* Outstanding Issues */}
      <div className="mb-6">
        <h3 className="font-bold text-sm uppercase border-b border-neutral-400 pb-1 mb-2">
          4. Outstanding Issues & Corrective Action Items
        </h3>
        <ul className="list-disc pl-5 space-y-1">
          {report.outstandingIssues.map((item, idx) => (
            <li key={idx} className="text-neutral-800">
              {item}
            </li>
          ))}
        </ul>
      </div>

      {/* Next Week's Priorities */}
      <div className="mb-8">
        <h3 className="font-bold text-sm uppercase border-b border-neutral-400 pb-1 mb-2">
          5. Next Week's Operational Priorities
        </h3>
        <ul className="list-disc pl-5 space-y-1">
          {report.nextWeekPriorities.map((item, idx) => (
            <li key={idx} className="text-neutral-800">
              {item}
            </li>
          ))}
        </ul>
      </div>

      {/* Sign-off signatures box */}
      <div className="grid grid-cols-2 gap-12 pt-8 border-t border-black text-center text-xs mt-12">
        <div>
          <p className="font-bold mb-12">PREPARED BY:</p>
          <p className="font-bold underline">{report.author}</p>
          <p className="text-neutral-600">{userProfile.title}</p>
        </div>
        <div>
          <p className="font-bold mb-12">ACKNOWLEDGED / APPROVED BY:</p>
          <p className="font-bold underline">___________________________</p>
          <p className="text-neutral-600">Operations Superintendent / Field Manager</p>
        </div>
      </div>
    </div>
  );
};
