"use client";

import React, { useState, useEffect, createContext, useContext, ReactNode } from "react";

interface HospitalInfo {
  id: string;
  name: string;
  logo?: string | null;
  address: string;
  phone: string;
  email: string;
  status: string;
}

interface HospitalContextValue {
  currentHospital: HospitalInfo;
  availableHospitals: HospitalInfo[];
  switchHospital: (hospitalId: string) => void;
  isLoading: boolean;
}

const defaultHospital: HospitalInfo = {
  id: "hosp_apex_demo",
  name: "Apex Memorial Academic Hospital",
  logo: "https://images.unsplash.com/photo-1587351021759-3e566b6af7cc?w=128&auto=format&fit=crop&q=80",
  address: "742 Evergreen Healthcare Blvd, Boston, MA",
  phone: "+1 (617) 555-0198",
  email: "info@apexmemorial.org",
  status: "ACTIVE",
};

const secondaryHospital: HospitalInfo = {
  id: "hosp_metro_demo",
  name: "Metropolitan General Hospital",
  logo: "https://images.unsplash.com/photo-1519494026892-80bbd2d6fd0d?w=128&auto=format&fit=crop&q=80",
  address: "1000 Park Avenue, New York, NY",
  phone: "+1 (212) 555-0144",
  email: "contact@metrogeneral.org",
  status: "ACTIVE",
};

const HospitalContext = createContext<HospitalContextValue>({
  currentHospital: defaultHospital,
  availableHospitals: [defaultHospital, secondaryHospital],
  switchHospital: () => {},
  isLoading: false,
});

export function HospitalProvider({ children }: { children: ReactNode }) {
  const [currentHospital, setCurrentHospital] = useState<HospitalInfo>(defaultHospital);
  const [availableHospitals] = useState<HospitalInfo[]>([defaultHospital, secondaryHospital]);
  const [isLoading, setIsLoading] = useState<boolean>(false);

  useEffect(() => {
    const savedId = localStorage.getItem("selected_hospital_id");
    if (savedId) {
      const match = availableHospitals.find((h) => h.id === savedId);
      if (match) setCurrentHospital(match);
    }
  }, [availableHospitals]);

  const switchHospital = (hospitalId: string) => {
    setIsLoading(true);
    const target = availableHospitals.find((h) => h.id === hospitalId);
    if (target) {
      setCurrentHospital(target);
      localStorage.setItem("selected_hospital_id", hospitalId);
      document.cookie = `x-hospital-id=${hospitalId}; path=/; max-age=31536000`;
    }
    setTimeout(() => {
      setIsLoading(false);
      window.location.reload();
    }, 300);
  };

  return React.createElement(
    HospitalContext.Provider,
    {
      value: {
        currentHospital,
        availableHospitals,
        switchHospital,
        isLoading,
      },
    },
    children
  );
}

export function useHospital() {
  const context = useContext(HospitalContext);
  if (!context) {
    throw new Error("useHospital must be used within a HospitalProvider");
  }
  return context;
}
