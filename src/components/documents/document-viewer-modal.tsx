"use client";

import React, { useState, useEffect } from "react";
import { Modal } from "@/components/shared/modal";
import { Button } from "@/components/ui/button";
import { DocumentTemplate, DocumentPayload } from "./document-template";
import { Printer, Download, RefreshCw, AlertCircle } from "lucide-react";

interface DocumentViewerModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  documentType?: string;
  documentId?: string;
  initialDocument?: DocumentPayload | null;
  queryParams?: Record<string, string>;
}

export function DocumentViewerModal({
  open,
  onOpenChange,
  documentType,
  documentId,
  initialDocument,
  queryParams,
}: DocumentViewerModalProps) {
  const [doc, setDoc] = useState<DocumentPayload | null>(initialDocument || null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (initialDocument) {
      setDoc(initialDocument);
      return;
    }
    if (!open || !documentType) return;

    async function fetchDoc() {
      setIsLoading(true);
      setError(null);
      try {
        const query = queryParams ? new URLSearchParams(queryParams).toString() : "";
        const endpoint = documentId
          ? `/api/v1/documents/${documentType}/${documentId}`
          : `/api/v1/documents/${documentType}${query ? `?${query}` : ""}`;

        const res = await fetch(endpoint);
        const json = await res.json();

        if (!res.ok || !json.success) {
          setError(json.error?.message || "Failed to load document");
          return;
        }

        setDoc(json.data);
      } catch {
        setError("Network error fetching document");
      } finally {
        setIsLoading(false);
      }
    }

    fetchDoc();
  }, [open, documentType, documentId, initialDocument, queryParams]);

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
    a.download = `${doc.documentType.toLowerCase()}_${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      title={doc?.title || "Healthcare Document Preview"}
      description="Official hospital electronic document with clinical/financial verification."
      className="max-w-4xl max-h-[90vh] overflow-y-auto print:m-0 print:p-0 print:border-none print:shadow-none print:max-w-none print:max-h-none"
    >
      <div className="space-y-4 pt-1">
        {/* Action Toolbar */}
        <div className="flex items-center justify-between bg-slate-100 p-2.5 rounded-xl print:hidden">
          <span className="text-xs text-slate-500 font-mono">
            Format: Standard A4 Medical Certificate / Statement
          </span>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={handleDownload}
              disabled={!doc}
              className="text-xs gap-1.5 h-8"
            >
              <Download className="h-3.5 w-3.5" /> Download
            </Button>
            <Button
              size="sm"
              onClick={handlePrint}
              disabled={!doc}
              className="bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold gap-1.5 h-8 shadow-sm"
            >
              <Printer className="h-3.5 w-3.5" /> Print
            </Button>
          </div>
        </div>

        {/* Loading / Error States */}
        {isLoading && (
          <div className="py-24 text-center space-y-2">
            <RefreshCw className="h-8 w-8 text-teal-600 animate-spin mx-auto" />
            <p className="text-xs text-slate-500">Generating official document with hospital letterhead...</p>
          </div>
        )}

        {error && (
          <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0 text-rose-600" />
            {error}
          </div>
        )}

        {/* Render Document */}
        {doc && !isLoading && <DocumentTemplate document={doc} />}
      </div>
    </Modal>
  );
}
