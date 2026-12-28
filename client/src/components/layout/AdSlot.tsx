interface AdSlotProps {
  slotId: string;
  label?: string;
}

/**
 * Reserved advertisement container for future AdSense / clearly-labelled educational sponsorship.
 * Renders unobtrusively without cluttering the editorial reading experience.
 */
export function AdSlot({ slotId, label = 'Reserved Advertisement Space' }: AdSlotProps) {
  return (
    <aside
      aria-label="Sponsored content placeholder"
      data-ad-slot={slotId}
      className="my-8 rounded border border-dashed border-line-strong bg-surface/60 px-4 py-5 text-center"
    >
      <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-ink-secondary">
        {label}
      </p>
      <p className="mt-1 text-xs text-ink-secondary">
        Unobtrusive partner or preparation-resource placement (slot: <code>{slotId}</code>)
      </p>
    </aside>
  );
}
