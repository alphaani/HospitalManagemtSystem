import { cookies } from "next/headers";
import { verifyToken, JWTPayload } from "./jwt";
import { PermissionCode } from "./permissions";

export const SESSION_COOKIE = "hms_session";
export const SESSION_MAX_AGE = 60 * 60 * 8; // 8 hours

export async function getSessionFromCookies(): Promise<JWTPayload | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value;
  if (!token) return null;
  return verifyToken(token);
}

export async function setSessionCookie(token: string): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    maxAge: SESSION_MAX_AGE,
    path: "/",
  });
}

export async function clearSessionCookie(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE, "", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    maxAge: 0,
    path: "/",
  });
}

/** Convenience: get user permissions from session */
export async function getSessionPermissions(): Promise<PermissionCode[]> {
  const session = await getSessionFromCookies();
  return (session?.permissions ?? []) as PermissionCode[];
}
