import React, { useMemo } from 'react';
import { Sparkles, ShieldCheck, AlertTriangle } from 'lucide-react';
import { PageHeader } from '../../components/common/PageHeader';
import { StatCard } from '../../components/common/StatCard';
import { CategoryBarChart } from '../../components/common/SimpleCharts';
import { StatusBadge } from '../../components/common/StatusBadge';
import { useApp } from '../../store/AppContext';
import { runtimeConfig } from '../../lib/supabase';

export const AdminAiIntelligencePage: React.FC = () => {
  const { complaints, drivers } = useApp();

  const stats = useMemo(() => {
    const avgConf =
      complaints.length > 0
        ? Math.round(
            (complaints.reduce((s, c) => s + c.analysis.aiConfidence, 0) / complaints.length) * 100
          )
        : 0;
    const humanReviewed = complaints.filter((c) => Boolean(c.humanReviewedBy)).length;
    const ocrFlags = drivers.reduce(
      (sum, d) => sum + d.documents.reduce((acc, doc) => acc + doc.ocrMismatchFlags.length, 0),
      0
    );

    const deptCounts: Record<string, number> = {};
    for (const c of complaints) {
      deptCounts[c.analysis.aiSuggestedDepartment] =
        (deptCounts[c.analysis.aiSuggestedDepartment] || 0) + 1;
    }

    return {
      avgConf,
      humanReviewed,
      ocrFlags,
      deptData: Object.entries(deptCounts).map(([label, value], i) => ({
        label,
        value,
        color: ['#183153', '#F28C28', '#138808', '#DC2626', '#64748B'][i % 5],
      })),
    };
  }, [complaints, drivers]);

  return (
    <div className="space-y-6 animate-fade-in">
      <PageHeader
        title="AI Intelligence & Governance"
        description="Decision-support summaries from Complaint Triage AI and OCR Document Assistant — strictly supervised by human officers."
        badge={runtimeConfig.hasLiveHfAi ? 'LIVE HF API' : 'DEMO CLASSIFIER'}
        breadcrumbs={[{ label: 'Authority', to: '/admin' }, { label: 'AI Intelligence' }]}
      />

      <div className="rounded-md border border-indiaGreen/30 bg-indiaGreen-50 p-4 flex items-start gap-2.5 text-sm text-indiaGreen-700">
        <ShieldCheck className="h-5 w-5 shrink-0 mt-0.5" />
        <span>
          <strong>Human-in-the-Loop Safeguard:</strong> AI in VahanaSetu <strong>never</strong> automatically
          punishes, suspends, fines, or blacklists any driver. Every category, priority, and OCR mismatch
          requires manual review by an authorized administrator.
        </span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <StatCard label="Avg Triage Confidence" value={`${stats.avgConf}%`} icon={Sparkles} accent="saffron" />
        <StatCard label="Human-Reviewed Cases" value={`${stats.humanReviewed} / ${complaints.length}`} icon={ShieldCheck} accent="green" />
        <StatCard label="OCR Mismatch Flags" value={stats.ocrFlags} icon={AlertTriangle} accent="red" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-5 vs-card p-5 space-y-3">
          <h3 className="font-bold text-navy text-sm">AI-Suggested Department Routing</h3>
          <CategoryBarChart data={stats.deptData} />
        </div>

        <div className="lg:col-span-7 vs-card overflow-hidden">
          <div className="px-5 py-3.5 bg-slate-50 border-b border-slate-200 font-bold text-navy text-sm">
            Recent AI Triage Outputs
          </div>
          <div className="divide-y divide-slate-200">
            {complaints.map((c) => (
              <div key={c.id} className="p-4 space-y-1.5 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-mono font-bold text-navy">{c.referenceNumber}</span>
                  <div className="flex items-center gap-2">
                    <span className="rounded bg-navy-50 px-2 py-0.5 font-semibold text-navy">
                      {c.analysis.aiMode.toUpperCase()} &bull; {Math.round(c.analysis.aiConfidence * 100)}%
                    </span>
                    <StatusBadge status={c.analysis.aiSuggestedPriority} />
                  </div>
                </div>
                <p className="text-slate-700">{c.analysis.aiSummary}</p>
                <p className="text-slate-500">
                  Suggested Dept: <strong>{c.analysis.aiSuggestedDepartment}</strong>
                </p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
