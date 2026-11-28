import { NextResponse } from "next/server";
import { z } from "zod";
import { leadSchema } from "@/lib/lead-schema";
import { saveLead } from "@/lib/leads-store";
import { sendLeadConversionEvent } from "@/lib/meta-capi";
import { notifyOwnerWhatsApp } from "@/lib/notify-whatsapp";
import { buildCustomerChatUrl, quickWhatsAppUrl } from "@/lib/whatsapp";

const requestSchema = leadSchema.and(
  z.object({
    meta: z
      .object({
        fbp: z.string().optional(),
        fbc: z.string().optional(),
        eventSourceUrl: z.string().url().optional(),
        clientUserAgent: z.string().optional(),
      })
      .optional(),
  }),
);

function getClientIp(request: Request): string | undefined {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0]?.trim();
  return request.headers.get("x-real-ip") ?? undefined;
}

export async function POST(request: Request) {
  let body: unknown;

  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Payload inválido" }, { status: 400 });
  }

  const parsed = requestSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json(
      { error: "Dados inválidos", issues: parsed.error.flatten() },
      { status: 400 },
    );
  }

  const { meta, ...leadData } = parsed.data;

  if (leadData.website) {
    return NextResponse.json({ ok: true });
  }

  try {
    const stored = await saveLead(leadData);
    const notify = await notifyOwnerWhatsApp(stored);

    if (!notify.sent) {
      console.warn("[lead-notify]", notify.error ?? "notificação não enviada");
    }

    const capi = await sendLeadConversionEvent(leadData, stored.id, {
      clientUserAgent:
        meta?.clientUserAgent ?? request.headers.get("user-agent") ?? undefined,
      clientIpAddress: getClientIp(request),
      fbp: meta?.fbp,
      fbc: meta?.fbc,
      eventSourceUrl: meta?.eventSourceUrl,
    });

    if (!capi.sent) {
      console.warn("[meta-capi]", capi.error ?? "evento Lead não enviado");
    }

    console.info("[lead]", {
      id: stored.id,
      name: stored.name,
      projectType: stored.projectType,
      priceFit: stored.priceFit,
      startWhen: stored.startWhen,
      whatsapp: stored.whatsapp,
      notified: notify.sent,
      channel: notify.channel,
      capi: capi.sent,
      at: stored.createdAt,
    });

    return NextResponse.json({
      ok: true,
      id: stored.id,
      createdAt: stored.createdAt,
      notified: notify.sent,
      capi: capi.sent,
      customerChatUrl: buildCustomerChatUrl(stored.whatsapp),
      quickWhatsAppUrl,
    });
  } catch (error) {
    console.error("[lead-save]", error);
    return NextResponse.json(
      { error: "Não foi possível salvar o lead. Tente novamente." },
      { status: 500 },
    );
  }
}
