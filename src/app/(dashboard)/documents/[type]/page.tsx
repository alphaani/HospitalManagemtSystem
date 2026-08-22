"use client";

import React, { useState, useEffect, use } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { DocumentTemplate, DocumentPayload } from "@/components/documents/document-template";
import { Printer, Download, ArrowLeft, RefreshCw, AlertCircle } from "lucide-react";

interface PageProps {
  params: Promise<{ type: string }>;
  searchParams: Promise<Record<string, string | undefined>>;
}

export default function StandaloneReportPage({ params, searchParams }: PageProps) {
  const { type } = use(params);
  const sParams = use(searchParams);
  const [doc, setDoc] = useState<DocumentPayload | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function loadReport() {
      setIsLoading(true);
      try {
        const query = new URLSearchParams(sParams as Record<string, string>).toString();
        const res = await fetch(`/api/v1/documents/${type}${query ? `?${query}` : ""}`);
        const json = await res.json();
        if (!res.ok || !json.success) {
          setError(json.error?.message || "Failed to load report");
          return;
        }
        setDoc(json.data);
      } catch {
        setError("Network error fetching report");
      } finally {
        setIsLoading(false);
      }
    }
    loadReport();
  }, [type, sParams]);

  function handlePrint() {
    window.print();
  }

  function handleDownload() {
    if (!doc) return;
    const jsonStr = JSON.stringify(doc, null, 2);
    const blob = new Blob([jsonStr], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = window.document.createElement("a");
    a.href = url;
    a.download = `${type}_${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      {/* Action Header */}
      <div className="flex items-center justify-between print:hidden">
        <Link href="/reports">
          <Button variant="ghost" size="sm" className="gap-1.5 text-xs text-slate-600">
            <ArrowLeft className="h-4 w-4" /> Back to Reports Center
          </Button>
        </Link>

        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={handleDownload}
            disabled={!doc}
            className="text-xs gap-1.5"
          >
            <Download className="h-3.5 w-3.5" /> Download
          </Button>
          <Button
            size="sm"
            onClick={handlePrint}
            disabled={!doc}
            className="bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold gap-1.5 shadow-sm"
          >
            <Printer className="h-3.5 w-3.5" /> Print Report
          </Button>
        </div>
      </div>

      {isLoading && (
        <div className="py-24 text-center space-y-2">
          <RefreshCw className="h-8 w-8 text-teal-600 animate-spin mx-auto" />
          <p className="text-xs text-slate-500">Generating report summary with hospital branding...</p>
        </div>
      )}

      {error && (
        <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center gap-2">
          <AlertCircle className="h-4 w-4 shrink-0 text-rose-600" />
          {error}
        </div>
      )}

      {doc && !isLoading && <DocumentTemplate document={doc} />}
    </div>
  );
}
