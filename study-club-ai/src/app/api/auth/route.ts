import { NextResponse } from "next/server";
import {
  AUTH_COOKIE_NAME,
  MAX_AGE_SECONDS,
  createSessionToken,
  isAuthRequired,
  isRequestAuthorized,
  isSecureRequest,
  verifyPasscode,
} from "@/lib/server/auth";

export async function GET() {
  const required = isAuthRequired();
  const authenticated = required ? await isRequestAuthorized() : true;
  return NextResponse.json({ required, authenticated });
}

export async function POST(req: Request) {
  if (!isAuthRequired()) {
    return NextResponse.json({ required: false, authenticated: true });
  }
  try {
    const body = (await req.json()) as { passcode?: string };
    const passcode = typeof body.passcode === "string" ? body.passcode : "";
    if (!verifyPasscode(passcode)) {
      return NextResponse.json(
        { error: "Wrong passcode. Try again." },
        { status: 401 }
      );
    }
    const token = createSessionToken();
    const res = NextResponse.json({ required: true, authenticated: true });
    res.cookies.set(AUTH_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: "lax",
      secure: isSecureRequest(req),
      path: "/",
      maxAge: MAX_AGE_SECONDS,
    });
    return res;
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }
}

export async function DELETE(req: Request) {
  const res = NextResponse.json({ required: isAuthRequired(), authenticated: false });
  res.cookies.set(AUTH_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: isSecureRequest(req),
    path: "/",
    maxAge: 0,
  });
  return res;
}
