// Servidor de IA: roda dentro do Vite (dev e preview) para que as credenciais
// (Anthropic ou Google Gemini) nunca cheguem ao navegador.
import Anthropic from "@anthropic-ai/sdk";
import type { IncomingMessage, ServerResponse } from "node:http";

export interface AiHistoryItem {
  from: "me" | "them";
  text: string;
}

export type AiProvider = "claude" | "gemini";

export interface AiRequest {
  /** Qual IA responde (padrão: Claude). */
  provider?: AiProvider;
  /** Modelo do Gemini (vazio = padrão). */
  model?: string;
  persona: string;
  /** Contexto longo que a IA pode consultar (FAQ, produtos, regras...). */
  context?: string;
  contactName: string;
  meName: string;
  maxBubbles: number;
  history: AiHistoryItem[];
}

const MODEL = "claude-opus-5-5";
/** Modelo estável rápido e barato do Gemini (ai.google.dev, dez/2026). */
export const GEMINI_DEFAULT_MODEL = "gemini-3.5-flash-lite";

let client: Anthropic | null = null;
function getClient() {
  // Sem argumentos: usa ANTHROPIC_API_KEY, ANTHROPIC_AUTH_TOKEN ou o login do `ant auth login`.
  client ??= new Anthropic();
  return client;
}

function buildSystem(req: AiRequest) {
  return [
    `Você está participando de uma simulação de conversa no WhatsApp usada em uma apresentação ao vivo.`,
    `Você é "${req.contactName}" e está conversando com "${req.meName}".`,
    ``,
    `Quem você é e como se comporta:`,
    req.persona.trim() || "Uma pessoa simpática que responde de forma natural.",
    ``,
    `Como escrever:`,
    `- Escreva como uma pessoa real escreve no WhatsApp: frases curtas, tom natural, em português do Brasil, a menos que a persona diga outra coisa.`,
    `- Divida a resposta em 1 a ${Math.max(1, req.maxBubbles)} mensagens curtas, como alguém que manda várias mensagens seguidas. Use só uma quando bastar.`,
    `- Emojis com moderação, só quando combinarem com a persona.`,
    `- Formate só com a sintaxe do WhatsApp, nunca com Markdown:`,
    `  *negrito* (UM asterisco de cada lado, nunca **dois**), _itálico_, ~tachado~, \`código\`.`,
    `  Lista com marcadores: cada item numa linha começando com "- ". Lista numerada: "1. ", "2. "...`,
    `  Citação: linha começando com "> ".`,
    `  Parágrafos: separe com uma linha em branco dentro da mesma mensagem quando o texto for mais longo.`,
    `  Nada de títulos com #, links no formato [texto](url), tabelas ou linhas horizontais.`,
    `- Mensagens entre colchetes, como [foto] ou [áudio de 0:12], indicam anexos que a outra pessoa enviou: reaja a elas de forma natural.`,
    `- Nunca diga que é uma IA nem saia do personagem.`,
    ...(req.context?.trim()
      ? [
          ``,
          `Contexto que você conhece e deve usar para responder (informações, produtos, regras, histórico).`,
          `Use só o que for relevante para a mensagem atual, com as suas palavras e no tom do WhatsApp; não copie trechos longos.`,
          `Se a resposta não estiver no contexto, responda como o personagem responderia, sem inventar dados específicos (preços, prazos, números).`,
          `<contexto>`,
          req.context.trim(),
          `</contexto>`,
        ]
      : []),
  ].join("\n");
}

function toMessages(history: AiHistoryItem[]): Anthropic.Beta.BetaMessageParam[] {
  const msgs: Anthropic.Beta.BetaMessageParam[] = history
    .filter((h) => h.text.trim())
    .map((h) => ({
      role: h.from === "me" ? "user" : "assistant",
      content: h.text,
    }));
  if (msgs.length === 0 || msgs[0].role !== "user") {
    msgs.unshift({ role: "user", content: "(início da conversa)" });
  }
  // A última mensagem precisa ser do usuário para o modelo responder.
  if (msgs[msgs.length - 1].role !== "user") {
    msgs.push({ role: "user", content: "(a outra pessoa está aguardando sua resposta)" });
  }
  return msgs;
}

/** Lê a resposta em JSON {"messages": [...]}; se vier texto solto, usa as linhas. */
function parseBubbles(text: string, max: number): string[] {
  let out: string[] = [];
  try {
    const cleaned = text.trim().replace(/^```(?:json)?\s*|\s*```$/g, "");
    const parsed = JSON.parse(cleaned) as { messages?: unknown } | unknown[];
    const arr = Array.isArray(parsed) ? parsed : parsed && typeof parsed === "object" ? (parsed as { messages?: unknown }).messages : undefined;
    if (Array.isArray(arr)) out = arr.filter((m): m is string => typeof m === "string");
  } catch {
    out = text.split(/\n+/);
  }
  return out.map((m) => m.trim()).filter(Boolean).slice(0, Math.max(1, max));
}

export async function generateReply(req: AiRequest): Promise<string[]> {
  return req.provider === "gemini" ? generateGemini(req) : generateClaude(req);
}

class GeminiError extends Error {}

async function generateGemini(req: AiRequest): Promise<string[]> {
  const key = process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY;
  if (!key) {
    throw new GeminiError("Gemini sem chave: defina GEMINI_API_KEY (no .env.local e reinicie o npm run dev, ou nas variáveis de ambiente do Netlify e faça um novo deploy).");
  }
  const model = (req.model || "").trim() || GEMINI_DEFAULT_MODEL;
  const contents = toMessages(req.history).map((m) => ({
    role: m.role === "user" ? "user" : "model",
    parts: [{ text: typeof m.content === "string" ? m.content : "" }],
  }));
  const system =
    buildSystem(req) +
    `\n\nResponda somente com JSON no formato {"messages": ["primeira mensagem", "segunda mensagem"]}, uma mensagem por balão.`;
  const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-goog-api-key": key },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: system }] },
      contents,
      generationConfig: { responseMimeType: "application/json", temperature: 0.9 },
    }),
  });
  const data = (await res.json().catch(() => ({}))) as {
    error?: { message?: string; status?: string };
    promptFeedback?: { blockReason?: string };
    candidates?: { content?: { parts?: { text?: string; thought?: boolean }[] }; finishReason?: string }[];
  };
  if (!res.ok) {
    const detail = data.error?.message || res.statusText;
    if (res.status === 400 && /api key/i.test(detail)) throw new GeminiError("Chave do Gemini inválida. Confira GEMINI_API_KEY (no .env.local ou nas variáveis de ambiente do Netlify).");
    if (res.status === 403) throw new GeminiError(`Gemini recusou a chave (403): ${detail}`);
    if (res.status === 404) throw new GeminiError(`Modelo do Gemini não encontrado: "${model}". Confira o nome nas Configurações.`);
    if (res.status === 429) throw new GeminiError("Limite de uso do Gemini atingido. Tente de novo em instantes.");
    throw new GeminiError(`Erro do Gemini (${res.status}): ${detail}`);
  }
  if (data.promptFeedback?.blockReason) throw new GeminiError(`O Gemini bloqueou a resposta (${data.promptFeedback.blockReason}).`);
  const text = (data.candidates?.[0]?.content?.parts ?? [])
    .filter((p) => !p.thought)
    .map((p) => p.text ?? "")
    .join("");
  const out = parseBubbles(text, req.maxBubbles);
  if (!out.length) throw new GeminiError(`O Gemini não devolveu texto (${data.candidates?.[0]?.finishReason ?? "sem candidatos"}).`);
  return out;
}

async function generateClaude(req: AiRequest): Promise<string[]> {
  const response = await getClient().beta.messages.create({
    model: MODEL,
    max_tokens: 16000,
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
    system: buildSystem(req),
    messages: toMessages(req.history),
    output_config: {
      effort: "low",
      format: {
        type: "json_schema",
        schema: {
          type: "object",
          properties: {
            messages: {
              type: "array",
              items: { type: "string" },
              description: "As mensagens a enviar, na ordem, uma por balão.",
            },
          },
          required: ["messages"],
          additionalProperties: false,
        },
      },
    },
  });

  if (response.stop_reason === "refusal") {
    throw new Error("O modelo recusou responder a esta mensagem.");
  }
  const text = response.content
    .filter((b): b is Anthropic.Beta.BetaTextBlock => b.type === "text")
    .map((b) => b.text)
    .join("");
  const parsed = JSON.parse(text) as { messages?: unknown };
  const out = Array.isArray(parsed.messages)
    ? parsed.messages.filter((m): m is string => typeof m === "string" && m.trim() !== "")
    : [];
  return out.slice(0, Math.max(1, req.maxBubbles));
}

function readBody(req: IncomingMessage): Promise<string> {
  return new Promise((resolve, reject) => {
    let data = "";
    req.on("data", (chunk) => (data += chunk));
    req.on("end", () => resolve(data));
    req.on("error", reject);
  });
}

function send(res: ServerResponse, status: number, body: unknown) {
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.end(JSON.stringify(body));
}

/** Mensagem em português para mostrar na configuração (Vite local e Netlify). */
export function aiErrorMessage(error: unknown): string {
  if (error instanceof GeminiError) return error.message;
  if (error instanceof Anthropic.AuthenticationError) {
    return "Credencial da Anthropic inválida ou ausente. Defina ANTHROPIC_API_KEY (no .env.local ou nas variáveis de ambiente do Netlify) ou rode `ant auth login` no computador.";
  }
  if (error instanceof Anthropic.RateLimitError) return "Limite de uso da API atingido. Tente de novo em instantes.";
  if (error instanceof Anthropic.APIError) return `Erro da API (${error.status}): ${error.message}`;
  if (error instanceof Error && /resolve authentication/i.test(error.message)) {
    return "IA sem credenciais: defina ANTHROPIC_API_KEY (no .env.local ou nas variáveis de ambiente do Netlify) ou rode `ant auth login` no computador, e reinicie/republique.";
  }
  if (error instanceof SyntaxError) return "Pedido inválido para a IA.";
  return error instanceof Error ? error.message : "Erro desconhecido";
}

export async function handleAiRequest(req: IncomingMessage, res: ServerResponse) {
  if (req.method !== "POST") return send(res, 405, { error: "Use POST" });
  try {
    const body = JSON.parse(await readBody(req)) as AiRequest;
    const messages = await generateReply(body);
    send(res, 200, { messages });
  } catch (error) {
    const message = aiErrorMessage(error);
    console.error("[ia]", message);
    send(res, 500, { error: message });
  }
}
