"use client";

import { Mic, Square } from "lucide-react";

type Props = {
  listening: boolean;
  onPress: () => void;
  disabled?: boolean;
  startLabel: string;
  stopLabel: string;
};

/** The main action of the app: a large lit 3D orb on a soft floor shadow. */
export function MicButton({ listening, onPress, disabled, startLabel, stopLabel }: Props) {
  return (
    <div className="relative flex flex-col items-center">
      <div className={`relative grid place-items-center ${listening ? "" : "animate-float"}`}>
        {listening && (
          <>
            <span className="animate-ring absolute size-44 rounded-full bg-saffron/35" />
            <span className="animate-ring absolute size-44 rounded-full bg-saffron/25 [animation-delay:0.5s]" />
          </>
        )}
        {/* outer glass ring */}
        <span className="absolute size-48 rounded-full bg-gradient-to-b from-white/80 to-white/10 shadow-[inset_0_2px_6px_rgba(255,255,255,0.9),0_10px_30px_-10px_rgba(120,60,10,0.25)] ring-1 ring-black/5" />
        <button
          type="button"
          onClick={onPress}
          disabled={disabled}
          aria-label={listening ? stopLabel : startLabel}
          aria-pressed={listening}
          className="orb relative grid size-40 place-items-center rounded-full text-white outline-none focus-visible:ring-4 focus-visible:ring-ring/50 disabled:opacity-50"
        >
          {listening ? (
            <Square className="size-12 fill-white drop-shadow-[0_3px_4px_rgba(80,20,0,0.45)]" aria-hidden />
          ) : (
            <Mic className="size-16 drop-shadow-[0_4px_5px_rgba(80,20,0,0.45)]" strokeWidth={2.2} aria-hidden />
          )}
        </button>
      </div>
      <span className="orb-floor mt-3 h-5 w-36 rounded-full" aria-hidden />
    </div>
  );
}
