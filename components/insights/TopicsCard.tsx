"use client"

import { Bar, BarChart, Cell, LabelList, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts"
import { Card, CardHeader, CardTitle } from "@/components/ui/card"
import { cn } from "@/lib/utils"

/*
 * Screen 2, topics on your site (Brief §6 charts): horizontal bars, 16px tall, values at the bar
 * end, no y-axis line. One hue at 100/70/50/30% opacity rather than a rainbow (Brief §4).
 * A visually hidden list gives the same numbers as text (Brief §9).
 */
const OPACITY = [1, 0.7, 0.5, 0.3]
const ROW_HEIGHT = 30
const MAX_TOPICS = 6
const LABEL_WIDTH = 170

/** Left-aligned category labels, as in the mockup (Recharts right-aligns by default). */
function LeftTick(props: { y?: number | string; payload?: { value?: string } }) {
  const y = Number(props.y ?? 0)
  // The chart has no left margin, so x = 0 is the card's content edge.
  return (
    <text x={0} y={y} dy={5} textAnchor="start" fill="var(--text-primary)" fontSize={14}>
      {props.payload?.value}
    </text>
  )
}

export function TopicsCard({ topics, className }: { topics: { topic: string; count: number }[]; className?: string }) {
  const data = topics.slice(0, MAX_TOPICS)
  return (
    <Card className={cn("col-span-12", className)}>
      <CardHeader>
        <CardTitle>Topics on your site</CardTitle>
        <span className="text-caption text-muted">Pages per topic</span>
      </CardHeader>
      <ul className="sr-only">
        {data.map((t) => (
          <li key={t.topic}>
            {t.topic}: {t.count} {t.count === 1 ? "page" : "pages"}
          </li>
        ))}
      </ul>
      <div aria-hidden="true" className="mt-3" style={{ height: data.length * ROW_HEIGHT + 8 }}>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart accessibilityLayer={false} data={data} layout="vertical" margin={{ top: 0, right: 32, bottom: 0, left: 0 }}>
            <XAxis type="number" hide domain={[0, "dataMax"]} />
            <YAxis
              type="category"
              dataKey="topic"
              width={LABEL_WIDTH}
              axisLine={false}
              tickLine={false}
              tick={LeftTick}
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
              formatter={(value) => [`${value} pages`, "Pages"]}
            />
            <Bar dataKey="count" barSize={16} radius={2} isAnimationActive={false}>
              {data.map((t, i) => (
                <Cell key={t.topic} fill="var(--viz-contextual)" fillOpacity={OPACITY[Math.min(i, OPACITY.length - 1)]} />
              ))}
              <LabelList dataKey="count" position="right" style={{ fill: "var(--text-primary)", fontSize: 12 }} />
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    </Card>
  )
}
