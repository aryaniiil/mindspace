import type { Block } from "@/lib/ai/schemas";
import type { Conversation, Message, MemoryEntry, ProgressEvent } from "@/lib/types";

export const SEED_CONVERSATION_ID = "conv_transformer_kv";

const leadBlock: Block = {
  type: "text",
  lead: true,
  eyebrow: "MODULE 02 · Systems track",
  heading: "Why KV Caching Eliminates Redundant Attention Computation",
  body: [
    "Autoregressive decoding generates one token per forward pass. Without caching, computing self-attention for token `t` recomputes the key (`K`) and value (`V`) projections for all preceding tokens `1..t-1`.",
    "Because causal masking guarantees that past tokens never attend to future tokens, their `K` and `V` vectors remain invariant across decoding steps. Storing them in HBM reduces per-step attention compute from quadratic to linear, shifting the bottleneck from FLOPs to memory bandwidth.",
  ],
};

const chartBlock: Block = {
  type: "chart",
  title: "Per-Token Decode Latency vs. Context Length",
  subtitle: "Measured on 8B FP16 model, batch size 1 (ms per generated token)",
  chartType: "line",
  xKey: "context",
  series: [
    { key: "noCache", name: "No Cache", dashed: true },
    { key: "withCache", name: "With KV Cache" },
  ],
  data: [
    { context: "512", noCache: 6.8, withCache: 8.4 },
    { context: "2,048", noCache: 19.2, withCache: 9.1 },
    { context: "4,096", noCache: 42.5, withCache: 11.3 },
    { context: "8,192", noCache: 79.1, withCache: 14.2 },
    { context: "16,384", noCache: 116.8, withCache: 31.4 },
  ],
};

const tableBlock: Block = {
  type: "table",
  title: "Attention Variants & Memory Trade-offs",
  columns: [
    { key: "architecture", label: "Architecture" },
    { key: "heads", label: "KV Heads", align: "right" },
    { key: "cache", label: "Cache / Token", align: "right" },
    { key: "bottleneck", label: "Bottleneck" },
  ],
  rows: [
    { architecture: "Multi-Head (MHA)", heads: "32", cache: "512 KB", bottleneck: "HBM capacity & bandwidth" },
    { architecture: "Grouped-Query (GQA)", heads: "8", cache: "128 KB", bottleneck: "Balanced compute / IO" },
    { architecture: "Multi-Query (MQA)", heads: "1", cache: "16 KB", bottleneck: "Expressivity at scale" },
  ],
};

const codeBlock: Block = {
  type: "code",
  title: "Single-Step Decode with KV Cache",
  filename: "attention_decode.py",
  language: "python",
  code: `def cached_attention_step(q_t, k_t, v_t, kv_cache):
    # Append only the new token's K/V projections
    k_all = torch.cat([kv_cache.k, k_t], dim=-2)
    v_all = torch.cat([kv_cache.v, v_t], dim=-2)
    kv_cache.update(k_all, v_all)

    # Query shape: [batch, heads, 1, head_dim]
    scores = (q_t @ k_all.transpose(-2, -1)) / math.sqrt(q_t.size(-1))
    weights = torch.softmax(scores, dim=-1)
    return weights @ v_all`,
};

const mcqBlock: Block = {
  type: "mcq",
  id: "mcq_kv_oom",
  question:
    "When serving a 70B parameter model with a 32k context window and batch size 16, why does KV caching often hit an out-of-memory limit before compute saturation?",
  options: [
    { id: "A", text: "Softmax attention matrices must be stored permanently for every past layer." },
    { id: "B", text: "Cached K and V tensors scale linearly with batch size, layers, and sequence length." },
    { id: "C", text: "Query projections cannot be quantized to FP8 during autoregressive decoding." },
  ],
  correctId: "B",
  explanation:
    "KV cache memory equals `2 × layers × kv_heads × head_dim × seq_len × batch × bytes`. At 32k context and batch 16, the cache alone can exceed 100 GB of VRAM, making techniques like GQA and PagedAttention essential.",
};

const flashcardsBlock: Block = {
  type: "flashcards",
  title: "Active Recall Flashcard",
  cards: [
    { front: "What is stored in a KV cache, and why is it invariant?", back: "The key and value projections of previously processed tokens. Causal masking means past tokens never attend to future tokens, so their K/V vectors do not change across decoding steps." },
    { front: "What problem does PagedAttention solve in KV cache memory management?", back: "It eliminates internal and external memory fragmentation by partitioning each request's KV cache into fixed-size non-contiguous blocks mapped through a block table — mirroring OS virtual memory paging." },
    { front: "How does GQA reduce cache memory?", back: "Grouped-Query Attention shares a smaller number of KV heads across multiple query heads, cutting cache size proportionally to the reduction in KV heads." },
    { front: "What is the memory complexity of a KV cache per generated token?", back: "Linear in sequence length, layers, KV heads, head dimension, batch size, and bytes per element: O(L × layers × kv_heads × d × batch)." },
    { front: "Why does decoding shift from FLOP-bound to memory-bandwidth-bound?", back: "Each step performs relatively little arithmetic but must stream the entire cache from HBM, so bandwidth dominates latency." },
  ],
};

export const SEED_BLOCKS: Block[] = [leadBlock, chartBlock, tableBlock, codeBlock, mcqBlock, flashcardsBlock];

const daysAgo = (days: number, hour = 10) => {
  const date = new Date();
  date.setUTCDate(date.getUTCDate() - days);
  date.setUTCHours(hour, 24, 0, 0);
  return date.toISOString();
};

export function seedConversations(): Conversation[] {
  return [
    {
      id: SEED_CONVERSATION_ID,
      title: "Transformer Inference & KV Caching",
      module: "Systems Architecture",
      mastery: 72,
      summary: "Explored why causal masking makes K/V projections invariant and how caching shifts decode from FLOP-bound to memory-bound.",
      createdAt: daysAgo(1, 9),
      updatedAt: daysAgo(0, 8),
    },
    { id: "conv_raft", title: "Raft Consensus Safety", module: "Distributed Systems", mastery: 91, createdAt: daysAgo(3), updatedAt: daysAgo(2) },
    { id: "conv_btree", title: "B-Tree Page Splits", module: "Databases", mastery: 64, createdAt: daysAgo(5), updatedAt: daysAgo(4) },
    { id: "conv_bayes", title: "Bayesian Updating Priors", module: "Statistics", mastery: 82, createdAt: daysAgo(8), updatedAt: daysAgo(7) },
    { id: "conv_cache", title: "CPU Cache Coherence", module: "Systems Architecture", mastery: 78, createdAt: daysAgo(12), updatedAt: daysAgo(11) },
  ];
}

export function seedMessages(): Record<string, Message[]> {
  const conversationId = SEED_CONVERSATION_ID;
  return {
    [conversationId]: [
      {
        id: "msg_seed_user",
        conversationId,
        role: "user",
        content: "Explain why KV caching makes transformer inference faster, with the memory trade-offs.",
        blocks: [],
        createdAt: daysAgo(1, 9),
      },
      {
        id: "msg_seed_assistant",
        conversationId,
        role: "assistant",
        content: "Why KV Caching Eliminates Redundant Attention Computation",
        blocks: SEED_BLOCKS,
        createdAt: daysAgo(1, 9),
      },
    ],
    conv_raft: [
      { id: "msg_raft_user", conversationId: "conv_raft", role: "user", content: "How does Raft guarantee leader completeness?", blocks: [], createdAt: daysAgo(3) },
      { id: "msg_raft_assistant", conversationId: "conv_raft", role: "assistant", content: "Leader completeness and the vote restriction", blocks: [
        { type: "text", lead: true, eyebrow: "MODULE 07 · Distributed systems", heading: "Leader Completeness in Raft", body: ["A candidate can only win an election if its log contains every committed entry. The RequestVote RPC enforces this by rejecting candidates whose log is less up-to-date than the voter's."] },
        { type: "steps", title: "Why the rule works", steps: [
          { title: "Committed means replicated", body: "An entry is committed once a majority stores it, so at least one voter in every future quorum holds it." },
          { title: "Term comparison", body: "Voters compare last log term first, then index, preventing stale leaders from winning." },
          { title: "Quorum intersection", body: "Any two majorities overlap, so the winning candidate must contain the committed entry." },
        ] },
      ], createdAt: daysAgo(3) },
    ],
    conv_btree: [
      { id: "msg_btree_user", conversationId: "conv_btree", role: "user", content: "Walk me through a B-tree page split.", blocks: [], createdAt: daysAgo(5) },
      { id: "msg_btree_assistant", conversationId: "conv_btree", role: "assistant", content: "B-tree page splits", blocks: [
        { type: "text", lead: true, eyebrow: "MODULE 04 · Databases", heading: "Why B-Tree Pages Split", body: ["When a leaf page fills, the insert promotes a separator key and divides the page in two. The parent gains a new routing key, and splits can propagate to the root, increasing tree height by one."] },
        { type: "callout", tone: "info", title: "Trade-off", body: "Higher fanout keeps the tree shallow, so a split is rare relative to the number of records it enables." },
      ], createdAt: daysAgo(5) },
    ],
    conv_bayes: [
      { id: "msg_bayes_user", conversationId: "conv_bayes", role: "user", content: "Explain Bayesian updating with priors.", blocks: [], createdAt: daysAgo(8) },
      { id: "msg_bayes_assistant", conversationId: "conv_bayes", role: "assistant", content: "Bayesian updating", blocks: [
        { type: "text", lead: true, eyebrow: "MODULE 03 · Statistics", heading: "Priors as Starting Points", body: ["A prior encodes belief before evidence. Multiplying by the likelihood and normalising yields the posterior, which becomes the next prior as new data arrives."] },
        { type: "chart", title: "Posterior after successive evidence", xKey: "observation", chartType: "area", series: [{ key: "belief", name: "P(hypothesis | data)" }], data: [
          { observation: "Prior", belief: 40 }, { observation: "1st", belief: 52 }, { observation: "2nd", belief: 68 }, { observation: "3rd", belief: 81 }, { observation: "4th", belief: 89 },
        ] },
      ], createdAt: daysAgo(8) },
    ],
    conv_cache: [
      { id: "msg_cache_user", conversationId: "conv_cache", role: "user", content: "How does cache coherence work across cores?", blocks: [], createdAt: daysAgo(12) },
      { id: "msg_cache_assistant", conversationId: "conv_cache", role: "assistant", content: "Cache coherence protocols", blocks: [
        { type: "text", lead: true, eyebrow: "MODULE 02 · Systems architecture", heading: "Keeping Caches Coherent", body: ["MESI grants each cache line one of four states — Modified, Exclusive, Shared, Invalid — and uses snooping or a directory to maintain a single writer invariant."] },
      ], createdAt: daysAgo(12) },
    ],
  };
}

export function seedMemory(): MemoryEntry[] {
  const userId = "00000000-0000-4000-8000-000000000001";
  const base = { userId, status: "approved" as const, source: "seed", createdAt: daysAgo(10), updatedAt: daysAgo(1) };
  return [
    { ...base, id: "mem_pref_visual", category: "preference", key: "explanation_style", value: "Prefers charts and comparison tables before prose when learning systems topics.", importance: 8 },
    { ...base, id: "mem_strength_arch", category: "strength", key: "systems_architecture", value: "Strong grasp of memory hierarchies and attention internals.", importance: 7 },
    { ...base, id: "mem_weakness_prob", category: "weakness", key: "probabilistic_reasoning", value: "Needs more practice translating priors into posterior updates.", importance: 6 },
    { ...base, id: "mem_topic_kv", category: "topic", key: "kv_caching", value: "Completed a module on transformer inference and KV caching; mastery 72%.", importance: 7 },
    { ...base, id: "mem_goal", category: "goal", key: "learning_goal", value: "Preparing for systems architecture interviews; wants derivations and trade-offs.", importance: 9 },
  ];
}

export function seedProgress(): ProgressEvent[] {
  const userId = "00000000-0000-4000-8000-000000000001";
  const topics = [
    ["Transformer KV Caching", 0.82],
    ["Raft Consensus Safety", 0.91],
    ["B-Tree Page Splits", 0.64],
    ["Bayesian Updating Priors", 0.68],
    ["CPU Cache Coherence", 0.78],
    ["KV Cache Memory", 0.72],
    ["Vectorized Attention", 0.86],
  ] as const;

  const events: ProgressEvent[] = [];
  topics.forEach(([topic, score], topicIndex) => {
    for (let attempt = 0; attempt < 4; attempt += 1) {
      const days = 12 - topicIndex - attempt;
      const correct = (topicIndex + attempt) % 5 !== 0;
      events.push({
        id: `seed_progress_${topicIndex}_${attempt}`,
        userId,
        topic,
        eventType: "mcq",
        correct,
        score: Math.round(score * 100),
        metadata: { source: "concept check" },
        createdAt: daysAgo(Math.max(0, days), 9 + attempt),
      });
    }
    events.push({
      id: `seed_complete_${topicIndex}`,
      userId,
      topic,
      eventType: "topic_complete",
      score: Math.round(score * 100),
      createdAt: daysAgo(Math.max(0, 11 - topicIndex), 16),
    });
  });
  return events;
}
