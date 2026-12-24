import { afterEach, describe, expect, mock, test } from "bun:test";
import { sendAliveLine } from "./alive.ts";

const realFetch = globalThis.fetch;
afterEach(() => { globalThis.fetch = realFetch; });

function capture() {
  const calls: { url: string; body: string }[] = [];
  globalThis.fetch = mock(async (url: string, init: RequestInit) => {
    calls.push({ url, body: String(init.body) });
    return new Response("ok", { status: 202 });
  }) as never;
  return calls;
}

describe("sendAliveLine", () => {
  test("posts the status word and last heartbeat only", async () => {
    const calls = capture();
    const sent = await sendAliveLine(
      { TEAMS_ALIVE_WEBHOOK_URL: "https://example.test/hook" } as never,
      { status: "healthy", lastHeartbeat: "2026-12-24T20:19:53.393Z", isAlerting: false },
    );
    expect(sent).toBe(true);
    expect(calls).toHaveLength(1);
    expect(calls[0]!.body).toContain("Dead man's switch alive");
    expect(calls[0]!.body).toContain("2026-12-24T20:19:53.393Z");
    expect(calls[0]!.body).toContain("Accent");
  });
  test("flags an unhealthy status", async () => {
    const calls = capture();
    await sendAliveLine(
      { TEAMS_ALIVE_WEBHOOK_URL: "https://example.test/hook" } as never,
      { status: "waiting", lastHeartbeat: null, isAlerting: false },
    );
    expect(calls[0]!.body).toContain("NOT healthy");
    expect(calls[0]!.body).toContain("none yet");
    expect(calls[0]!.body).toContain("Attention");
  });
  test("does nothing without a webhook", async () => {
    const calls = capture();
    expect(await sendAliveLine({} as never, { status: "healthy", lastHeartbeat: null, isAlerting: false })).toBe(false);
    expect(calls).toHaveLength(0);
  });
  test("throws when the webhook fails", async () => {
    globalThis.fetch = mock(async () => new Response("no", { status: 500 })) as never;
    await expect(
      sendAliveLine({ TEAMS_ALIVE_WEBHOOK_URL: "https://example.test/hook" } as never, { status: "healthy", lastHeartbeat: null, isAlerting: false }),
    ).rejects.toThrow("500");
  });
});
