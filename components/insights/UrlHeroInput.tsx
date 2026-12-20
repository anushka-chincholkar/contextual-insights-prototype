"use client"

import * as React from "react"
import { Card } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { UrlField } from "@/components/common/UrlField"
import { ChipButton } from "@/components/common/ChipButton"
import { EXAMPLE_CHIPS } from "@/data/examples"

/*
 * Screen 1, input card (Brief §6 URL input, §7 screen 1): title with the three steps on the right,
 * one 44px input and "Analyse my content", then the example chips (one fixture site, two live demo sites) and the visitor allowance.
 */
type Props = {
  value: string
  onChange: (value: string) => void
  onSubmit: (value: string) => void
  error: string | null
  busy: boolean
  sitesRemaining?: number
}

const STEPS = ["Paste a page", "We label your pages", "See how buyers see them"]

export function UrlHeroInput({ value, onChange, onSubmit, error, busy, sitesRemaining }: Props) {
  return (
    <Card hero className="col-span-12">
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
        <h2 className="text-title-section text-primary">Get more from readers without a user ID</h2>
        <ol className="flex flex-wrap gap-x-5 gap-y-1 text-body-sm text-secondary">
          {STEPS.map((step, i) => (
            <li key={step}>
              <span className="mr-1 font-semibold text-action-hover">{i + 1}</span>
              {step}
            </li>
          ))}
        </ol>
      </div>

      <form
        className="mt-4 flex flex-wrap items-start gap-3"
        noValidate
        onSubmit={(e) => {
          e.preventDefault()
          onSubmit(value)
        }}
      >
        <UrlField
          label="Page address"
          placeholder="https://www.yoursite.co.uk"
          value={value}
          error={error}
          onChange={(e) => onChange(e.target.value)}
        />
        <Button type="submit" className="h-11" loading={busy}>
          {busy ? "Analysing…" : "Analyse my content"}
        </Button>
      </form>

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <span className="text-body-sm text-secondary">Or try an example:</span>
        {EXAMPLE_CHIPS.map((example) => (
          <ChipButton
            key={example.startUrl}
            onClick={() => {
              onChange(example.startUrl)
              onSubmit(example.startUrl)
            }}
          >
            {example.chip}
          </ChipButton>
        ))}
        {sitesRemaining !== undefined && (
          <span className="ml-auto text-caption text-muted">
            {sitesRemaining === 1 ? "1 new site left today" : `${sitesRemaining} new sites left today`}
          </span>
        )}
      </div>
    </Card>
  )
}
