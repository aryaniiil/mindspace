import "server-only";

import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { supabaseConfig } from "@/lib/env";

/**
 * Service-role client. Always server-only and always used together with an
 * explicit `user_id` filter — RLS policies remain enabled as defence in depth.
 */
export function createAdminClient() {
  if (!supabaseConfig.serviceKey) return null;
  return createSupabaseClient(supabaseConfig.url, supabaseConfig.serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
