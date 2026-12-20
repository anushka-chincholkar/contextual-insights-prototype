/* Brief §5: the prototype pill (caption, bg-sunken, text-muted, radius-pill), naming its author. Static, not a control. */
export function ConceptPill() {
  return (
    <span className="inline-flex h-6 items-center rounded-full whitespace-nowrap border border-border bg-sunken px-2.5 text-caption text-muted">
      Prototype by Anushka Chincholkar
    </span>
  )
}
