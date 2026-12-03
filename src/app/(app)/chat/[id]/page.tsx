import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { store } from "@/lib/data";
import { ChatWorkspace } from "@/components/chat/chat-workspace";

export const dynamic = "force-dynamic";

export default async function ConversationPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ q?: string }>;
}) {
  const user = await requireUser();
  const { id } = await params;
  const { q } = await searchParams;
  const conversation = await store.getConversation(user.id, id);
  // Stale or foreign session links land back on the workspace instead of a dead end.
  if (!conversation) redirect("/chat");

  const [messages, used] = await Promise.all([
    store.listMessages(user.id, id),
    store.countUserPrompts(user.id),
  ]);
  return (
    <ChatWorkspace
      conversation={conversation}
      initialMessages={messages}
      suggestedPrompt={q?.trim().slice(0, 4000)}
      remainingPrompts={Math.max(0, 20 - used)}
    />
  );
}
