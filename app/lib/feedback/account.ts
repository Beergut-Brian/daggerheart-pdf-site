"use client";
import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import { browserClient } from "../supabase/client";
import type { Db } from "./api";

export type Account =
  | { state: "loading" }
  | { state: "off" }
  | { state: "out" }
  | { state: "in"; userId: string; name: string | null; gm: boolean };

const noSubscribe = () => () => {};

/** Who is looking at the board: signed out, a player (with their display name) or the GM. */
export function useAccount(): { db: Db | null | undefined; account: Account; reload: () => void } {
  // undefined on the server and during hydration; null when accounts are off
  const client = useSyncExternalStore(noSubscribe, browserClient, () => undefined);
  const [account, setAccount] = useState<Account>({ state: "loading" });
  const [tick, setTick] = useState(0);
  const reload = useCallback(() => setTick((n) => n + 1), []);

  useEffect(() => {
    if (client === undefined) return;
    if (client === null) { setAccount({ state: "off" }); return; }
    let live = true;
    const load = async (userId: string | null) => {
      if (!userId) { if (live) setAccount({ state: "out" }); return; }
      const { data } = await client.from("profiles").select("display_name, role").eq("id", userId).maybeSingle();
      if (live) setAccount({ state: "in", userId, name: data?.display_name ?? null, gm: data?.role === "gm" });
    };
    client.auth.getSession().then(({ data }) => load(data.session?.user.id ?? null));
    const { data: sub } = client.auth.onAuthStateChange((event, session) => {
      if (event === "INITIAL_SESSION") return;
      // never await Supabase from inside this callback: defer
      setTimeout(() => void load(session?.user.id ?? null), 0);
    });
    return () => { live = false; sub.subscription.unsubscribe(); };
  }, [client, tick]);

  return { db: client as Db | null | undefined, account, reload };
}
