"use client";
import { useEffect } from "react";
import { startSync } from "../../lib/builder/syncRuntime";

/** Draws nothing. Starts character sync for the builder pages: signed out or accounts off, it does nothing. */
export default function SyncRunner() {
  useEffect(() => { startSync(); }, []);
  return null;
}
