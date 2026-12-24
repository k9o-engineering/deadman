import type { Env } from "./types.ts";
import { getOptionalEnvValue } from "./config.ts";
import { postTeamsCard } from "./notify.ts";

interface StatusBody {
  status: string;
  lastHeartbeat: string | null;
  alarmAt?: string | null;
  isAlerting: boolean;
}

/**
 * True when heartbeats are arriving but no alarm is armed for the future: the timer that would raise the
 * alert is broken, and /status alone would still say "healthy".
 */
export function alarmBroken(status: StatusBody, now: number = Date.now()): boolean {
  if (!status.lastHeartbeat) return false; // nothing has arrived yet: no alarm is expected
  if (!status.alarmAt) return true;
  return Date.parse(status.alarmAt) <= now;
}

/**
 * Once-a-day line to a chat channel so the Worker's own silence is visible: if the line stops arriving,
 * the Worker (or its schedule) is gone. Carries only the status word and the last-heartbeat time.
 */
export async function sendAliveLine(env: Env, status: StatusBody): Promise<boolean> {
  const url = getOptionalEnvValue(env.TEAMS_ALIVE_WEBHOOK_URL);
  if (!url) return false;
  const last = status.lastHeartbeat ?? "none yet";
  const broken = alarmBroken(status);
  const bad = status.status !== "healthy" || broken;
  const alarm = broken ? "NOT armed (timer broken)" : status.alarmAt ? `armed until ${status.alarmAt}` : "not needed yet";
  await postTeamsCard(
    url,
    bad ? "Dead man's switch alive - alerting system NOT healthy" : "Dead man's switch alive",
    `Status: ${status.status}\nLast heartbeat at ${last}\nAlarm ${alarm}`,
    bad ? "Attention" : "Accent",
  );
  return true;
}
