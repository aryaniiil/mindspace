import { requireUser } from "@/lib/auth";
import { store } from "@/lib/data";
import { AppShell } from "@/components/layout/app-shell";

export const dynamic = "force-dynamic";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  const [conversations, used] = await Promise.all([
    store.listConversations(user.id),
    store.countUserPrompts(user.id),
  ]);
  return (
    <AppShell user={user} conversations={conversations} remainingPrompts={Math.max(0, 20 - used)}>
      {children}
    </AppShell>
  );
}
