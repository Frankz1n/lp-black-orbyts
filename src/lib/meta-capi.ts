import { createHash } from "node:crypto";
import type { LeadValues } from "./lead-schema";

const GRAPH_VERSION = "v21.0";

type MetaUserContext = {
  clientUserAgent?: string;
  clientIpAddress?: string;
  fbp?: string;
  fbc?: string;
  eventSourceUrl?: string;
};

function sha256(value: string): string {
  return createHash("sha256").update(value).digest("hex");
}

function normalizeAndHash(value: string): string {
  return sha256(value.trim().toLowerCase());
}

function toE164BrazilDigits(whatsapp: string): string {
  const digits = whatsapp.replace(/\D/g, "");
  if (digits.startsWith("55")) return digits;
  return `55${digits}`;
}

function splitName(fullName: string): { firstName: string; lastName: string } {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  const firstName = parts[0] ?? "";
  const lastName = parts.slice(1).join(" ");
  return { firstName, lastName };
}

export function buildLeadCapiPayload(
  lead: LeadValues,
  eventId: string,
  context: MetaUserContext,
) {
  const { firstName, lastName } = splitName(lead.name);
  const phone = toE164BrazilDigits(lead.whatsapp);

  const userData: Record<string, unknown> = {
    ph: [normalizeAndHash(phone)],
    client_user_agent: context.clientUserAgent,
  };

  if (firstName) userData.fn = [normalizeAndHash(firstName)];
  if (lastName) userData.ln = [normalizeAndHash(lastName)];
  if (context.clientIpAddress) userData.client_ip_address = context.clientIpAddress;
  if (context.fbp) userData.fbp = context.fbp;
  if (context.fbc) userData.fbc = context.fbc;

  return {
    data: [
      {
        event_name: "Lead",
        event_time: Math.floor(Date.now() / 1000),
        event_id: eventId,
        event_source_url: context.eventSourceUrl,
        action_source: "website",
        user_data: userData,
        custom_data: {
          lead_event_source: "orbyts-black-friday-lp",
          content_name: "Black Friday Orbyts Lead Form",
        },
      },
    ],
  };
}

export async function sendLeadConversionEvent(
  lead: LeadValues,
  eventId: string,
  context: MetaUserContext,
): Promise<{ sent: boolean; error?: string }> {
  const pixelId = process.env.NEXT_PUBLIC_META_PIXEL_ID?.trim();
  const accessToken = process.env.META_CAPI_ACCESS_TOKEN?.trim();

  if (!pixelId || !accessToken) {
    return {
      sent: false,
      error: "META_CAPI_ACCESS_TOKEN ou NEXT_PUBLIC_META_PIXEL_ID ausente",
    };
  }

  const payload = buildLeadCapiPayload(lead, eventId, context);
  const url = new URL(`https://graph.facebook.com/${GRAPH_VERSION}/${pixelId}/events`);
  url.searchParams.set("access_token", accessToken);

  try {
    const response = await fetch(url.toString(), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    const result = (await response.json()) as {
      events_received?: number;
      error?: { message?: string };
    };

    if (!response.ok || result.error) {
      return {
        sent: false,
        error: result.error?.message ?? `CAPI status ${response.status}`,
      };
    }

    return { sent: true };
  } catch (error) {
    return {
      sent: false,
      error: error instanceof Error ? error.message : "Falha ao enviar CAPI",
    };
  }
}
