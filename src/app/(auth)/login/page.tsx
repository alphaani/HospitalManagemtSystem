"use client";

import React, { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Activity, Lock, Mail, AlertCircle, Shield, ArrowRight, Building2 } from "lucide-react";

const DEMO_ACCOUNTS = [
  { role: "HOSPITAL_ADMIN", name: "Dr. Vance", email: "admin@apexhealth.org", password: "Admin@Apex2025!", label: "Admin", hosp: "Apex" },
  { role: "DOCTOR", name: "Dr. Hayes", email: "dr.hayes@apexhealth.org", password: "Doctor@Apex2025!", label: "Doctor", hosp: "Apex" },
  { role: "NURSE", name: "S. Jenkins", email: "s.jenkins@apexhealth.org", password: "Nurse@Apex2025!", label: "Nurse", hosp: "Apex" },
  { role: "RECEPTIONIST", name: "M. Holloway", email: "reception@apexhealth.org", password: "Recept@Apex2025!", label: "Reception", hosp: "Apex" },
  { role: "LAB_TECHNICIAN", name: "P. Sharma", email: "p.sharma@apexhealth.org", password: "LabTech@Apex2025!", label: "Lab Tech", hosp: "Apex" },
  { role: "PHARMACIST", name: "D. Chen", email: "d.chen@apexhealth.org", password: "Pharma@Apex2025!", label: "Pharmacist", hosp: "Apex" },
  { role: "ACCOUNTANT", name: "C. Oswald", email: "c.oswald@apexhealth.org", password: "Account@Apex2025!", label: "Accountant", hosp: "Apex" },
  { role: "CASHIER", name: "J. Okoro", email: "j.okoro@apexhealth.org", password: "Cashier@Apex2025!", label: "Cashier", hosp: "Apex" },
  { role: "DEPARTMENT_MANAGER", name: "Dr. Park", email: "l.park@apexhealth.org", password: "Manager@Apex2025!", label: "Dept Mgr", hosp: "Apex" },
  { role: "HOSPITAL_ADMIN", name: "Dr. Brooks (Hospital B)", email: "admin@metrogeneral.org", password: "AdminB@Metro2025!", label: "Hosp B Admin", hosp: "Metro" },
];

export default function LoginPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const callbackUrl = searchParams.get("callbackUrl") || "/dashboard";

  const [email, setEmail] = useState("admin@apexhealth.org");
  const [password, setPassword] = useState("Admin@Apex2025!");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleLogin(e?: React.FormEvent) {
    if (e) e.preventDefault();
    setIsLoading(true);
    setError(null);

    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });

      const data = await res.json();

      if (!res.ok || !data.success) {
        setError(data.error?.message || "Invalid credentials. Please try again.");
        setIsLoading(false);
        return;
      }

      router.push(callbackUrl);
      router.refresh();
    } catch {
      setError("Network error occurred during login. Please try again.");
      setIsLoading(false);
    }
  }

  function applyDemo(acc: typeof DEMO_ACCOUNTS[0]) {
    setEmail(acc.email);
    setPassword(acc.password);
    setError(null);
  }

  return (
    <div className="min-h-screen flex flex-col justify-center items-center bg-gradient-to-br from-slate-900 via-slate-800 to-teal-950 p-4 sm:p-6 text-slate-100">
      <div className="w-full max-w-md space-y-6">
        {/* Header Branding */}
        <div className="text-center space-y-2">
          <div className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-teal-500 shadow-lg shadow-teal-500/30 mb-2">
            <Activity className="h-7 w-7 text-white" strokeWidth={2.5} />
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-white">
            Apex Health HMS
          </h1>
          <p className="text-sm text-slate-400">
            Secure Multi-Tenant Healthcare Information Portal
          </p>
        </div>

        {/* Login Card */}
        <Card className="border-slate-700/80 bg-white/95 backdrop-blur-md shadow-2xl text-slate-900">
          <CardHeader className="space-y-1 pb-4">
            <CardTitle className="text-xl font-semibold">Sign in to your account</CardTitle>
            <CardDescription className="text-xs text-slate-500">
              Enter your credentials or click a role shortcut below
            </CardDescription>
          </CardHeader>

          <CardContent>
            <form onSubmit={handleLogin} className="space-y-4">
              {error && (
                <div className="flex items-start gap-2.5 p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-xs">
                  <AlertCircle className="h-4 w-4 shrink-0 text-rose-600 mt-0.5" />
                  <p className="leading-tight">{error}</p>
                </div>
              )}

              <div className="space-y-1.5">
                <Label htmlFor="email" className="text-xs font-semibold text-slate-700">
                  Email Address
                </Label>
                <div className="relative">
                  <Mail className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                  <Input
                    id="email"
                    type="email"
                    placeholder="doctor@apexhealth.org"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                    className="pl-9 text-sm"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <Label htmlFor="password" className="text-xs font-semibold text-slate-700">
                    Password
                  </Label>
                </div>
                <div className="relative">
                  <Lock className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                  <Input
                    id="password"
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                    className="pl-9 text-sm"
                  />
                </div>
              </div>

              <Button
                type="submit"
                className="w-full bg-teal-600 hover:bg-teal-700 text-white font-medium shadow-md shadow-teal-600/20"
                disabled={isLoading}
              >
                {isLoading ? "Authenticating..." : "Sign In"}
                <ArrowRight className="ml-2 h-4 w-4" />
              </Button>
            </form>
          </CardContent>

          {/* Quick Demo Selector */}
          <CardFooter className="flex flex-col items-start pt-2 pb-5 border-t border-slate-100 gap-2.5">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 flex items-center gap-1">
              <Shield className="h-3.5 w-3.5 text-teal-600" />
              Quick Demo Accounts:
            </p>
            <div className="flex flex-wrap gap-1.5 w-full">
              {DEMO_ACCOUNTS.map((acc, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => applyDemo(acc)}
                  className={`text-[11px] px-2 py-1 rounded-md border font-medium transition-all ${
                    email === acc.email
                      ? "bg-teal-600 text-white border-teal-600"
                      : "bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100 hover:border-slate-300"
                  }`}
                >
                  {acc.label}
                </button>
              ))}
            </div>
          </CardFooter>
        </Card>

        {/* Footer info */}
        <div className="flex items-center justify-center gap-4 text-xs text-slate-400">
          <span className="flex items-center gap-1">
            <Building2 className="h-3.5 w-3.5 text-teal-400" />
            Tenant Isolated
          </span>
          <span>•</span>
          <span className="flex items-center gap-1">
            <Lock className="h-3.5 w-3.5 text-teal-400" />
            JWT & Bcrypt Hashed
          </span>
          <span>•</span>
          <span className="flex items-center gap-1">
            <Shield className="h-3.5 w-3.5 text-teal-400" />
            RBAC Protected
          </span>
        </div>
      </div>
    </div>
  );
}
