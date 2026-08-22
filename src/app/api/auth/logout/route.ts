import { getSessionFromCookies, clearSessionCookie } from "@/lib/auth/session";
import { logoutUser } from "@/server/auth/service";
import { errorResponse, successResponse } from "@/lib/api-response";

export async function POST() {
  try {
    const session = await getSessionFromCookies();

    if (session?.sub) {
      await logoutUser(session.sub, session.sessionId, session.hospitalId);
    }

    await clearSessionCookie();

    return successResponse(null, "Logged out successfully");
  } catch (error) {
    await clearSessionCookie();
    return errorResponse(error);
  }
}
