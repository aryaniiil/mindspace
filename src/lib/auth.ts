import "server-only";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { demoMode } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";
import type { User } from "@/lib/types";

export const DEMO_USER: User = {
  id: "00000000-0000-4000-8000-000000000001",
  email: "demo@mindspace.local",
  name: "Elena Lin",
};

export async function getCurrentUser(): Promise<User | null> {
  if (demoMode) {
    const cookieStore = await cookies();
    const name = cookieStore.get("mindspace_name")?.value?.trim();
    return name ? { ...DEMO_USER, name } : DEMO_USER;
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  return {
    id: user.id,
    email: user.email ?? "",
    name:
      (user.user_metadata?.full_name as string | undefined) ??
      user.email?.split("@")[0] ??
      "Learner",
    avatarUrl: user.user_metadata?.avatar_url as string | undefined,
  };
}

export async function requireUser(): Promise<User> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  return user;
}
