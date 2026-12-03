import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { store } from "@/lib/data";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const CreateSchema = z.object({ title: z.string().trim().min(1).max(120).default("New session") });
const DeleteSchema = z.object({ id: z.string().min(1) });

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return Response.json({ error: "Sign in to continue." }, { status: 401 });
  return Response.json({ conversations: await store.listConversations(user.id) });
}

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return Response.json({ error: "Sign in to continue." }, { status: 401 });
  const body = CreateSchema.safeParse(await request.json().catch(() => ({})));
  if (!body.success) return Response.json({ error: "Invalid request." }, { status: 400 });
  const conversation = await store.createConversation(user.id, body.data.title);
  return Response.json({ conversation }, { status: 201 });
}

export async function DELETE(request: Request) {
  const user = await getCurrentUser();
  if (!user) return Response.json({ error: "Sign in to continue." }, { status: 401 });
  const body = DeleteSchema.safeParse(await request.json().catch(() => null));
  if (!body.success) return Response.json({ error: "Invalid request." }, { status: 400 });
  await store.deleteConversation(user.id, body.data.id);
  return Response.json({ ok: true });
}
