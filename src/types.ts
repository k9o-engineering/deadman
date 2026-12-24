import { z } from "zod/v4";

// --- Env ---

export interface Env extends Cloudflare.Env {
  // Auth
  AUTH_TOKEN: string;
  // Optional second token accepted during rotation (set it, switch senders, promote it to AUTH_TOKEN, clear it)
  AUTH_TOKEN_NEXT?: string;
  // Slack
  SLACK_WEBHOOK_URL?: string;
  // Discord
  DISCORD_WEBHOOK_URL?: string;
  // Microsoft Teams (Workflows webhook)
  TEAMS_WEBHOOK_URL?: string;
  // Microsoft Teams webhook for the once-a-day "alive" line (a different channel from the alerts); optional
  TEAMS_ALIVE_WEBHOOK_URL?: string;
  // Telegram
  TELEGRAM_BOT_TOKEN?: string;
  TELEGRAM_CHAT_ID?: string;
  // Cloudflare Email Routing
  EMAIL_FROM?: string;
  EMAIL_TO?: string;
  // Custom alert messages (templates with {elapsed_minutes}, {source}, {last_heartbeat}, {checked_at})
  ALERT_TITLE?: string;
  ALERT_MESSAGE?: string;
  RECOVERY_TITLE?: string;
  RECOVERY_MESSAGE?: string;
}

// --- Alertmanager webhook payload (Zod validated) ---
// Only validate the fields we actually use. Lenient on everything else so
// Alertmanager version changes don't silently break the dead man's switch.

const AlertmanagerAlertSchema = z
  .object({
    status: z.enum(["firing", "resolved"]),
    labels: z.record(z.string(), z.string()),
  })
  .loose();

export const AlertmanagerPayloadSchema = z
  .object({
    alerts: z.array(AlertmanagerAlertSchema).min(1),
  })
  .loose();

export type AlertmanagerPayload = z.infer<typeof AlertmanagerPayloadSchema>;
export type AlertmanagerAlert = z.infer<typeof AlertmanagerAlertSchema>;

// --- Heartbeat state ---

export interface HeartbeatState {
  lastHeartbeat: number;
  lastAlertSent: number;
  isAlerting: boolean;
  source: string;
}
