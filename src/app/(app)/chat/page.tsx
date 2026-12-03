import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { store } from "@/lib/data";

export const dynamic = "force-dynamic";

export default async function ChatIndex() {
  const user = await requireUser();
  const conversations = await store.listConversations(user.id);
  // Prefer the most recent session that actually has a lesson in it.
  for (const conversation of conversations.slice(0, 6)) {
    const messages = await store.listMessages(user.id, conversation.id);
    if (messages.length) redirect(`/chat/${conversation.id}`);
  }
  if (conversations[0]) redirect(`/chat/${conversations[0].id}`);
  redirect("/explore");
}
