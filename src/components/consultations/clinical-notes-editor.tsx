"use client";

import React from "react";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent } from "@/components/ui/card";
import {
  FileText, Activity, Stethoscope, ClipboardCheck,
  HeartPulse
} from "lucide-react";

export interface ClinicalNotesState {
  chiefComplaint: string;
  symptoms: string;
  observations: string;
  diagnosis: string;
  treatmentPlan: string;
  notes: string;
}

interface ClinicalNotesEditorProps {
  data: ClinicalNotesState;
  onChange: (field: keyof ClinicalNotesState, value: string) => void;
  readOnly?: boolean;
}

export function ClinicalNotesEditor({
  data,
  onChange,
  readOnly = false,
}: ClinicalNotesEditorProps) {
  return (
    <div className="space-y-4">
      {/* 1. Chief Complaint & Presenting Symptoms */}
      <Card className="border-slate-200 bg-white">
        <CardContent className="p-4 space-y-3">
          <div className="flex items-center gap-2 border-b border-slate-100 pb-2">
            <Activity className="h-4 w-4 text-teal-600" />
            <h3 className="text-sm font-bold text-slate-800">1. Chief Complaint & Symptoms</h3>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label className="text-xs font-semibold text-slate-700">
                Primary Chief Complaint *
              </Label>
              <Input
                value={data.chiefComplaint}
                onChange={(e) => onChange("chiefComplaint", e.target.value)}
                disabled={readOnly}
                placeholder="e.g. Sharp epigastric pain x 2 days, radiating to back..."
                className="text-xs"
              />
            </div>

            <div className="space-y-1">
              <Label className="text-xs font-semibold text-slate-700">
                Presenting Symptoms & Duration
              </Label>
              <Input
                value={data.symptoms}
                onChange={(e) => onChange("symptoms", e.target.value)}
                disabled={readOnly}
                placeholder="e.g. Nausea, low-grade fever, anorexia, post-prandial vomiting..."
                className="text-xs"
              />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* 2. Clinical Observations, Examination & Vital Signs */}
      <Card className="border-slate-200 bg-white">
        <CardContent className="p-4 space-y-3">
          <div className="flex items-center gap-2 border-b border-slate-100 pb-2">
            <HeartPulse className="h-4 w-4 text-blue-600" />
            <h3 className="text-sm font-bold text-slate-800">2. Physical Examination, Observations & Vitals</h3>
          </div>

          <div className="space-y-1">
            <Label className="text-xs font-semibold text-slate-700">
              Vitals, Systemic Findings & Physical Exam
            </Label>
            <Textarea
              value={data.observations}
              onChange={(e) => onChange("observations", e.target.value)}
              disabled={readOnly}
              placeholder="e.g. BP 124/82 mmHg, HR 78 bpm, SpO2 99% on RA, Temp 37.1°C&#10;Abdomen: Soft, tender in epigastrium, Murphy sign negative, normal bowel sounds.&#10;CVS: S1+S2 heard, no murmurs. Resp: Clear vesicular breath sounds bilaterally."
              rows={3}
              className="text-xs font-mono leading-relaxed"
            />
          </div>
        </CardContent>
      </Card>

      {/* 3. Clinical Assessment & Diagnosis */}
      <Card className="border-slate-200 bg-white">
        <CardContent className="p-4 space-y-3">
          <div className="flex items-center gap-2 border-b border-slate-100 pb-2">
            <Stethoscope className="h-4 w-4 text-emerald-600" />
            <h3 className="text-sm font-bold text-slate-800">3. Assessment & Primary Diagnosis *</h3>
          </div>

          <div className="space-y-1">
            <Label className="text-xs font-semibold text-slate-700">
              Primary Diagnosis / Differential Diagnoses *
            </Label>
            <Input
              value={data.diagnosis}
              onChange={(e) => onChange("diagnosis", e.target.value)}
              disabled={readOnly}
              placeholder="e.g. Acute Gastritis / Peptic Ulcer Disease (Differential: Cholelithiasis)"
              className="text-xs font-semibold text-slate-900"
            />
          </div>
        </CardContent>
      </Card>

      {/* 4. Treatment Plan & Discharge Instructions */}
      <Card className="border-slate-200 bg-white">
        <CardContent className="p-4 space-y-3">
          <div className="flex items-center gap-2 border-b border-slate-100 pb-2">
            <ClipboardCheck className="h-4 w-4 text-indigo-600" />
            <h3 className="text-sm font-bold text-slate-800">4. Treatment Plan, Interventions & Orders</h3>
          </div>

          <div className="space-y-1">
            <Label className="text-xs font-semibold text-slate-700">
              Clinical Care Plan & Advice
            </Label>
            <Textarea
              value={data.treatmentPlan}
              onChange={(e) => onChange("treatmentPlan", e.target.value)}
              disabled={readOnly}
              placeholder="e.g. 1. Dietary modification (bland diet, avoid NSAIDs and spicy foods)&#10;2. Prescribed proton-pump inhibitor for 14 days&#10;3. Ordered H. pylori stool antigen & abdominal ultrasound&#10;4. Review in clinic in 2 weeks or attend ER if hematemesis occurs."
              rows={3}
              className="text-xs leading-relaxed"
            />
          </div>
        </CardContent>
      </Card>

      {/* 5. Additional Clinical Progress Notes */}
      <Card className="border-slate-200 bg-white">
        <CardContent className="p-4 space-y-3">
          <div className="flex items-center gap-2 border-b border-slate-100 pb-2">
            <FileText className="h-4 w-4 text-slate-500" />
            <h3 className="text-sm font-bold text-slate-800">5. Additional Confidential Notes (Optional)</h3>
          </div>

          <div className="space-y-1">
            <Label className="text-xs font-semibold text-slate-700">
              Doctor&apos;s Internal Notes / Follow-up Flags
            </Label>
            <Input
              value={data.notes}
              onChange={(e) => onChange("notes", e.target.value)}
              disabled={readOnly}
              placeholder="e.g. Patient counseled on smoking cessation; Discussed lab results timeframe."
              className="text-xs"
            />
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
