"use client";

import { useEffect, useState } from "react";
import { onDataChange, pendingCount, syncState, type SyncState } from "@/lib/sync";

/** A number that goes up whenever synced data changes; add it to a page's load effect. */
export function useDataVersion(): number {
  const [v, setV] = useState(0);
  useEffect(() => {
    const off = onDataChange(() => setV((n) => n + 1));
    return () => {
      off();
    };
  }, []);
  return v;
}

export function useSyncStatus(): { state: SyncState; pending: number } {
  const [s, setS] = useState<{ state: SyncState; pending: number }>({ state: "synced", pending: 0 });
  useEffect(() => {
    const read = () => setS({ state: syncState(), pending: pendingCount() });
    read();
    const off = onDataChange(read);
    return () => {
      off();
    };
  }, []);
  return s;
}
