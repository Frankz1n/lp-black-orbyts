import type { StoredLead } from "./leads-store";
import { buildOwnerLeadMessage, WHATSAPP_NUMBER } from "./whatsapp";

type NotifyResult = {
  sent: boolean;
  channel: "telegram" | "callmebot" | "webhook" | "none";
  error?: string;
};

async function notifyViaTelegram(message: string): Promise<NotifyResult> {
  const token = process.env.TELEGRAM_BOT_TOKEN?.trim();
  const chatId = process.env.TELEGRAM_CHAT_ID?.trim();

  if (!token || !chatId) {
    return { sent: false, channel: "none" };
  }

  const response = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      chat_id: chatId,
      text: message,
      disable_web_page_preview: true,
    }),
  });

  if (!response.ok) {
    const body = await response.text();
    return {
      sent: false,
      channel: "telegram",
      error: `Telegram status ${response.status}: ${body.slice(0, 200)}`,
    };
  }

  return { sent: true, channel: "telegram" };
}

async function notifyViaCallMeBot(message: string): Promise<NotifyResult> {
  const apiKey = process.env.CALLMEBOT_API_KEY?.trim();
  const phone = (process.env.CALLMEBOT_PHONE ?? WHATSAPP_NUMBER).replace(/\D/g, "");

  if (!apiKey) {
    return { sent: false, channel: "none" };
  }

  const url = new URL("https://api.callmebot.com/whatsapp.php");
  url.searchParams.set("phone", phone);
  url.searchParams.set("text", message);
  url.searchParams.set("apikey", apiKey);

  const response = await fetch(url.toString(), { method: "GET" });

  if (!response.ok) {
    return {
      sent: false,
      channel: "callmebot",
      error: `CallMeBot status ${response.status}`,
    };
  }

  return { sent: true, channel: "callmebot" };
}

async function notifyViaWebhook(lead: StoredLead, message: string): Promise<NotifyResult> {
  const webhookUrl = process.env.LEAD_WEBHOOK_URL?.trim();

  if (!webhookUrl) {
    return { sent: false, channel: "none" };
  }

  const response = await fetch(webhookUrl, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      event: "lead.created",
      message,
      lead,
    }),
  });

  if (!response.ok) {
    return {
      sent: false,
      channel: "webhook",
      error: `Webhook status ${response.status}`,
    };
  }

  return { sent: true, channel: "webhook" };
}

export async function notifyOwnerWhatsApp(lead: StoredLead): Promise<NotifyResult> {
  const message = buildOwnerLeadMessage(lead);

  try {
    const telegram = await notifyViaTelegram(message);
    if (telegram.sent) return telegram;

    const callMeBot = await notifyViaCallMeBot(message);
    if (callMeBot.sent) return callMeBot;

    const webhook = await notifyViaWebhook(lead, message);
    if (webhook.sent) return webhook;

    return {
      sent: false,
      channel: "none",
      error:
        telegram.error ??
        callMeBot.error ??
        webhook.error ??
        "Nenhum canal configurado (TELEGRAM_BOT_TOKEN + TELEGRAM_CHAT_ID)",
    };
  } catch (error) {
    return {
      sent: false,
      channel: "none",
      error: error instanceof Error ? error.message : "Falha ao notificar",
    };
  }
}
