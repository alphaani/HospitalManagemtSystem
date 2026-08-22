"use client";

import React, { useState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import {
  Search, User, Users, Calendar, FlaskConical, DollarSign,
  Receipt, ArrowRight, Loader2, Command
} from "lucide-react";
import { GlobalSearchResults, SearchResultItem } from "@/server/data-access/search";

interface GlobalSearchModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function GlobalSearchModal({ open, onOpenChange }: GlobalSearchModalProps) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [results, setResults] = useState<GlobalSearchResults | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // Focus input when opened
  useEffect(() => {
    if (open) {
      setTimeout(() => inputRef.current?.focus(), 50);
    } else {
      setQuery("");
      setResults(null);
    }
  }, [open]);

  // Debounced search query
  useEffect(() => {
    if (!query.trim()) {
      setResults(null);
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(`/api/v1/search?q=${encodeURIComponent(query.trim())}`);
        const json = await res.json();
        if (json.success) {
          setResults(json.data);
        }
      } catch {
        // Ignored
      } finally {
        setIsLoading(false);
      }
    }, 200);

    return () => clearTimeout(timer);
  }, [query]);

  function handleSelect(item: SearchResultItem) {
    onOpenChange(false);
    router.push(item.link);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl p-0 overflow-hidden rounded-2xl border border-slate-200 shadow-2xl bg-white gap-0">
        {/* Search Bar Input */}
        <div className="flex items-center px-4 border-b border-slate-100 bg-slate-50/50">
          <Search className="h-5 w-5 text-slate-400 shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search patients (e.g. PT-000001), staff, visits, labs, invoices (INV-), receipts..."
            className="w-full px-3 py-4 text-sm bg-transparent border-none outline-none text-slate-900 placeholder:text-slate-400 font-medium"
          />
          {isLoading && <Loader2 className="h-4 w-4 text-teal-600 animate-spin shrink-0" />}
          {!isLoading && (
            <kbd className="hidden sm:inline-flex items-center gap-1 rounded border border-slate-200 bg-white px-1.5 py-0.5 text-[10px] font-mono font-bold text-slate-400 shadow-xs">
              ESC
            </kbd>
          )}
        </div>

        {/* Results Container */}
        <div className="max-h-[65vh] overflow-y-auto p-4 space-y-4">
          {!query.trim() && (
            <div className="py-10 text-center space-y-2">
              <div className="h-10 w-10 rounded-full bg-teal-50 border border-teal-100 flex items-center justify-center mx-auto text-teal-700">
                <Command className="h-5 w-5" />
              </div>
              <p className="text-xs font-bold text-slate-700">Universal Hospital Search</p>
              <p className="text-[11px] text-slate-400 max-w-sm mx-auto">
                Type a Patient Name, Patient ID (`PT-000001`), Phone, Staff Roster, Queue #, Diagnostic Lab, Invoice, or Receipt.
              </p>
            </div>
          )}

          {query.trim() && !isLoading && results?.totalResults === 0 && (
            <div className="py-10 text-center text-xs text-slate-400">
              No matching records found for <strong className="text-slate-700">&quot;{query}&quot;</strong> within authorized hospital records.
            </div>
          )}

          {/* Results Sections */}
          {results && results.totalResults > 0 && (
            <div className="space-y-4">
              {/* 1. Patients */}
              {results.patients.length > 0 && (
                <ResultSection
                  title="Patients"
                  icon={User}
                  badgeColor="bg-blue-100 text-blue-800"
                  items={results.patients}
                  onSelect={handleSelect}
                />
              )}

              {/* 2. Staff */}
              {results.staff.length > 0 && (
                <ResultSection
                  title="Hospital Staff"
                  icon={Users}
                  badgeColor="bg-slate-100 text-slate-800"
                  items={results.staff}
                  onSelect={handleSelect}
                />
              )}

              {/* 3. Visits & Queue */}
              {results.visits.length > 0 && (
                <ResultSection
                  title="Visits & Queue"
                  icon={Calendar}
                  badgeColor="bg-teal-100 text-teal-800"
                  items={results.visits}
                  onSelect={handleSelect}
                />
              )}

              {/* 4. Laboratory Requests */}
              {results.labRequests.length > 0 && (
                <ResultSection
                  title="Laboratory Tests"
                  icon={FlaskConical}
                  badgeColor="bg-indigo-100 text-indigo-800"
                  items={results.labRequests}
                  onSelect={handleSelect}
                />
              )}

              {/* 5. Invoices */}
              {results.invoices.length > 0 && (
                <ResultSection
                  title="Invoices & Bills"
                  icon={DollarSign}
                  badgeColor="bg-amber-100 text-amber-800"
                  items={results.invoices}
                  onSelect={handleSelect}
                />
              )}

              {/* 6. Payments & Receipts */}
              {results.payments.length > 0 && (
                <ResultSection
                  title="Payments & Receipts"
                  icon={Receipt}
                  badgeColor="bg-emerald-100 text-emerald-800"
                  items={results.payments}
                  onSelect={handleSelect}
                />
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-4 py-2 bg-slate-50 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-400 font-mono">
          <span>Navigate with mouse or click item to open record</span>
          <span>Tenant Isolated Search</span>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function ResultSection({
  title,
  icon: Icon,
  badgeColor,
  items,
  onSelect,
}: {
  title: string;
  icon: React.ComponentType<{ className?: string }>;
  badgeColor: string;
  items: SearchResultItem[];
  onSelect: (item: SearchResultItem) => void;
}) {
  return (
    <div className="space-y-1.5">
      <div className="flex items-center gap-1.5 text-[11px] font-bold text-slate-500 uppercase tracking-wider px-1">
        <Icon className="h-3.5 w-3.5 text-slate-400" />
        <span>{title}</span>
        <span className="text-slate-300 font-mono">({items.length})</span>
      </div>
      <div className="border border-slate-100 rounded-xl overflow-hidden divide-y divide-slate-100 bg-white">
        {items.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => onSelect(item)}
            className="w-full text-left p-3 hover:bg-slate-50 flex items-center justify-between gap-3 group transition-colors"
          >
            <div className="min-w-0 flex-1 space-y-0.5">
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold text-slate-900 group-hover:text-teal-700 transition-colors">
                  {item.title}
                </span>
                {item.badge && (
                  <Badge className={`text-[10px] font-semibold px-1.5 py-0 ${badgeColor}`}>
                    {item.badge}
                  </Badge>
                )}
              </div>
              <p className="text-[11px] text-slate-500 font-medium truncate">{item.subtitle}</p>
              <p className="text-[10px] text-slate-400 font-mono truncate">{item.meta}</p>
            </div>
            <ArrowRight className="h-4 w-4 text-slate-300 group-hover:text-teal-600 group-hover:translate-x-0.5 transition-all shrink-0" />
          </button>
        ))}
      </div>
    </div>
  );
}
