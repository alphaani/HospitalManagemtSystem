import { NextRequest } from "next/server";
import { loginUser } from "@/server/auth/service";
import { setSessionCookie } from "@/lib/auth/session";
import { errorResponse, successResponse } from "@/lib/api-response";
import { LoginSchema } from "@/lib/validations";
import { checkRateLimit, resetRateLimit } from "@/lib/rate-limiter";
import { assertAuthSecretConfigured, rateLimitExceededResponse } from "@/lib/security";

export async function POST(req: NextRequest) {
  try {
    // 1. Guard: Ensure AUTH_SECRET is properly configured in production
    assertAuthSecretConfigured();

    // 2. Rate Limiting: Max 10 login attempts per IP per 15 minutes
    const ip =
      req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
      req.headers.get("x-real-ip") ||
      "unknown";

    const rateCheck = checkRateLimit(`login:${ip}`);
    if (!rateCheck.allowed) {
      return rateLimitExceededResponse(rateCheck.retryAfterSeconds);
    }

    // 3. Parse and validate request body
    const body = await req.json();
    const validated = LoginSchema.parse(body);

    const userAgent = req.headers.get("user-agent") || "unknown";

    const result = await loginUser({
      email: validated.email,
      password: validated.password,
      ipAddress: ip,
      userAgent,
    });

    // 4. On successful login, reset the rate limit counter for this IP
    resetRateLimit(`login:${ip}`);

    // 5. Set secure httpOnly session cookie
    await setSessionCookie(result.token);

    return successResponse(
      { user: result.user },
      "Login successful",
      undefined,
      200
    );
  } catch (error) {
    return errorResponse(error);
  }
}
