import { requireAuth } from "@/server/auth/guards";
import { errorResponse, successResponse } from "@/lib/api-response";

export async function GET() {
  try {
    const session = await requireAuth();

    return successResponse({
      id: session.sub,
      name: session.name,
      email: session.email,
      role: session.role,
      hospitalId: session.hospitalId,
      permissions: session.permissions,
    });
  } catch (error) {
    return errorResponse(error);
  }
}
