import { z } from "zod";

export const urgencyOptions = [
  { value: "imediato", label: "Imediatamente" },
  { value: "1semana", label: "Em até 1 semana" },
  { value: "1mes", label: "Em até 1 mês" },
  { value: "pesquisando", label: "Estou pesquisando" },
] as const;

export const budgetOptions = [
  { value: "blackfriday", label: "Condição Black Friday (R$ 3.490)" },
  { value: "acima_bf", label: "Acima da condição Black Friday" },
  { value: "personalizado", label: "Outro valor (informar)" },
] as const;

export type UrgencyValue = (typeof urgencyOptions)[number]["value"];
export type BudgetValue = (typeof budgetOptions)[number]["value"];

export const leadSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(5, "Informe seu nome completo")
      .max(100, "Nome muito longo")
      .refine((value) => value.split(/\s+/).filter(Boolean).length >= 2, {
        message: "Informe nome e sobrenome",
      }),
    urgency: z.enum(
      urgencyOptions.map((option) => option.value) as [
        UrgencyValue,
        ...UrgencyValue[],
      ],
      { error: "Selecione uma opção" },
    ),
    budget: z.enum(
      budgetOptions.map((option) => option.value) as [
        BudgetValue,
        ...BudgetValue[],
      ],
      { error: "Selecione uma opção" },
    ),
    budgetCustom: z.string().optional(),
    whatsapp: z
      .string()
      .trim()
      .transform((value) => value.replace(/\D/g, ""))
      .refine((digits) => digits.length >= 10 && digits.length <= 11, {
        message: "WhatsApp inválido. Use DDD + número",
      }),
    website: z.string().max(0).optional(),
  })
  .superRefine((data, ctx) => {
    if (data.budget !== "personalizado") return;

    const digits = (data.budgetCustom ?? "").replace(/\D/g, "");
    const amount = Number(digits);

    if (!digits || Number.isNaN(amount) || amount < 100) {
      ctx.addIssue({
        code: "custom",
        path: ["budgetCustom"],
        message: "Informe o valor que você tinha em mente",
      });
    }
  });

export type LeadValues = z.infer<typeof leadSchema>;

export function formatCurrencyInput(digits: string): string {
  const clean = digits.replace(/\D/g, "").slice(0, 8);
  if (!clean) return "";

  const amount = Number(clean);
  return amount.toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  });
}

export function parseCurrencyDigits(value: string): string {
  return value.replace(/\D/g, "").slice(0, 8);
}

export function formatBudgetLabel(lead: LeadValues): string {
  if (lead.budget === "personalizado") {
    const digits = (lead.budgetCustom ?? "").replace(/\D/g, "");
    const amount = Number(digits);
    if (!digits || Number.isNaN(amount)) return "Outro valor";
    return `Valor informado: ${amount.toLocaleString("pt-BR", {
      style: "currency",
      currency: "BRL",
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    })}`;
  }

  return (
    budgetOptions.find((option) => option.value === lead.budget)?.label ??
    lead.budget
  );
}
