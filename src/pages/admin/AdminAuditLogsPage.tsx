import React from 'react';
import { ClipboardList } from 'lucide-react';
import { useApp } from '../../store/AppContext';
import { formatDateTime } from '../../lib/exportUtils';

export const AdminAuditLogsPage: React.FC = () => {
  const { auditLogs } = useApp();

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-2xl font-bold text-navy flex items-center gap-2">
          <ClipboardList className="h-6 w-6 text-saffron-600" />
          <span>Administrative Audit Logs</span>
        </h2>
        <p className="text-sm text-slate-600 mt-0.5">
          Every sensitive action — driver approvals, rejections, tariff activations, and complaint reviews — is recorded here.
        </p>
      </div>

      <div className="vs-card overflow-x-auto">
        <table className="w-full text-sm text-left">
          <thead className="bg-navy text-white text-xs uppercase">
            <tr>
              <th className="px-4 py-3">Timestamp</th>
              <th className="px-4 py-3">Action</th>
              <th className="px-4 py-3">Entity</th>
              <th className="px-4 py-3">Actor</th>
              <th className="px-4 py-3">Details</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200">
            {auditLogs.map((log) => (
              <tr key={log.id} className="hover:bg-slate-50">
                <td className="px-4 py-3 text-xs text-slate-500 whitespace-nowrap">{formatDateTime(log.createdAt)}</td>
                <td className="px-4 py-3 font-mono text-xs font-bold text-navy">{log.action}</td>
                <td className="px-4 py-3 text-xs">
                  <span className="uppercase text-slate-500">{log.entityType}:</span>{' '}
                  <strong className="font-mono">{log.entityId}</strong>
                </td>
                <td className="px-4 py-3 text-xs">{log.actorName}</td>
                <td className="px-4 py-3 text-xs text-slate-700">{log.details}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};
