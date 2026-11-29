"use client";

import { Mic, Square } from "lucide-react";

type Props = {
  listening: boolean;
  onPress: () => void;
  disabled?: boolean;
  startLabel: string;
  stopLabel: string;
};

/** The talk key: a solid signal disc. While listening, a ring pulses so the state is visible at a glance. */
export function MicButton({ listening, onPress, disabled, startLabel, stopLabel }: Props) {
  return (
    <div className="relative grid shrink-0 place-items-center">
      {listening && <span className="animate-ring absolute size-24 rounded-full bg-saffron/50" aria-hidden />}
      <button
        type="button"
        onClick={onPress}
        disabled={disabled}
        aria-label={listening ? stopLabel : startLabel}
        aria-pressed={listening}
        className="orb relative grid size-20 place-items-center rounded-full outline-none focus-visible:ring-4 focus-visible:ring-ring/50 disabled:opacity-50 md:size-24"
      >
        {listening ? <Square className="size-8 fill-current" aria-hidden /> : <Mic className="size-9 md:size-10" strokeWidth={2.2} aria-hidden />}
      </button>
    </div>
  );
}
