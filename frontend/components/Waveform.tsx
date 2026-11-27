export function Waveform({ active }: { active: boolean }) {
  const bars = Array.from({ length: 21 });
  return (
    <div className="flex h-12 items-center justify-center gap-1" aria-hidden>
      {bars.map((_, i) => (
        <span
          key={i}
          className={`wave-bar w-1.5 rounded-full ${active ? "bg-saffron" : "bg-border"}`}
          style={{ height: "100%", animationDelay: `${(i % 7) * 0.09}s`, animationPlayState: active ? "running" : "paused" }}
        />
      ))}
    </div>
  );
}
