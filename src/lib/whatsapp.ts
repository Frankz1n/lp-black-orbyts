import {
  formatBudgetLabel,
  urgencyOptions,
  type LeadValues,
} from "./lead-schema";

export const WHATSAPP_NUMBER = "5551989573146";

function labelFromOptions<T extends string>(
  options: readonly { value: T; label: string }[],
  value: T,
): string {
  return options.find((option) => option.value === value)?.label ?? value;
}

export function formatWhatsAppDisplay(digits: string): string {
  const clean = digits.replace(/\D/g, "").slice(0, 11);

  if (clean.length <= 2) return clean;
  if (clean.length <= 6) return `(${clean.slice(0, 2)}) ${clean.slice(2)}`;
  if (clean.length <= 10) {
    return `(${clean.slice(0, 2)}) ${clean.slice(2, 6)}-${clean.slice(6)}`;
  }

  return `(${clean.slice(0, 2)}) ${clean.slice(2, 7)}-${clean.slice(7)}`;
}

function toBrazilPhone(digits: string): string {
  const clean = digits.replace(/\D/g, "");
  if (clean.startsWith("55")) return clean;
  return `55${clean}`;
}

export function buildCustomerChatUrl(whatsappDigits: string): string {
  return `https://wa.me/${toBrazilPhone(whatsappDigits)}`;
}

export function buildOwnerLeadMessage(
  lead: LeadValues & { id?: string; createdAt?: string },
): string {
  const createdAt = lead.createdAt
    ? new Date(lead.createdAt).toLocaleString("pt-BR", {
        timeZone: "America/Sao_Paulo",
      })
    : new Date().toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" });

  return [
    "🟢 *Novo lead — Black Friday Orbyts*",
    "",
    `👤 *Nome:* ${lead.name}`,
    `📱 *WhatsApp:* ${formatWhatsAppDisplay(lead.whatsapp)}`,
    `⚡ *Urgência:* ${labelFromOptions(urgencyOptions, lead.urgency)}`,
    `💰 *Investimento:* ${formatBudgetLabel(lead)}`,
    "",
    `👉 *Chamar cliente:* ${buildCustomerChatUrl(lead.whatsapp)}`,
    `🕐 ${createdAt}`,
    lead.id ? `🆔 ${lead.id}` : "",
  ]
    .filter(Boolean)
    .join("\n");
}

export function buildLeadWhatsAppUrl(lead: LeadValues): string {
  return `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(
    buildOwnerLeadMessage(lead),
  )}`;
}

export const quickWhatsAppUrl = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(
  "Olá! Vim da página da Orbyts e quero conversar sobre um sistema para minha empresa.",
)}`;
