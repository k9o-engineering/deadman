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
      { status: "healthy", lastHeartbeat: "2026-12-24T20:19:53.393Z", alarmAt: new Date(Date.now() + 120_000).toISOString(), isAlerting: false },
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

import { alarmBroken } from "./alive.ts";

describe("alarm check", () => {
  const now = Date.parse("2026-12-24T12:00:00Z");
  test("armed in the future is fine", () => {
    expect(alarmBroken({ status: "healthy", lastHeartbeat: "2026-12-24T11:58:00Z", alarmAt: "2026-12-24T12:03:00Z", isAlerting: false }, now)).toBe(false);
  });
  test("no alarm while heartbeats arrive is broken", () => {
    expect(alarmBroken({ status: "healthy", lastHeartbeat: "2026-12-24T11:58:00Z", alarmAt: null, isAlerting: false }, now)).toBe(true);
  });
  test("alarm in the past while heartbeats arrive is broken", () => {
    expect(alarmBroken({ status: "healthy", lastHeartbeat: "2026-12-24T11:58:00Z", alarmAt: "2026-12-24T11:59:00Z", isAlerting: false }, now)).toBe(true);
  });
  test("no heartbeat yet and no alarm is not broken", () => {
    expect(alarmBroken({ status: "waiting", lastHeartbeat: null, alarmAt: null, isAlerting: false }, now)).toBe(false);
  });
  test("the line says armed until, and flips when broken", async () => {
    const calls = capture();
    const future = new Date(Date.now() + 120_000).toISOString();
    const hb = new Date(Date.now() - 60_000).toISOString();
    await sendAliveLine({ TEAMS_ALIVE_WEBHOOK_URL: "https://example.test/hook" } as never, { status: "healthy", lastHeartbeat: hb, alarmAt: future, isAlerting: false });
    expect(calls[0]!.body).toContain("armed until");
    expect(calls[0]!.body).not.toContain("NOT healthy");
    await sendAliveLine({ TEAMS_ALIVE_WEBHOOK_URL: "https://example.test/hook" } as never, { status: "healthy", lastHeartbeat: hb, alarmAt: null, isAlerting: false });
    expect(calls[1]!.body).toContain("NOT armed");
    expect(calls[1]!.body).toContain("NOT healthy");
  });
});
