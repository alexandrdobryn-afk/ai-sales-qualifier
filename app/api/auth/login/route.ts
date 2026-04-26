import { NextRequest, NextResponse } from "next/server";
import {
  createDemoAccessToken,
  DEMO_COOKIE_MAX_AGE,
  DEMO_COOKIE_NAME,
} from "@/lib/demoAuth";
import { checkRateLimit, rateLimitResponse } from "@/lib/rateLimit";

interface LoginBody {
  password?: string;
}

export async function POST(req: NextRequest) {
  const rateLimit = checkRateLimit(req, {
    keyPrefix: "demo-login",
    limit: 10,
    windowMs: 60 * 60 * 1000,
  });

  if (rateLimit.limited) {
    return rateLimitResponse(rateLimit.resetAt);
  }

  const demoPassword = process.env.DEMO_PASSWORD;

  if (!demoPassword) {
    return NextResponse.json(
      { error: "Demo password is not configured." },
      { status: 500 }
    );
  }

  let body: LoginBody;

  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
  }

  if (body.password !== demoPassword) {
    return NextResponse.json({ error: "Wrong password." }, { status: 401 });
  }

  const response = NextResponse.json({ ok: true });
  response.cookies.set({
    name: DEMO_COOKIE_NAME,
    value: await createDemoAccessToken(demoPassword),
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: DEMO_COOKIE_MAX_AGE,
  });

  return response;
}
