import { describe, expect, test } from "bun:test"
import { Schema } from "effect"
import { PromptInput } from "@opencode-ai/schema/prompt-input"
import { SessionSchema } from "@opencode-ai/core/session/schema"
import { SessionToolChoice } from "@opencode-ai/core/session/tool-choice"
import { ConfigMigrateV1 } from "@opencode-ai/core/v1/config/migrate"
import { ConfigAgentV1 } from "@opencode-ai/core/v1/config/agent"

describe("SessionToolChoice", () => {
  const sid = SessionSchema.ID.make("ses_tool_choice_test")

  test("stores, overwrites, and clears per-session toolChoice", () => {
    SessionToolChoice.clear(sid)
    expect(SessionToolChoice.get(sid)).toBeUndefined()

    SessionToolChoice.set(sid, "required")
    expect(SessionToolChoice.get(sid)).toBe("required")

    SessionToolChoice.set(sid, { type: "tool", name: "kb_search" })
    expect(SessionToolChoice.get(sid)).toEqual({ type: "tool", name: "kb_search" })

    SessionToolChoice.set(sid, undefined)
    expect(SessionToolChoice.get(sid)).toBeUndefined()
  })

  test("resolve enforces required/named choice only on step 1 when tools exist", () => {
    // step 1 with tools -> enforced
    expect(SessionToolChoice.resolve("required", { step: 1, stepLimitReached: false, hasTools: true })).toBe("required")
    expect(
      SessionToolChoice.resolve({ type: "tool", name: "kb_search" }, { step: 1, stepLimitReached: false, hasTools: true }),
    ).toEqual({ type: "tool", name: "kb_search" })

    // step 2+ -> cleared so model can emit final answer after tool result
    expect(SessionToolChoice.resolve("required", { step: 2, stepLimitReached: false, hasTools: true })).toBeUndefined()
    expect(
      SessionToolChoice.resolve({ type: "tool", name: "kb_search" }, { step: 2, stepLimitReached: false, hasTools: true }),
    ).toBeUndefined()

    // no tools -> never send required/named (avoids provider 400s)
    expect(SessionToolChoice.resolve("required", { step: 1, stepLimitReached: false, hasTools: false })).toBeUndefined()

    // none / auto pass through on any step; stepLimitReached always forces none
    expect(SessionToolChoice.resolve("none", { step: 2, stepLimitReached: false, hasTools: true })).toBe("none")
    expect(SessionToolChoice.resolve("auto", { step: 2, stepLimitReached: false, hasTools: true })).toBe("auto")
    expect(SessionToolChoice.resolve("required", { step: 1, stepLimitReached: true, hasTools: true })).toBe("none")
    expect(SessionToolChoice.resolve(undefined, { step: 1, stepLimitReached: false, hasTools: true })).toBeUndefined()
  })

  test("PromptInput.ToolChoice schema accepts modes and named tools", () => {
    const decode = Schema.decodeUnknownSync(PromptInput.ToolChoice)
    expect(decode("auto")).toBe("auto")
    expect(decode("required")).toBe("required")
    expect(decode("none")).toBe("none")
    expect(decode({ type: "tool", name: "update_field" })).toEqual({ type: "tool", name: "update_field" })
    expect(() => decode("bogus")).toThrow()
  })

  test("ConfigMigrateV1.migrateAgent preserves tool_choice into v2 config", () => {
    const parsed = Schema.decodeUnknownSync(ConfigAgentV1.Info)({
      mode: "primary",
      tool_choice: "required",
    })
    const migrated = ConfigMigrateV1.migrateAgent(parsed)
    expect(migrated.tool_choice).toBe("required")
  })
})
