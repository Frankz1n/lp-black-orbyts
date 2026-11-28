# Orbyts — Black Friday LP

Landing de captura de leads para campanha Meta Ads.

## Desenvolvimento

```bash
npm install
npm run dev
```

Abra [http://localhost:3000](http://localhost:3000).

## Produção

```bash
npm run build
npm start
```

## Fluxo de leads (estilo Typeform / YayForms)

1. Tela de boas-vindas com oferta Black Friday
2. Perguntas: nome → tipo de projeto → problema → valor BF → WhatsApp → quando começar
3. Validação com Zod + honeypot anti-bot
4. `POST /api/leads` salva em `data/leads.json` + IndexedDB no navegador
5. Notifica o WhatsApp da Orbyts (CallMeBot / webhook)
6. Dispara evento `Lead` no Meta Pixel (se configurado)

## Notificação de leads (Telegram — recomendado)

O CallMeBot WhatsApp costuma lotar/não responder. Use Telegram:

1. No Telegram, abra [@BotFather](https://t.me/BotFather) → `/newbot` → copie o **token**
2. Abra o bot que você criou e envie qualquer mensagem (ex.: `oi`)
3. No navegador, abra:
   `https://api.telegram.org/botSEU_TOKEN/getUpdates`
4. Copie o `chat.id` (número)
5. No `.env.local`:

```env
TELEGRAM_BOT_TOKEN=123456:ABC...
TELEGRAM_CHAT_ID=987654321
```

6. Reinicie o `npm run dev`

Ordem de envio: **Telegram → CallMeBot → webhook**

## Meta Pixel + API de Conversões

- Navegador: `PageView` + `Lead` (Pixel)
- Servidor: evento `Lead` via Conversions API (desduplicado com o mesmo `event_id`)
- Parâmetros enviados: telefone/nome com hash, user-agent sem hash, `lead_event_source`, URL, `fbp`/`fbc`

## Assets

- `public/assets/logo.webp` — wordmark
- `public/assets/logo-mark.webp` — símbolo
- `public/favicon.svg`
