import { createHash, createHmac } from "node:crypto";
import { z } from "zod";
import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { demoMode, supabaseConfig } from "@/lib/env";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const NameSchema = z.object({ name: z.string().trim().min(1).max(40) });

/** Name-only sign-in: the server creates a pre-confirmed auth user, so no email domain is needed. */
export async function POST(request: Request) {
  const body = NameSchema.safeParse(await request.json().catch(() => null));
  if (!body.success) return NextResponse.json({ error: "Enter a name to continue." }, { status: 400 });

  const name = body.data.name.replace(/<[^>]*>/g, "").trim().slice(0, 40);
  if (!name) return NextResponse.json({ error: "Enter a name to continue." }, { status: 400 });

  if (demoMode) {
    const response = NextResponse.json({ ok: true, name });
    response.cookies.set("mindspace_name", name, {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 365,
    });
    return response;
  }

  const admin = createAdminClient();
  if (!admin) {
    return NextResponse.json({ error: "Name-only sign-in requires SUPABASE_SERVICE_ROLE_KEY." }, { status: 500 });
  }

  const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, ".").replace(/^\.|\.$/g, "").slice(0, 30) || "learner";
  const suffix = createHash("sha256").update(name.toLowerCase()).digest("hex").slice(0, 10);
  const email = `${slug}.${suffix}@mindspace.local`;
  const password = createHmac("sha256", supabaseConfig.serviceKey || supabaseConfig.anonKey)
    .update(email)
    .digest("hex");

  const created = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { full_name: name },
  });

  if (created.error && !/already|registered|exists/i.test(created.error.message)) {
    return NextResponse.json({ error: created.error.message }, { status: 500 });
  }

  let userId = created.data.user?.id;
  if (!userId) {
    const { data: users, error } = await admin.auth.admin.listUsers({ page: 1, perPage: 1000 });
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    const existing = users.users.find((user) => user.email === email);
    if (!existing) return NextResponse.json({ error: "Could not resolve this account." }, { status: 500 });
    userId = existing.id;
    await admin.auth.admin.updateUserById(userId, { user_metadata: { full_name: name } });
  }

  const tokenResponse = await fetch(`${supabaseConfig.url}/auth/v1/token?grant_type=password`, {
    method: "POST",
    headers: { apikey: supabaseConfig.anonKey, "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }),
    cache: "no-store",
  });
  if (!tokenResponse.ok) {
    return NextResponse.json({ error: "Could not start your session." }, { status: 502 });
  }
  const session = (await tokenResponse.json()) as { access_token: string; refresh_token: string };

  const supabase = await createClient();
  const { error: sessionError } = await supabase.auth.setSession({
    access_token: session.access_token,
    refresh_token: session.refresh_token,
  });
  if (sessionError) return NextResponse.json({ error: sessionError.message }, { status: 500 });

  return NextResponse.json({ ok: true, name, userId });
}
