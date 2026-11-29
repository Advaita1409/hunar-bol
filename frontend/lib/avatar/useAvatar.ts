"use client";

import { useEffect, useState } from "react";
import { loadActiveAvatar, onAvatarsChange } from "@/lib/avatar/store";
import type { AvatarConfig } from "@/lib/avatar/types";

/** The worker's current avatar (or null before one is made), kept up to date across screens. */
export function useActiveAvatar(): { avatar: AvatarConfig | null; ready: boolean } {
  const [state, setState] = useState<{ avatar: AvatarConfig | null; ready: boolean }>({ avatar: null, ready: false });
  useEffect(() => {
    const read = () => setState({ avatar: loadActiveAvatar(), ready: true });
    read();
    const off = onAvatarsChange(read);
    return () => {
      off();
    };
  }, []);
  return state;
}
