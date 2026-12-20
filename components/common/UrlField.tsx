"use client"

import * as React from "react"
import { Globe } from "lucide-react"
import { cn } from "@/lib/utils"

/*
 * The URL input used on screens 1 and 3: 44px tall, a globe icon inside on the left, mono text,
 * an input border that meets 3:1 (Plan D1), and inline validation in caption danger underneath.
 */
type Props = Omit<React.ComponentProps<"input">, "type"> & {
  label: string
  error?: string | null
}

export function UrlField({ label, error, className, id, ...props }: Props) {
  const autoId = React.useId()
  const inputId = id ?? autoId
  const errorId = `${inputId}-error`
  return (
    <div className={cn("min-w-0 flex-1", className)}>
      <label htmlFor={inputId} className="sr-only">
        {label}
      </label>
      <div className="relative">
        <Globe aria-hidden="true" className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted" />
        <input
          id={inputId}
          type="url"
          inputMode="url"
          autoComplete="url"
          spellCheck={false}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? errorId : undefined}
          className={cn(
            "h-11 w-full rounded-md border bg-surface pr-3 pl-9 font-mono text-mono text-primary placeholder:text-muted",
            error ? "border-danger" : "border-border-input"
          )}
          {...props}
        />
      </div>
      {error && (
        <p id={errorId} className="mt-1.5 text-caption text-danger">
          {error}
        </p>
      )}
    </div>
  )
}
