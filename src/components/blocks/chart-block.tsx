"use client";

import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { z } from "zod";
import type { BlockSchema } from "@/lib/ai/schemas";

type ChartBlockData = Extract<z.infer<typeof BlockSchema>, { type: "chart" }>;

const palette = ["var(--ms-outline)", "var(--ms-primary)", "var(--ms-success)", "var(--ms-warning)"];

export function ChartBlock({ block }: { block: ChartBlockData }) {
  const tooltipStyle = {
    background: "var(--ms-surface)",
    border: "1px solid var(--ms-grid)",
    borderRadius: 8,
    fontSize: 12,
    color: "inherit",
  };

  const axisProps = {
    tick: { fill: "var(--ms-outline)", fontSize: 11, fontFamily: "Source Code Pro, monospace" },
    axisLine: false,
    tickLine: false,
  };

  return (
    <section className="flex flex-col gap-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <h3 className="font-headline text-headline-sm text-light-on-surface dark:text-dark-on-surface">{block.title}</h3>
          {block.subtitle && (
            <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              {block.subtitle}
            </p>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-4 shrink-0">
          {block.series.map((series, index) => {
            const color = series.color ?? palette[index % palette.length];
            return (
              <div key={series.key} className="flex items-center gap-1.5">
                <span className="inline-block h-0.5 w-2.5" style={{ background: color }} />
                <span className="whitespace-nowrap font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  {series.name}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      <article className="rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low p-4 sm:p-6">
        <div className="h-[240px] w-full overflow-hidden">
          <ResponsiveContainer width="100%" height="100%">
            {block.chartType === "bar" ? (
              <BarChart data={block.data} margin={{ top: 12, right: 12, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--ms-grid)" vertical={false} />
                <XAxis dataKey={block.xKey} {...axisProps} />
                <YAxis {...axisProps} width={48} />
                <Tooltip contentStyle={tooltipStyle} cursor={{ fill: "var(--ms-grid)", opacity: 0.4 }} />
                {block.series.map((series, index) => (
                  <Bar key={series.key} dataKey={series.key} name={series.name} fill={series.color ?? palette[index % palette.length]} radius={[3, 3, 0, 0]} />
                ))}
              </BarChart>
            ) : block.chartType === "area" ? (
              <AreaChart data={block.data} margin={{ top: 12, right: 12, left: -12, bottom: 0 }}>
                <defs>
                  {block.series.map((series, index) => (
                    <linearGradient key={series.key} id={`grad-${series.key}`} x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor={series.color ?? palette[index % palette.length]} stopOpacity={0.32} />
                      <stop offset="100%" stopColor={series.color ?? palette[index % palette.length]} stopOpacity={0} />
                    </linearGradient>
                  ))}
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--ms-grid)" vertical={false} />
                <XAxis dataKey={block.xKey} {...axisProps} />
                <YAxis {...axisProps} width={48} />
                <Tooltip contentStyle={tooltipStyle} />
                {block.series.map((series, index) => (
                  <Area
                    key={series.key}
                    type="monotone"
                    dataKey={series.key}
                    name={series.name}
                    stroke={series.color ?? palette[index % palette.length]}
                    strokeWidth={2}
                    fill={`url(#grad-${series.key})`}
                  />
                ))}
              </AreaChart>
            ) : (
              <LineChart data={block.data} margin={{ top: 12, right: 12, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--ms-grid)" vertical={false} />
                <XAxis dataKey={block.xKey} {...axisProps} />
                <YAxis {...axisProps} width={48} />
                <Tooltip contentStyle={tooltipStyle} />
                {block.series.map((series, index) => (
                  <Line
                    key={series.key}
                    type="monotone"
                    dataKey={series.key}
                    name={series.name}
                    stroke={series.color ?? palette[index % palette.length]}
                    strokeWidth={series.dashed ? 2 : 2.25}
                    strokeDasharray={series.dashed ? "4 4" : undefined}
                    dot={{ r: 3, fill: series.color ?? palette[index % palette.length], strokeWidth: 0 }}
                    activeDot={{ r: 5 }}
                  />
                ))}
              </LineChart>
            )}
          </ResponsiveContainer>
        </div>
      </article>
    </section>
  );
}
