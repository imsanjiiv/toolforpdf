import { useCallback, useEffect, useRef, useState } from "react";
import { isCancelled, PdfError, toPdfError } from "@/lib/pdf/errors";

export interface RunContext {
  signal: AbortSignal;
  /** value 0-1, or null while the amount of work is unknown. */
  progress: (value: number | null, label?: string) => void;
}

export type JobState<T> =
  | { status: "idle" }
  | { status: "running"; value: number | null; label?: string }
  | { status: "success"; result: T }
  | { status: "error"; error: PdfError };

/** Runs one async job at a time with progress, cancellation and retry. */
export function useJob<T>() {
  const [state, setState] = useState<JobState<T>>({ status: "idle" });
  const controller = useRef<AbortController | null>(null);
  const last = useRef<((ctx: RunContext) => Promise<T>) | null>(null);

  const run = useCallback(async (task: (ctx: RunContext) => Promise<T>) => {
    if (controller.current) return; // a job is already running — ignore double clicks
    const ac = new AbortController();
    controller.current = ac;
    last.current = task;
    setState({ status: "running", value: null });
    try {
      const result = await task({
        signal: ac.signal,
        progress: (value, label) => {
          if (!ac.signal.aborted) setState({ status: "running", value, label });
        },
      });
      if (!ac.signal.aborted) setState({ status: "success", result });
    } catch (e) {
      if (ac.signal.aborted || isCancelled(e)) setState({ status: "idle" });
      else {
        if (!(e instanceof PdfError)) console.error(e);
        setState({ status: "error", error: toPdfError(e) });
      }
    } finally {
      if (controller.current === ac) controller.current = null;
    }
  }, []);

  const cancel = useCallback(() => {
    controller.current?.abort();
    controller.current = null;
    setState({ status: "idle" });
  }, []);

  const reset = useCallback(() => {
    controller.current?.abort();
    controller.current = null;
    setState({ status: "idle" });
  }, []);

  const retry = useCallback(() => {
    if (last.current) void run(last.current);
  }, [run]);

  useEffect(() => () => controller.current?.abort(), []);

  return { state, run, cancel, reset, retry };
}

/** Throws when the job was cancelled; call between steps of long main-thread work. */
export function checkAborted(signal: AbortSignal) {
  if (signal.aborted) throw new PdfError("cancelled", "Cancelled.");
}

/** Lets the browser paint and handle input between heavy steps. */
export const breathe = () => new Promise<void>((r) => setTimeout(r, 0));
