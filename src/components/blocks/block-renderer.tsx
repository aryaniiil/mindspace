"use client";

import type { ComponentType } from "react";
import { motion } from "framer-motion";
import type { Block } from "@/lib/ai/schemas";
import { TextBlock } from "@/components/blocks/text-block";
import { ChartBlock } from "@/components/blocks/chart-block";
import { TableBlock } from "@/components/blocks/table-block";
import { CodeBlock } from "@/components/blocks/code-block";
import { DiagramBlock } from "@/components/blocks/diagram-block";
import { McqBlock } from "@/components/blocks/mcq-block";
import { FlashcardsBlock } from "@/components/blocks/flashcards-block";
import { InputBlock } from "@/components/blocks/input-block";
import { CalloutBlock } from "@/components/blocks/callout-block";
import { StepsBlock } from "@/components/blocks/steps-block";

/**
 * The adaptive component registry. Adding a new AI block type only requires a
 * Zod schema in `lib/ai/schemas.ts` and one entry here.
 */
const registry: Record<Block["type"], ComponentType<{ block: any; topic: string }>> = {
  text: TextBlock,
  chart: ChartBlock,
  table: TableBlock,
  code: CodeBlock,
  diagram: DiagramBlock,
  mcq: McqBlock,
  flashcards: FlashcardsBlock,
  input: InputBlock,
  callout: CalloutBlock,
  steps: StepsBlock,
};

export function BlockRenderer({ blocks, topic }: { blocks: Block[]; topic: string }) {
  return (
    <>
      {blocks.map((block, index) => {
        const Component = registry[block.type];
        if (!Component) return null;
        return (
          <div key={index} className="flex flex-col gap-10">
            {index > 0 && <div className="border-t border-light-outline-variant dark:border-dark-outline-variant" />}
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.28, delay: Math.min(index * 0.04, 0.2), ease: "easeOut" }}
            >
              <Component block={block} topic={topic} />
            </motion.div>
          </div>
        );
      })}
    </>
  );
}
