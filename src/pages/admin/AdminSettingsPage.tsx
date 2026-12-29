import React, { useState } from 'react';
import {
  Database,
  Sparkles,
  ScanLine,
  RotateCcw,
  Activity,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  ShieldAlert,
  Loader2,
} from 'lucide-react';
import { PageHeader } from '../../components/common/PageHeader';
import { ConfirmDialog } from '../../components/common/ConfirmDialog';
import { useApp } from '../../store/AppContext';
import { runtimeConfig } from '../../lib/supabase';
import { runSupabaseDiagnostics, type SupabaseDiagnosticsReport } from '../../lib/supabaseDb';

export const AdminSettingsPage: React.FC = () => {
  const { isLiveSupabase, activeTariff, resetDemoData } = useApp();
  const [confirmReset, setConfirmReset] = useState(false);
  const [checking, setChecking] = useState(false);
  const [report, setReport] = useState<SupabaseDiagnosticsReport | null>(null);

  const handleRunDiagnostics = async () => {
    setChecking(true);
    try {
      const res = await runSupabaseDiagnostics();
      setReport(res);
    } finally {
      setChecking(false);
    }
  };

  const items = [
    {
      label: 'Database & Authentication',
      status: isLiveSupabase ? 'Live Supabase Configured' : 'Demo Mode (localStorage)',
      ok: isLiveSupabase,
      icon: Database,
      detail: 'Configure VITE_SUPABASE_URL & VITE_SUPABASE_ANON_KEY in .env to connect live PostgreSQL + RLS.',
    },
    {
      label: 'AI Complaint Intelligence',
      status: runtimeConfig.hasLiveHfAi ? 'Live Hugging Face Proxy' : 'Deterministic Bilingual Fallback',
      ok: runtimeConfig.hasLiveHfAi,
      icon: Sparkles,
      detail: 'Configure VITE_HF_API_ENDPOINT (recommended server proxy) for live zero-shot inference.',
    },
    {
      label: 'OCR Document Assistant',
      status: runtimeConfig.hasLiveOcr ? 'Live OCR Endpoint' : 'Client Demo Preview',
      ok: runtimeConfig.hasLiveOcr,
      icon: ScanLine,
      detail: 'Configure VITE_OCR_API_ENDPOINT for optical text extraction from uploaded RC/DL scans.',
    },
  ];

  return (
    <div className="space-y-6 animate-fade-in max-w-5xl">
      <PageHeader
        title="Authority Portal Settings"
        description="Inspect live Supabase connection, database tables, authentication, RLS status, and demo controls."
        breadcrumbs={[{ label: 'Authority', to: '/admin' }, { label: 'Settings' }]}
      />

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {items.map((item) => {
          const Icon = item.icon;
          return (
            <div key={item.label} className="vs-card p-5 space-y-2 border-t-4 border-t-navy">
              <div className="flex items-center gap-2 text-navy font-bold text-sm">
                <Icon className="h-4 w-4 text-saffron-600" />
                <span>{item.label}</span>
              </div>
              <p className={`text-xs font-bold ${item.ok ? 'text-indiaGreen-700' : 'text-saffron-700'}`}>
                {item.status}
              </p>
              <p className="text-xs text-slate-600 leading-relaxed">{item.detail}</p>
            </div>
          );
        })}
      </div>

      {/* Live Supabase 4-Part Diagnostics Panel */}
      <div className="vs-card p-5 space-y-4 border-t-4 border-t-saffron">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-bold text-navy text-base flex items-center gap-2">
              <Activity className="h-5 w-5 text-saffron-600" />
              Supabase Live Diagnostics
            </h3>
            <p className="text-xs text-slate-600 mt-0.5">
              Tests live connection, checks all 23 migration tables (001–006), verifies Auth endpoint, and flags RLS errors.
            </p>
          </div>
          <button
            type="button"
            disabled={checking}
            onClick={handleRunDiagnostics}
            className="vs-btn-primary text-xs py-2"
          >
            {checking ? <Loader2 className="h-4 w-4 animate-spin" /> : <Activity className="h-4 w-4" />}
            {checking ? 'Checking Supabase...' : 'Run Diagnostics'}
          </button>
        </div>

        {report && (
          <div className="space-y-4 pt-2 border-t border-slate-200">
            {/* Summary 4-Card Strip */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
              <div className={`rounded-md border p-3 ${report.connectionOk ? 'bg-indiaGreen-50 border-indiaGreen/30' : 'bg-red-50 border-red-200'}`}>
                <p className="font-bold flex items-center gap-1.5 text-navy">
                  {report.connectionOk ? <CheckCircle2 className="h-4 w-4 text-indiaGreen" /> : <XCircle className="h-4 w-4 text-red-700" />}
                  Connection
                </p>
                <p className="mt-1 text-slate-700">{report.connectionOk ? 'SUCCESS' : 'FAILED'}</p>
              </div>

              <div className="rounded-md border bg-slate-50 border-slate-200 p-3">
                <p className="font-bold text-navy">Database Tables Found</p>
                <p className="mt-1 text-lg font-extrabold text-navy tabular-nums">
                  {report.tablesFound} / {report.tablesChecked}
                </p>
              </div>

              <div className={`rounded-md border p-3 ${report.authOk ? 'bg-indiaGreen-50 border-indiaGreen/30' : 'bg-amber-50 border-amber-200'}`}>
                <p className="font-bold flex items-center gap-1.5 text-navy">
                  {report.authOk ? <CheckCircle2 className="h-4 w-4 text-indiaGreen" /> : <AlertTriangle className="h-4 w-4 text-amber-700" />}
                  Authentication
                </p>
                <p className="mt-1 text-slate-700">{report.authOk ? 'WORKING' : 'FAILED / UNCONFIGURED'}</p>
              </div>

              <div className={`rounded-md border p-3 ${report.rlsErrors.length === 0 ? 'bg-indiaGreen-50 border-indiaGreen/30' : 'bg-red-50 border-red-200'}`}>
                <p className="font-bold flex items-center gap-1.5 text-navy">
                  <ShieldAlert className={`h-4 w-4 ${report.rlsErrors.length === 0 ? 'text-indiaGreen' : 'text-red-700'}`} />
                  RLS Errors
                </p>
                <p className="mt-1 text-lg font-extrabold tabular-nums text-navy">{report.rlsErrors.length}</p>
              </div>
            </div>

            <div className="rounded-md bg-slate-50 border border-slate-200 p-3 text-xs space-y-1 text-slate-700">
              <p><strong>Connection:</strong> {report.connectionMessage}</p>
              <p><strong>Auth:</strong> {report.authMessage}</p>
              {report.tablesMissing.length > 0 && (
                <p className="text-red-700">
                  <strong>Missing Tables ({report.tablesMissing.length}):</strong> {report.tablesMissing.join(', ')}
                </p>
              )}
              {report.rlsErrors.length > 0 && (
                <p className="text-amber-900">
                  <strong>RLS Restricted Tables ({report.rlsErrors.length}):</strong>{' '}
                  {report.rlsErrors.map((e) => `${e.table} (${e.code || 'RLS'})`).join(', ')}
                </p>
              )}
            </div>

            {report.tableResults.length > 0 && (
              <div className="overflow-x-auto border rounded-md">
                <table className="vs-table text-xs">
                  <thead>
                    <tr>
                      <th>Table</th>
                      <th>Status</th>
                      <th>Rows</th>
                      <th>Code / Message</th>
                    </tr>
                  </thead>
                  <tbody>
                    {report.tableResults.map((row) => (
                      <tr key={row.table}>
                        <td className="font-mono font-semibold text-navy">{row.table}</td>
                        <td>
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                              row.status === 'ok'
                                ? 'bg-indiaGreen-50 text-indiaGreen-700'
                                : row.status === 'rls_blocked'
                                  ? 'bg-amber-100 text-amber-900'
                                  : 'bg-red-100 text-red-700'
                            }`}
                          >
                            {row.status.replace('_', ' ')}
                          </span>
                        </td>
                        <td className="tabular-nums">{row.rowCount ?? '—'}</td>
                        <td className="text-slate-600">{row.message ? `${row.code ? `[${row.code}] ` : ''}${row.message}` : 'Accessible'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </div>

      <div className="vs-card p-5 space-y-2">
        <h3 className="font-bold text-navy text-sm">Active Tariff Version</h3>
        <p className="text-sm text-slate-700">
          <code className="font-mono font-bold text-navy">{activeTariff.versionCode}</code> — {activeTariff.title} (
          {activeTariff.isSampleDemo ? 'SAMPLE / DEMO' : 'Official Configured'}).
        </p>
      </div>

      <div className="vs-card p-5 flex flex-wrap items-center justify-between gap-3 border-l-4 border-l-saffron">
        <div>
          <p className="font-bold text-sm text-navy">Reset Local Demo Dataset</p>
          <p className="text-xs text-slate-600">Restore sample drivers, complaints, tariffs, and audit logs to initial seed state.</p>
        </div>
        <button type="button" onClick={() => setConfirmReset(true)} className="vs-btn-outline text-xs">
          <RotateCcw className="h-4 w-4" /> Reset Demo Data
        </button>
      </div>

      <ConfirmDialog
        open={confirmReset}
        title="Reset All Demo Records?"
        message="This restores all local sample records to their initial seed state. Any test approvals, complaints, or tariffs added locally will be cleared."
        confirmLabel="Confirm Reset"
        variant="saffron"
        onConfirm={resetDemoData}
        onCancel={() => setConfirmReset(false)}
      />
    </div>
  );
};
