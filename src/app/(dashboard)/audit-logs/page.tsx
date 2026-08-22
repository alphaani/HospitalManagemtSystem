import { redirect } from "next/navigation";
import { getSessionFromCookies } from "@/lib/auth/session";
import { getAuditLogsByHospital } from "@/server/data-access/audit-logs";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import { formatDateTime } from "@/lib/utils";
import { ShieldAlert, User } from "lucide-react";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Audit Trail" };

const ACTION_COLORS: Record<string, string> = {
  LOGIN: "bg-emerald-100 text-emerald-800 border-emerald-200",
  LOGOUT: "bg-slate-100 text-slate-700 border-slate-200",
  PATIENT_CREATED: "bg-blue-100 text-blue-800 border-blue-200",
  PATIENT_VIEWED: "bg-teal-100 text-teal-800 border-teal-200",
  PATIENT_UPDATED: "bg-amber-100 text-amber-800 border-amber-200",
  STAFF_CREATED: "bg-purple-100 text-purple-800 border-purple-200",
  STAFF_UPDATED: "bg-indigo-100 text-indigo-800 border-indigo-200",
  DEPARTMENT_UPDATED: "bg-rose-100 text-rose-800 border-rose-200",
  FINANCIAL_TRANSACTION: "bg-yellow-100 text-yellow-800 border-yellow-200",
};

export default async function AuditLogsPage() {
  const session = await getSessionFromCookies();
  if (!session) redirect("/login");

  const result = await getAuditLogsByHospital(session.hospitalId, { limit: 100 });
  const logs = result.data as Array<{
    id: string;
    action: string;
    entity: string;
    entityId: string | null;
    description: string | null;
    ipAddress: string | null;
    createdAt: Date;
    user: { name: string; email: string; systemRole: string } | null;
  }>;

  return (
    <div className="space-y-6 max-w-[1400px]">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
          <ShieldAlert className="h-6 w-6 text-teal-600" />
          Security Audit Trail
        </h1>
        <p className="text-sm text-slate-500 mt-0.5">
          Immutable, hospital-scoped audit logs for HIPAA/GDPR regulatory compliance and security monitoring
        </p>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white overflow-hidden shadow-sm">
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead className="w-[180px]">Timestamp</TableHead>
              <TableHead>Action</TableHead>
              <TableHead>Entity</TableHead>
              <TableHead>User</TableHead>
              <TableHead className="w-[380px]">Description</TableHead>
              <TableHead>IP Address</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {logs.length === 0 ? (
              <TableRow>
                <TableCell colSpan={6} className="text-center py-12 text-slate-400">
                  No audit logs recorded
                </TableCell>
              </TableRow>
            ) : (
              logs.map((log) => (
                <TableRow key={log.id}>
                  <TableCell>
                    <span className="text-xs text-slate-600 font-mono">
                      {formatDateTime(log.createdAt)}
                    </span>
                  </TableCell>
                  <TableCell>
                    <span
                      className={`inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-semibold ${
                        ACTION_COLORS[log.action] || "bg-slate-100 text-slate-700 border-slate-200"
                      }`}
                    >
                      {log.action}
                    </span>
                  </TableCell>
                  <TableCell>
                    <span className="text-xs font-medium text-slate-700">{log.entity}</span>
                  </TableCell>
                  <TableCell>
                    {log.user ? (
                      <div className="flex items-center gap-1.5">
                        <User className="h-3 w-3 text-slate-400" />
                        <span className="text-xs font-medium text-slate-700">{log.user.name}</span>
                      </div>
                    ) : (
                      <span className="text-xs text-slate-400 italic">System</span>
                    )}
                  </TableCell>
                  <TableCell>
                    <p className="text-xs text-slate-600 truncate max-w-[360px]">
                      {log.description || "—"}
                    </p>
                  </TableCell>
                  <TableCell>
                    <span className="text-xs font-mono text-slate-400">
                      {log.ipAddress || "127.0.0.1"}
                    </span>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
