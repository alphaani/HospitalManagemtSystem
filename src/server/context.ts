import { HospitalContext } from "@/types";
import { headers } from "next/headers";

/**
 * Resolves the current hospital and user context from headers or query parameters.
 * In a real production deployment, this is parsed from verified JWT session / auth tokens.
 */
export async function getHospitalContext(): Promise<HospitalContext> {
  const headerList = await headers();
  
  // Custom header or fallback to default seeded hospital ID
  const hospitalId =
    headerList.get("x-hospital-id") ||
    process.env.DEFAULT_HOSPITAL_ID ||
    "hosp_apex_demo";

  const userId = headerList.get("x-user-id") || "usr_admin_demo";
  const userRole = headerList.get("x-user-role") || "HOSPITAL_ADMIN";
  const userEmail = headerList.get("x-user-email") || "admin@apexhealth.org";

  return {
    hospitalId,
    userId,
    userRole,
    userEmail,
  };
}
