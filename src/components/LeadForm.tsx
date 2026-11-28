"use client";

import {
  FormEvent,
  KeyboardEvent,
  useEffect,
  useMemo,
  useRef,
  useState,
  useTransition,
} from "react";
import Image from "next/image";
import { ChevronLeft, ChevronRight } from "lucide-react";
import {
  budgetOptions,
  formatCurrencyInput,
  leadSchema,
  parseCurrencyDigits,
  urgencyOptions,
  type BudgetValue,
  type UrgencyValue,
} from "@/lib/lead-schema";
import { saveLeadToIndexedDb } from "@/lib/leads-idb";
import { readMetaCookies, trackMetaLead } from "@/lib/meta-pixel";
import { formatWhatsAppDisplay, quickWhatsAppUrl } from "@/lib/whatsapp";

type StepId = "welcome" | "name" | "urgency" | "budget" | "whatsapp" | "done";

const QUESTION_STEPS: StepId[] = ["name", "urgency", "budget", "whatsapp"];

export function LeadForm() {
  const [step, setStep] = useState<StepId>("welcome");
  const [name, setName] = useState("");
  const [urgency, setUrgency] = useState<UrgencyValue | "">("");
  const [budget, setBudget] = useState<BudgetValue | "">("");
  const [budgetCustom, setBudgetCustom] = useState("");
  const [whatsapp, setWhatsapp] = useState("");
  const [website, setWebsite] = useState("");
  const [error, setError] = useState("");
  const [isPending, startTransition] = useTransition();
  const inputRef = useRef<HTMLInputElement>(null);
  const customBudgetRef = useRef<HTMLInputElement>(null);

  const questionIndex = QUESTION_STEPS.indexOf(step);
  const progress =
    step === "welcome"
      ? 0
      : step === "done"
        ? 100
        : ((questionIndex + 1) / QUESTION_STEPS.length) * 100;

  const isQuestionStep = step !== "welcome" && step !== "done";

  const canContinue = useMemo(() => {
    if (step === "name") {
      const parts = name.trim().split(/\s+/).filter(Boolean);
      return name.trim().length >= 5 && parts.length >= 2;
    }
    if (step === "urgency") return Boolean(urgency);
    if (step === "budget") {
      if (!budget) return false;
      if (budget === "personalizado") {
        const amount = Number(budgetCustom.replace(/\D/g, ""));
        return Boolean(budgetCustom) && amount >= 100;
      }
      return true;
    }
    if (step === "whatsapp") {
      const digits = whatsapp.replace(/\D/g, "");
      return digits.length >= 10 && digits.length <= 11;
    }
    return true;
  }, [step, name, urgency, budget, budgetCustom, whatsapp]);

  useEffect(() => {
    if (step === "name" || step === "whatsapp") {
      inputRef.current?.focus();
    }
  }, [step]);

  useEffect(() => {
    if (step === "budget" && budget === "personalizado") {
      customBudgetRef.current?.focus();
    }
  }, [step, budget]);

  function goBack() {
    setError("");
    if (step === "name") setStep("welcome");
    if (step === "urgency") setStep("name");
    if (step === "budget") setStep("urgency");
    if (step === "whatsapp") setStep("budget");
  }

  function goNextFromChoice() {
    if (!canContinue) return;
    setError("");
    if (step === "urgency") setStep("budget");
    else if (step === "budget") setStep("whatsapp");
  }

  function submitLead() {
    if (website.trim()) {
      setStep("done");
      return;
    }

    const parsed = leadSchema.safeParse({
      name,
      urgency,
      budget,
      budgetCustom: budget === "personalizado" ? budgetCustom : undefined,
      whatsapp,
      website,
    });

    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Revise os dados");
      return;
    }

    startTransition(async () => {
      try {
        const cookies = readMetaCookies();

        const response = await fetch("/api/leads", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            ...parsed.data,
            meta: {
              ...cookies,
              eventSourceUrl: window.location.href,
              clientUserAgent: navigator.userAgent,
            },
          }),
        });

        const data = (await response.json()) as {
          ok?: boolean;
          id?: string;
          createdAt?: string;
          notified?: boolean;
          error?: string;
        };

        if (!response.ok || !data.ok) {
          setError(data.error ?? "Não foi possível enviar. Tente pelo WhatsApp.");
          return;
        }

        await saveLeadToIndexedDb({
          ...parsed.data,
          id: data.id,
          createdAt: data.createdAt,
        });

        trackMetaLead(data.id);
        setStep("done");
      } catch {
        setError("Falha de conexão. Tente novamente ou chame no WhatsApp.");
      }
    });
  }

  function handleContinue(event?: FormEvent) {
    event?.preventDefault();
    setError("");

    if (step === "welcome") {
      setStep("name");
      return;
    }

    if (!canContinue) {
      setError("Preencha para continuar");
      return;
    }

    if (step === "name") {
      setStep("urgency");
      return;
    }

    if (step === "urgency" || step === "budget") {
      goNextFromChoice();
      return;
    }

    if (step === "whatsapp") {
      submitLead();
    }
  }

  function handleKeyDown(event: KeyboardEvent) {
    if (event.key === "Enter" && canContinue) {
      event.preventDefault();
      handleContinue();
    }
  }

  function selectUrgency(value: UrgencyValue) {
    setUrgency(value);
    setError("");
    window.setTimeout(() => setStep("budget"), 180);
  }

  function selectBudget(value: BudgetValue) {
    setBudget(value);
    setError("");

    if (value === "personalizado") {
      return;
    }

    setBudgetCustom("");
    window.setTimeout(() => setStep("whatsapp"), 180);
  }

  return (
    <div className="tf" data-step={step}>
      <div className="tf-stage" aria-hidden="true">
        <div className="tf-stage-zoom">
          <Image
            className="tf-team"
            src="/assets/team.webp"
            alt=""
            fill
            priority
            sizes="100vw"
            quality={75}
          />
        </div>
        <div className="tf-overlay" />
        <div className="tf-ring" />
        <div className="tf-orb" />
      </div>

      <div className="tf-progress" aria-hidden="true">
        <span style={{ width: `${progress}%` }} />
      </div>

      <header className="tf-top">
        <Image src="/assets/logo.webp" alt="Orbyts" width={140} height={28} priority />
      </header>

      <main className={`tf-main${step === "welcome" ? " tf-main-welcome" : ""}`}>
        {step === "welcome" ? (
          <section className="tf-welcome" aria-labelledby="welcome-title">
            <p className="tf-badge">
              <i /> Disponível · Black Friday até 27/11
            </p>

            <h1 id="welcome-title">
              Software que
              <br />
              entrega <span>no prazo.</span>
              <br />
              Do seu jeito.
            </h1>

            <p className="tf-lead">
              Sistema ou app sob medida para organizar sua operação. Quatro
              perguntas rápidas — menos de 1 minuto.
            </p>

            <div className="tf-offer" aria-label="Oferta Black Friday">
              <div className="tf-offer-meta">
                <span>Projeto inicial</span>
                <span className="tf-offer-tag">Black Friday</span>
              </div>
              <div className="tf-offer-price">
                <del>R$ 6.490</del>
                <strong>
                  <small>R$</small> 3.490
                </strong>
              </div>
              <p>
                ou <b>R$ 3.141 no Pix</b>
                <span>10% off</span>
              </p>
            </div>

            <div className="tf-welcome-actions">
              <button className="tf-primary" type="button" onClick={() => handleContinue()}>
                Começar agora
              </button>
              <p className="tf-trust">Sem compromisso · retorno em até 24h</p>
            </div>
          </section>
        ) : null}

        {isQuestionStep || step === "done" ? (
          <div className="tf-panel">
            {step === "name" ? (
              <form className="tf-step" onSubmit={handleContinue} onKeyDown={handleKeyDown}>
                <h2>
                  Qual é o seu nome completo? <span>*</span>
                </h2>
                <p className="tf-hint">Nome e sobrenome, por favor.</p>
                <input
                  ref={inputRef}
                  className="tf-input"
                  required
                  minLength={5}
                  maxLength={100}
                  autoComplete="name"
                  placeholder="Ex.: Ana Souza"
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                />
                {error ? <p className="tf-error">{error}</p> : null}
                <button className="tf-ok" type="submit" disabled={!canContinue}>
                  OK
                </button>
                <p className="tf-enter">pressione Enter ↵</p>
              </form>
            ) : null}

            {step === "urgency" ? (
              <div className="tf-step">
                <h2>
                  Qual sua urgência para iniciar esse projeto? <span>*</span>
                </h2>
                <p className="tf-hint">Para melhor lhe atendermos com rapidez.</p>
                <div className="tf-options" role="listbox" aria-label="Urgência">
                  {urgencyOptions.map((option, index) => (
                    <button
                      key={option.value}
                      type="button"
                      role="option"
                      aria-selected={urgency === option.value}
                      className={urgency === option.value ? "selected" : ""}
                      onClick={() => selectUrgency(option.value)}
                    >
                      <b>{String.fromCharCode(65 + index)}</b>
                      {option.label}
                    </button>
                  ))}
                </div>
                {error ? <p className="tf-error">{error}</p> : null}
                <button
                  className="tf-ok"
                  type="button"
                  disabled={!canContinue}
                  onClick={() => handleContinue()}
                >
                  OK
                </button>
              </div>
            ) : null}

            {step === "budget" ? (
              <div className="tf-step">
                <h2>
                  Qual a disponibilidade de investir nos primeiros passos?{" "}
                  <span>*</span>
                </h2>
                <p className="tf-hint">
                  Diga-nos quanto você gostaria de iniciar investindo no
                  desenvolvimento.
                </p>
                <div className="tf-options" role="listbox" aria-label="Investimento">
                  {budgetOptions.map((option, index) => (
                    <button
                      key={option.value}
                      type="button"
                      role="option"
                      aria-selected={budget === option.value}
                      className={budget === option.value ? "selected" : ""}
                      onClick={() => selectBudget(option.value)}
                    >
                      <b>{String.fromCharCode(65 + index)}</b>
                      {option.label}
                    </button>
                  ))}
                </div>

                {budget === "personalizado" ? (
                  <label className="tf-custom-budget">
                    Qual valor você tinha em mente?
                    <input
                      ref={customBudgetRef}
                      className="tf-input"
                      inputMode="numeric"
                      placeholder="R$ 0"
                      value={formatCurrencyInput(budgetCustom)}
                      onChange={(event) =>
                        setBudgetCustom(parseCurrencyDigits(event.target.value))
                      }
                      onKeyDown={handleKeyDown}
                    />
                  </label>
                ) : null}

                {error ? <p className="tf-error">{error}</p> : null}
                <button
                  className="tf-ok"
                  type="button"
                  disabled={!canContinue}
                  onClick={() => handleContinue()}
                >
                  OK
                </button>
              </div>
            ) : null}

            {step === "whatsapp" ? (
              <form className="tf-step" onSubmit={handleContinue} onKeyDown={handleKeyDown}>
                <h2>
                  Qual é o seu (DDD) + Telefone com WhatsApp? <span>*</span>
                </h2>
                <p className="tf-hint">
                  Informe o número que poderemos usar para contato.
                  <br />
                  <em>(Confira se está correto)</em>
                </p>
                <div className="tf-phone">
                  <span>🇧🇷 +55</span>
                  <input
                    ref={inputRef}
                    className="tf-input"
                    required
                    inputMode="tel"
                    autoComplete="tel-national"
                    placeholder="(11) 98765-4321"
                    value={formatWhatsAppDisplay(whatsapp)}
                    onChange={(event) =>
                      setWhatsapp(event.target.value.replace(/\D/g, "").slice(0, 11))
                    }
                  />
                </div>

                <div className="trap" aria-hidden="true">
                  <label>
                    Deixe este campo vazio
                    <input
                      tabIndex={-1}
                      autoComplete="off"
                      aria-hidden="true"
                      value={website}
                      onChange={(event) => setWebsite(event.target.value)}
                    />
                  </label>
                </div>

                {error ? <p className="tf-error">{error}</p> : null}
                <button className="tf-ok" type="submit" disabled={!canContinue || isPending}>
                  {isPending ? "Enviando..." : "OK"}
                </button>
                <p className="tf-enter">pressione Enter ↵</p>
              </form>
            ) : null}

            {step === "done" ? (
              <section className="tf-step tf-done" aria-live="polite">
                <h2>Recebemos seu interesse.</h2>
                <p className="tf-hint">
                  Seu contato foi salvo com sucesso.
                  <br />
                  Nossa equipe vai te chamar no WhatsApp em breve.
                </p>
                <a className="tf-primary" href={quickWhatsAppUrl} target="_blank" rel="noreferrer">
                  Prefere falar agora? WhatsApp
                </a>
              </section>
            ) : null}
          </div>
        ) : null}
      </main>

      {isQuestionStep ? (
        <nav className="tf-nav" aria-label="Navegação do formulário">
          <button type="button" aria-label="Passo anterior" onClick={goBack}>
            <ChevronLeft size={18} aria-hidden />
          </button>
          <button
            type="button"
            aria-label="Próxima etapa"
            disabled={!canContinue || isPending}
            onClick={() => handleContinue()}
          >
            <ChevronRight size={18} aria-hidden />
          </button>
        </nav>
      ) : null}
    </div>
  );
}
