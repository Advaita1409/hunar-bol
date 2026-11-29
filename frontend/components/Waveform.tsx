/** Level bars shown only while listening, so they mean "I can hear you" rather than decorate. */
export function Waveform({ active }: { active: boolean }) {
  if (!active) return null;
  return (
    <div className="mt-2 flex h-6 items-center gap-1" aria-hidden>
      {Array.from({ length: 16 }).map((_, i) => (
        <span key={i} className="wave-bar h-full w-1 rounded-full bg-foreground" style={{ animationDelay: `${(i % 6) * 0.09}s` }} />
      ))}
    </div>
  );
}
