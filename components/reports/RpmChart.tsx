"use client"

import * as React from "react"
import { Bar, BarChart, CartesianGrid, Cell, LabelList, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts"
import { Card, CardHeader, CardTitle } from "@/components/ui/card"
import { gbp } from "@/lib/format"
import { cn } from "@/lib/utils"
import type { ReportSection } from "@/lib/types"

/*
 * Screen 4, "RPM by section" (Brief §6 charts, Plan D19). Grouped horizontal bars, one axis,
 * values at the bar ends, a legend above, section labels in mono. Underpriced sections get a
 * viz-underpriced outline on the contextual bar and a warning mark beside the label.
 * An sr-only table carries the same numbers (Brief §9).
 */
type Mode = "control" | "identified"

const SERIES: Record<Mode, { key: "controlRpm" | "identifiedRpm"; name: string; color: string }> = {
  control: { key: "controlRpm", name: "Control (no context)", color: "var(--viz-control)" },
  identified: { key: "identifiedRpm", name: "Readers with an ID", color: "var(--viz-identified)" },
}
const CONTEXTUAL = { name: "ID-less with context", color: "var(--viz-contextual)" }

const LABEL_WIDTH = 132
const ROW_HEIGHT = 46

function SectionTick(props: { y?: number | string; payload?: { value?: string }; underpriced: Set<string> }) {
  const y = Number(props.y ?? 0)
  const value = props.payload?.value ?? ""
  const flagged = props.underpriced.has(value)
  return (
    <g transform={`translate(0, ${y})`}>
      {flagged && (
        // A small warning triangle; the sr-only table says "Underpriced" in words.
        <path d="M6 -6 L12 5 L0 5 Z" fill="var(--viz-underpriced)" />
      )}
      <text x={flagged ? 18 : 0} dy={4} textAnchor="start" fill="var(--text-primary)" fontSize={13} fontFamily="var(--font-mono)">
        {value}
      </text>
    </g>
  )
}

export function RpmChart({ sections }: { sections: ReportSection[] }) {
  const [mode, setMode] = React.useState<Mode>("control")
  const other = SERIES[mode]
  // Whole-pound ticks from £0 to just past the largest bar.
  const top = Math.ceil(Math.max(...sections.map((s) => Math.max(s.contextualRpm, s[other.key]))))
  const ticks = Array.from({ length: top + 1 }, (_, i) => i)
  const underpriced = React.useMemo(() => new Set(sections.filter((s) => s.underpriced).map((s) => s.section)), [sections])
  const tabs: { id: Mode; label: string }[] = [
    { id: "control", label: "Contextual vs control" },
    { id: "identified", label: "ID-less vs identified" },
  ]

  return (
    <Card className="col-span-12 lg:col-span-8">
      <CardHeader>
        <CardTitle>RPM by section</CardTitle>
        <div role="group" aria-label="Compare" className="flex rounded-md bg-sunken p-0.5">
          {tabs.map((t) => (
            <button
              key={t.id}
              aria-pressed={mode === t.id}
              onClick={() => setMode(t.id)}
              className={cn(
                "relative h-7 rounded-sm px-2.5 text-body-sm font-medium transition-colors after:absolute after:inset-x-0 after:-inset-y-0.5 after:content-['']",
                mode === t.id ? "bg-surface text-primary shadow-card" : "text-secondary hover:text-primary"
              )}
            >
              {t.label}
            </button>
          ))}
        </div>
      </CardHeader>

      <ul className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-caption text-secondary" aria-hidden="true">
        <li className="flex items-center gap-1.5">
          <span className="size-2.5 rounded-sm" style={{ background: CONTEXTUAL.color }} />
          {CONTEXTUAL.name}
        </li>
        <li className="flex items-center gap-1.5">
          <span className="size-2.5 rounded-sm" style={{ background: other.color }} />
          {other.name}
        </li>
        <li className="flex items-center gap-1.5">
          <span className="size-2.5 rounded-sm border-[1.5px]" style={{ borderColor: "var(--viz-underpriced)" }} />
          Underpriced
        </li>
      </ul>

      <table className="sr-only">
        <caption>RPM by section, per 1,000 pageviews</caption>
        <thead>
          <tr>
            <th scope="col">Section</th>
            <th scope="col">{CONTEXTUAL.name}</th>
            <th scope="col">{other.name}</th>
            <th scope="col">Status</th>
          </tr>
        </thead>
        <tbody>
          {sections.map((s) => (
            <tr key={s.section}>
              <th scope="row">{s.section}</th>
              <td>{gbp(s.contextualRpm)}</td>
              <td>{gbp(s[other.key])}</td>
              <td>{s.underpriced ? "Underpriced" : ""}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <div aria-hidden="true" className="mt-2" style={{ height: sections.length * ROW_HEIGHT + 24 }}>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart accessibilityLayer={false} data={sections} layout="vertical" barGap={2} barCategoryGap={10} margin={{ top: 0, right: 48, bottom: 0, left: 0 }}>
            <CartesianGrid horizontal={false} stroke="var(--viz-grid)" />
            <XAxis
              type="number"
              domain={[0, top]}
              ticks={ticks}
              tickFormatter={(v: number) => `£${v}`}
              axisLine={false}
              tickLine={false}
              tick={{ fill: "var(--text-muted)", fontSize: 12 }}
            />
            <YAxis
              type="category"
              dataKey="section"
              width={LABEL_WIDTH}
              axisLine={false}
              tickLine={false}
              tick={(p) => <SectionTick {...p} underpriced={underpriced} />}
            />
            <Tooltip
              cursor={{ fill: "var(--bg-sunken)" }}
              contentStyle={{
                background: "var(--bg-surface)",
                border: "1px solid var(--border)",
                borderRadius: 4,
                boxShadow: "var(--shadow-pop)",
                fontSize: 12,
              }}
              labelStyle={{ fontFamily: "var(--font-mono)", color: "var(--text-primary)" }}
              formatter={(value, name) => [gbp(Number(value)), name]}
            />
            <Bar dataKey="contextualRpm" name={CONTEXTUAL.name} fill={CONTEXTUAL.color} barSize={12} radius={[0, 4, 4, 0]} isAnimationActive={false}>
              {sections.map((s) => (
                <Cell
                  key={s.section}
                  stroke={s.underpriced ? "var(--viz-underpriced)" : undefined}
                  strokeWidth={s.underpriced ? 2 : 0}
                />
              ))}
              <LabelList dataKey="contextualRpm" position="right" formatter={(v) => gbp(Number(v))} style={{ fill: "var(--text-primary)", fontSize: 12 }} />
            </Bar>
            <Bar dataKey={other.key} name={other.name} fill={other.color} barSize={12} radius={[0, 4, 4, 0]} isAnimationActive={false}>
              <LabelList dataKey={other.key} position="right" formatter={(v) => gbp(Number(v))} style={{ fill: "var(--text-secondary)", fontSize: 12 }} />
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    </Card>
  )
}
