"use client";

type Props = {
  listening: boolean;
  onPress: () => void;
  disabled?: boolean;
  startLabel: string;
  stopLabel: string;
};

export function MicButton({ listening, onPress, disabled, startLabel, stopLabel }: Props) {
  return (
    <div className="relative flex items-center justify-center">
      {listening && (
        <>
          <span className="animate-ring absolute h-40 w-40 rounded-full bg-saffron/40" />
          <span className="animate-ring absolute h-40 w-40 rounded-full bg-saffron/30 [animation-delay:0.5s]" />
        </>
      )}
      <button
        type="button"
        onClick={onPress}
        disabled={disabled}
        aria-label={listening ? stopLabel : startLabel}
        className="relative grid h-36 w-36 place-items-center rounded-full bg-gradient-to-br from-saffron to-saffron-deep text-white shadow-[0_20px_50px_-12px_rgba(255,122,26,0.6)] transition active:scale-95 disabled:opacity-50"
      >
        <svg width="44" height="44" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <rect x="9" y="2" width="6" height="12" rx="3" />
          <path d="M5 10a7 7 0 0 0 14 0M12 19v3" />
        </svg>
      </button>
    </div>
  );
}
