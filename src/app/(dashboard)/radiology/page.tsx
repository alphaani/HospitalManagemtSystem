import { ModulePlaceholder } from "@/components/shared/module-placeholder";
import { ScanLine } from "lucide-react";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Radiology & Imaging" };

export default function RadiologyPage() {
  return (
    <ModulePlaceholder
      title="Radiology Information System (RIS/PACS)"
      moduleCode="radiology"
      category="Diagnostics"
      description="Diagnostic radiology scheduling, modality worklist (MWL) integration for CT/MRI/X-Ray, radiologist structured reporting, and DICOM image viewing."
      plannedFeatures={[
        "DICOM web viewer with windowing, zoom, and measurement annotations",
        "Modality schedule management (X-Ray, Ultrasound, CT, MRI, PET)",
        "Voice dictation and structured template radiologist reporting",
        "Stat / Emergency turn-around-time tracking",
      ]}
      icon={ScanLine}
    />
  );
}
