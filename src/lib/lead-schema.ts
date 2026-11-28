import { z } from "zod";

export const projectTypeOptions = [
  { value: "sistema", label: "Sistema" },
  { value: "aplicativo", label: "Aplicativo" },
  { value: "automacao", label: "Automação" },
  {
    value: "sistema_app_automacao",
    label: "Sistema + Aplicativo = Automação de brinde",
  },
] as const;

export const priceFitOptions = [
  { value: "sim", label: "Sim" },
  { value: "nao", label: "Não" },
] as const;

export const startWhenOptions = [
  { value: "imediatamente", label: "Imediatamente" },
  { value: "7dias", label: "Em 7 dias" },
  { value: "pesquisando", label: "Estou só pesquisando" },
] as const;

export type ProjectTypeValue = (typeof projectTypeOptions)[number]["value"];
export type PriceFitValue = (typeof priceFitOptions)[number]["value"];
export type StartWhenValue = (typeof startWhenOptions)[number]["value"];

export const leadSchema = z.object({
  name: z
    .string()
    .trim()
    .min(5, "Informe seu nome completo")
    .max(100, "Nome muito longo")
    .refine((value) => value.split(/\s+/).filter(Boolean).length >= 2, {
      message: "Informe nome e sobrenome",
    }),
  projectType: z.enum(
    projectTypeOptions.map((option) => option.value) as [
      ProjectTypeValue,
      ...ProjectTypeValue[],
    ],
    { error: "Selecione uma opção" },
  ),
  problem: z
    .string()
    .trim()
    .min(20, "Conte um pouco mais sobre o problema")
    .max(1200, "Texto muito longo"),
  priceFit: z.enum(
    priceFitOptions.map((option) => option.value) as [
      PriceFitValue,
      ...PriceFitValue[],
    ],
    { error: "Selecione uma opção" },
  ),
  whatsapp: z
    .string()
    .trim()
    .transform((value) => value.replace(/\D/g, ""))
    .refine((digits) => digits.length >= 10 && digits.length <= 11, {
      message: "WhatsApp inválido. Use DDD + número",
    }),
  startWhen: z.enum(
    startWhenOptions.map((option) => option.value) as [
      StartWhenValue,
      ...StartWhenValue[],
    ],
    { error: "Selecione uma opção" },
  ),
  website: z.string().max(0).optional(),
});

export type LeadValues = z.infer<typeof leadSchema>;

export function labelFromOptions<T extends string>(
  options: readonly { value: T; label: string }[],
  value: T,
): string {
  return options.find((option) => option.value === value)?.label ?? value;
}
