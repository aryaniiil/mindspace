import type { z } from "zod";
import type { BlockSchema } from "@/lib/ai/schemas";

type TableBlockData = Extract<z.infer<typeof BlockSchema>, { type: "table" }>;

export function TableBlock({ block }: { block: TableBlockData }) {
  return (
    <section className="flex flex-col gap-4">
      {block.title && (
        <h3 className="font-headline text-headline-sm text-light-on-surface dark:text-dark-on-surface">{block.title}</h3>
      )}
      {block.caption && (
        <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">{block.caption}</p>
      )}
      <div className="overflow-x-auto rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low">
        <table className="w-full min-w-[540px] border-collapse text-left">
          <thead>
            <tr className="border-b border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container">
              {block.columns.map((column) => (
                <th
                  key={column.key}
                  className={`whitespace-nowrap py-2.5 px-4 font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant ${
                    column.align === "right" ? "text-right" : "text-left"
                  }`}
                >
                  {column.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-light-outline-variant dark:divide-dark-outline-variant">
            {block.rows.map((row, rowIndex) => (
              <tr key={rowIndex}>
                {block.columns.map((column, columnIndex) => (
                  <td
                    key={column.key}
                    className={`py-3 px-4 ${
                      column.align === "right"
                        ? "font-mono text-mono-sm tabular-nums text-light-on-surface-variant dark:text-dark-on-surface-variant text-right"
                        : columnIndex === 0
                          ? "font-body text-body-md text-light-on-surface dark:text-dark-on-surface"
                          : "font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant"
                    }`}
                  >
                    {row[column.key] ?? "—"}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
