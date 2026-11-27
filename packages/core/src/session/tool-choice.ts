export * as SessionToolChoice from "./tool-choice"

import type { PromptInput } from "@opencode-ai/schema/prompt-input"
import type { SessionSchema } from "./schema"

export type Value = PromptInput.ToolChoice

const pending = new Map<SessionSchema.ID, Value>()

export function set(sessionID: SessionSchema.ID, choice: Value | undefined): void {
  if (choice === undefined) {
    pending.delete(sessionID)
  } else {
    pending.set(sessionID, choice)
  }
}

export function get(sessionID: SessionSchema.ID): Value | undefined {
  return pending.get(sessionID)
}

export function clear(sessionID: SessionSchema.ID): void {
  pending.delete(sessionID)
}

/**
 * Resolve the effective LLM toolChoice for a single step:
 * - `stepLimitReached` always forces `"none"`.
 * - `"required"` and named-tool choices apply only on step 1 when tools exist,
 *   so step 2+ (after the forced tool executes) can emit the final reply
 *   instead of looping infinitely, and empty tool lists never trigger 400s.
 */
export function resolve(
  configured: Value | undefined,
  opts: { readonly step: number; readonly stepLimitReached: boolean; readonly hasTools: boolean },
): Value | undefined {
  if (opts.stepLimitReached) return "none"
  if (configured === undefined) return undefined
  if (configured === "none" || configured === "auto") return configured
  if (opts.step !== 1 || !opts.hasTools) return undefined
  return configured
}
