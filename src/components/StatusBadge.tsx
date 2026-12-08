/**
 * StatusBadge — the recurring visual signature across the admin portal.
 *
 * Handoff §2.4: "non-color-only status indicators." Every badge pairs a
 * shape + label, never color alone, so status reads correctly for
 * colorblind users and in grayscale printouts of audit reports.
 */
type Tone = "neutral" | "info" | "positive" | "attention" | "critical";

const TONE_STYLES: Record<Tone, { bg: string; text: string; mark: string }> = {
  neutral: { bg: "bg-ink/5", text: "text-ink-soft", mark: "●" },
  info: { bg: "bg-blue-soft", text: "text-blue", mark: "◐" },
  positive: { bg: "bg-sage-soft", text: "text-sage", mark: "✓" },
  attention: { bg: "bg-gold-soft", text: "text-gold", mark: "▲" },
  critical: { bg: "bg-brick-soft", text: "text-brick", mark: "!" },
};

export function StatusBadge({ label, tone }: { label: string; tone: Tone }) {
  const style = TONE_STYLES[tone];
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-sm font-medium ${style.bg} ${style.text}`}
    >
      <span aria-hidden="true" className="text-xs leading-none">
        {style.mark}
      </span>
      {label}
    </span>
  );
}
