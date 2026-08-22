import { redirect } from "next/navigation";
import { getSessionFromCookies } from "@/lib/auth/session";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Shield, User } from "lucide-react";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Settings" };

export default async function SettingsPage() {
  const session = await getSessionFromCookies();
  if (!session) redirect("/login");

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Account & System Settings</h1>
        <p className="text-sm text-slate-500 mt-0.5">
          Manage your personal profile, active permissions, and security preferences.
        </p>
      </div>

      {/* User Info */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <User className="h-4 w-4 text-teal-600" />
            Active Session Profile
          </CardTitle>
          <CardDescription>Details derived from your verified security token</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
            <div>
              <p className="text-xs text-slate-400">Full Name</p>
              <p className="font-semibold text-slate-800">{session.name}</p>
            </div>
            <div>
              <p className="text-xs text-slate-400">Email Address</p>
              <p className="font-semibold text-slate-800">{session.email}</p>
            </div>
            <div>
              <p className="text-xs text-slate-400">Assigned System Role</p>
              <Badge variant="outline" className="mt-0.5 font-semibold text-teal-700 bg-teal-50 border-teal-200">
                {session.role}
              </Badge>
            </div>
            <div>
              <p className="text-xs text-slate-400">Hospital Tenant ID</p>
              <code className="text-xs font-mono text-slate-600 bg-slate-100 px-1.5 py-0.5 rounded">
                {session.hospitalId}
              </code>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Permissions Breakdown */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <Shield className="h-4 w-4 text-teal-600" />
            Granted Security Permissions ({session.permissions?.length || 0})
          </CardTitle>
          <CardDescription>RBAC permissions active on your current session</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex flex-wrap gap-1.5">
            {session.permissions?.map((perm) => (
              <code
                key={perm}
                className="text-[11px] font-mono bg-slate-100 text-slate-700 border border-slate-200 px-2 py-1 rounded"
              >
                {perm}
              </code>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
