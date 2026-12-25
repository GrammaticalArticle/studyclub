import crypto from "node:crypto";
import { cookies } from "next/headers";

export const AUTH_COOKIE_NAME = "study_club_session";
const MAX_AGE_SECONDS = 60 * 60 * 24 * 30; // 30 days

function getPasscode(): string {
  return (process.env.CLUB_PASSCODE || "").trim();
}

function getSigningSecret(): string {
  const custom = (process.env.CLUB_SESSION_SECRET || "").trim();
  if (custom) return custom;
  return crypto
    .createHash("sha256")
    .update(`study-club-secret:${getPasscode()}`)
    .digest("hex");
}

export function isAuthRequired(): boolean {
  return getPasscode().length > 0;
}

export function verifyPasscode(candidate: string): boolean {
  const expected = getPasscode();
  if (!expected) return true;
  const a = Buffer.from(candidate || "", "utf8");
  const b = Buffer.from(expected, "utf8");
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export function createSessionToken(): string {
  const issuedAt = String(Math.floor(Date.now() / 1000));
  const sig = crypto
    .createHmac("sha256", getSigningSecret())
    .update(issuedAt)
    .digest("hex");
  return `${issuedAt}.${sig}`;
}

export function verifySessionToken(token: string | undefined): boolean {
  if (!isAuthRequired()) return true;
  if (!token || !token.includes(".")) return false;
  const [issuedAt, sig] = token.split(".", 2);
  if (!issuedAt || !sig) return false;
  const issuedNum = Number(issuedAt);
  if (!Number.isFinite(issuedNum)) return false;
  const age = Math.floor(Date.now() / 1000) - issuedNum;
  if (age < 0 || age > MAX_AGE_SECONDS) return false;

  const expectedSig = crypto
    .createHmac("sha256", getSigningSecret())
    .update(issuedAt)
    .digest("hex");
  const a = Buffer.from(sig, "hex");
  const b = Buffer.from(expectedSig, "hex");
  if (a.length !== b.length || a.length === 0) return false;
  return crypto.timingSafeEqual(a, b);
}

export async function isRequestAuthorized(): Promise<boolean> {
  if (!isAuthRequired()) return true;
  const store = await cookies();
  const token = store.get(AUTH_COOKIE_NAME)?.value;
  return verifySessionToken(token);
}

export function isSecureRequest(req: Request): boolean {
  const forwarded = req.headers.get("x-forwarded-proto");
  if (forwarded) return forwarded.split(",")[0].trim() === "https";
  return req.url.startsWith("https://");
}

export { MAX_AGE_SECONDS };
