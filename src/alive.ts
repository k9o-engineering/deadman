import type { Env } from "./types.ts";
import { getOptionalEnvValue } from "./config.ts";
import { postTeamsCard } from "./notify.ts";

interface StatusBody {
  status: string;
  lastHeartbeat: string | null;
  isAlerting: boolean;
}

/**
 * Once-a-day line to a chat channel so the Worker's own silence is visible: if the line stops arriving,
 * the Worker (or its schedule) is gone. Carries only the status word and the last-heartbeat time.
 */
export async function sendAliveLine(env: Env, status: StatusBody): Promise<boolean> {
  const url = getOptionalEnvValue(env.TEAMS_ALIVE_WEBHOOK_URL);
  if (!url) return false;
  const last = status.lastHeartbeat ?? "none yet";
  const bad = status.status !== "healthy";
  await postTeamsCard(
    url,
    bad ? "Dead man's switch alive - alerting system NOT healthy" : "Dead man's switch alive",
    `Status: ${status.status}\nLast heartbeat at ${last}`,
    bad ? "Attention" : "Accent",
  );
  return true;
}
