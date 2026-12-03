import { requireUser } from "@/lib/auth";
import { store } from "@/lib/data";
import { buildSnapshot } from "@/lib/progress";
import { ProgressDashboard } from "@/components/progress/progress-dashboard";

export const dynamic = "force-dynamic";

export default async function ProgressPage() {
  const user = await requireUser();
  const [events, conversations, memory, assessments] = await Promise.all([
    store.listProgress(user.id),
    store.listConversations(user.id),
    store.listMemory(user.id),
    store.listAssessments(user.id),
  ]);
  return <ProgressDashboard snapshot={buildSnapshot(events, conversations, memory, assessments)} />;
}
