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
  leadSchema,
  priceFitOptions,
  projectTypeOptions,
  startWhenOptions,
  type PriceFitValue,
  type ProjectTypeValue,
  type StartWhenValue,
} from "@/lib/lead-schema";
import { saveLeadToIndexedDb } from "@/lib/leads-idb";
import { readMetaCookies, trackMetaLead } from "@/lib/meta-pixel";
import { formatWhatsAppDisplay, quickWhatsAppUrl } from "@/lib/whatsapp";

type StepId =
  | "welcome"
  | "name"
  | "projectType"
  | "problem"
  | "priceFit"
  | "whatsapp"
  | "startWhen"
  | "done";

const QUESTION_STEPS: StepId[] = [
  "name",
  "projectType",
  "problem",
  "priceFit",
  "whatsapp",
  "startWhen",
];

export function LeadForm() {
  const [step, setStep] = useState<StepId>("welcome");
  const [name, setName] = useState("");
  const [projectType, setProjectType] = useState<ProjectTypeValue | "">("");
  const [problem, setProblem] = useState("");
  const [priceFit, setPriceFit] = useState<PriceFitValue | "">("");
  const [whatsapp, setWhatsapp] = useState("");
  const [startWhen, setStartWhen] = useState<StartWhenValue | "">("");
  const [website, setWebsite] = useState("");
  const [error, setError] = useState("");
  const [isPending, startTransition] = useTransition();
  const inputRef = useRef<HTMLInputElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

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
    if (step === "projectType") return Boolean(projectType);
    if (step === "problem") return problem.trim().length >= 20;
    if (step === "priceFit") return Boolean(priceFit);
    if (step === "whatsapp") {
      const digits = whatsapp.replace(/\D/g, "");
      return digits.length >= 10 && digits.length <= 11;
    }
    if (step === "startWhen") return Boolean(startWhen);
    return true;
  }, [step, name, projectType, problem, priceFit, whatsapp, startWhen]);

  useEffect(() => {
    if (step === "name" || step === "whatsapp") {
      inputRef.current?.focus();
    }
    if (step === "problem") {
      textareaRef.current?.focus();
    }
  }, [step]);

  function goBack() {
    setError("");
    if (step === "name") setStep("welcome");
    if (step === "projectType") setStep("name");
    if (step === "problem") setStep("projectType");
    if (step === "priceFit") setStep("problem");
    if (step === "whatsapp") setStep("priceFit");
    if (step === "startWhen") setStep("whatsapp");
  }

  function goNextFromChoice() {
    if (!canContinue) return;
    setError("");
    if (step === "projectType") setStep("problem");
    else if (step === "priceFit") setStep("whatsapp");
  }

  function submitLead(startWhenOverride?: StartWhenValue) {
    if (website.trim()) {
      setStep("done");
      return;
    }

    const parsed = leadSchema.safeParse({
      name,
      projectType,
      problem,
      priceFit,
      whatsapp,
      startWhen: startWhenOverride ?? startWhen,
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
      setStep("projectType");
      return;
    }

    if (step === "projectType" || step === "priceFit") {
      goNextFromChoice();
      return;
    }

    if (step === "problem") {
      setStep("priceFit");
      return;
    }

    if (step === "whatsapp") {
      setStep("startWhen");
      return;
    }

    if (step === "startWhen") {
      submitLead();
    }
  }

  function handleKeyDown(event: KeyboardEvent) {
    if (event.key === "Enter" && !event.shiftKey && canContinue) {
      if (step === "problem") return;
      event.preventDefault();
      handleContinue();
    }
  }

  function selectProjectType(value: ProjectTypeValue) {
    setProjectType(value);
    setError("");
    window.setTimeout(() => setStep("problem"), 180);
  }

  function selectPriceFit(value: PriceFitValue) {
    setPriceFit(value);
    setError("");
    window.setTimeout(() => setStep("whatsapp"), 180);
  }

  function selectStartWhen(value: StartWhenValue) {
    setStartWhen(value);
    setError("");
    window.setTimeout(() => submitLead(value), 180);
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
              Sistema ou app sob medida para organizar sua operação. Algumas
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

            {step === "projectType" ? (
              <div className="tf-step">
                <h2>
                  Que tipo de projeto você quer desenvolver? <span>*</span>
                </h2>
                <p className="tf-hint">Escolha a opção que mais combina com o que você precisa.</p>
                <div className="tf-options" role="listbox" aria-label="Tipo de projeto">
                  {projectTypeOptions.map((option, index) => (
                    <button
                      key={option.value}
                      type="button"
                      role="option"
                      aria-selected={projectType === option.value}
                      className={projectType === option.value ? "selected" : ""}
                      onClick={() => selectProjectType(option.value)}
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

            {step === "problem" ? (
              <form className="tf-step" onSubmit={handleContinue}>
                <h2>
                  Conte um pouco mais do problema que você quer solucionar{" "}
                  <span>*</span>
                </h2>
                <p className="tf-hint">
                  Quanto mais contexto, mais rápido nosso consultor consegue te ajudar.
                </p>
                <textarea
                  ref={textareaRef}
                  className="tf-textarea"
                  required
                  minLength={20}
                  maxLength={1200}
                  rows={5}
                  placeholder="Ex.: Preciso organizar pedidos, estoque e financeiro em um só lugar..."
                  value={problem}
                  onChange={(event) => setProblem(event.target.value)}
                />
                {error ? <p className="tf-error">{error}</p> : null}
                <button className="tf-ok" type="submit" disabled={!canContinue}>
                  OK
                </button>
              </form>
            ) : null}

            {step === "priceFit" ? (
              <div className="tf-step">
                <h2>
                  O valor promocional da Black Friday de R$&nbsp;3.490 faz sentido
                  pra você? <span>*</span>
                </h2>
                <p className="tf-hint">Resposta rápida — sem compromisso.</p>
                <div className="tf-options" role="listbox" aria-label="Valor promocional">
                  {priceFitOptions.map((option, index) => (
                    <button
                      key={option.value}
                      type="button"
                      role="option"
                      aria-selected={priceFit === option.value}
                      className={priceFit === option.value ? "selected" : ""}
                      onClick={() => selectPriceFit(option.value)}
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

            {step === "whatsapp" ? (
              <form className="tf-step" onSubmit={handleContinue} onKeyDown={handleKeyDown}>
                <h2>
                  Qual é o seu telefone com WhatsApp? <span>*</span>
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
                <button className="tf-ok" type="submit" disabled={!canContinue}>
                  OK
                </button>
                <p className="tf-enter">pressione Enter ↵</p>
              </form>
            ) : null}

            {step === "startWhen" ? (
              <div className="tf-step">
                <h2>
                  Quando você precisa começar esse projeto? <span>*</span>
                </h2>
                <p className="tf-hint">Isso nos ajuda a priorizar o atendimento.</p>
                <div className="tf-options" role="listbox" aria-label="Quando começar">
                  {startWhenOptions.map((option, index) => (
                    <button
                      key={option.value}
                      type="button"
                      role="option"
                      aria-selected={startWhen === option.value}
                      className={startWhen === option.value ? "selected" : ""}
                      onClick={() => selectStartWhen(option.value)}
                      disabled={isPending}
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
                  disabled={!canContinue || isPending}
                  onClick={() => handleContinue()}
                >
                  {isPending ? "Enviando..." : "OK"}
                </button>
              </div>
            ) : null}

            {step === "done" ? (
              <section className="tf-step tf-done" aria-live="polite">
                <h2>Recebemos seu interesse.</h2>
                <p className="tf-hint">
                  Um de nossos consultores irá entrar em contato com você em breve.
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
