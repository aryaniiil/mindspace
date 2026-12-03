import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { store } from "@/lib/data";
import { MemoryProposalSchema } from "@/lib/ai/schemas";
import { uid } from "@/lib/utils";
import type { MemoryEntry } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const BodySchema = z.object({
  action: z.enum(["approve", "reject"]),
  proposals: z.array(MemoryProposalSchema).min(1).max(10),
});

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return Response.json({ error: "Sign in to continue." }, { status: 401 });

  const body = BodySchema.safeParse(await request.json().catch(() => null));
  if (!body.success) {
    return Response.json({ error: "Invalid memory update.", details: body.error.issues[0]?.message }, { status: 400 });
  }

  const existing = await store.listMemory(user.id);
  const now = new Date().toISOString();
  const entries: MemoryEntry[] = body.data.proposals.map((proposal) => {
    const match = existing.find((entry) => entry.key === proposal.key);
    return {
      ...proposal,
      id: match?.id ?? uid(),
      userId: user.id,
      status: body.data.action === "approve" ? "approved" : "rejected",
      source: match?.source ?? "assessment",
      createdAt: match?.createdAt ?? now,
      updatedAt: now,
    };
  });

  const updated = await store.saveMemory(user.id, entries);
  return Response.json({ memory: updated, updated: entries.length });
}
