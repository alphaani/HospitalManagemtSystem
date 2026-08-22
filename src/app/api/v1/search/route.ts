import { NextRequest } from "next/server";
import { requireAuth } from "@/server/auth/guards";
import { executeGlobalSearch } from "@/server/data-access/search";
import { successResponse, errorResponse } from "@/lib/api-response";
import { sanitizeSearchQuery } from "@/lib/security";

export async function GET(req: NextRequest) {
  try {
    const session = await requireAuth();
    const { searchParams } = new URL(req.url);
    const query = sanitizeSearchQuery(searchParams.get("q"));

    const results = await executeGlobalSearch(session.hospitalId, query, {
      userId: session.sub,
      role: session.role as import("@prisma/client").SystemRole,
      permissions: session.permissions,
    });

    return successResponse(results);
  } catch (error) {
    return errorResponse(error);
  }
}
