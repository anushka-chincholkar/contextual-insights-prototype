/* Brief §5: a "Concept prototype" pill (caption, bg-sunken, text-muted, radius-pill). Static, not a control. */
export function ConceptPill() {
  return (
    <span className="inline-flex h-6 items-center rounded-full border border-border bg-sunken px-2.5 text-caption text-muted">
      Concept prototype
    </span>
  )
}
