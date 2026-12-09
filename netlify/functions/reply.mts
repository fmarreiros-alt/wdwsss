// Netlify Function: a mesma IA do servidor local (server/ai.ts) em POST /api/reply.
// As chaves (GEMINI_API_KEY, ANTHROPIC_API_KEY) vêm das variáveis de ambiente do
// Netlify e ficam só aqui no servidor, nunca vão para o navegador.
import { aiErrorMessage, generateReply, type AiRequest } from "../../server/ai.ts";

export default async (req: Request): Promise<Response> => {
  if (req.method !== "POST") return Response.json({ error: "Use POST" }, { status: 405 });
  try {
    const body = (await req.json()) as AiRequest;
    const messages = await generateReply(body);
    return Response.json({ messages });
  } catch (error) {
    const message = aiErrorMessage(error);
    console.error("[ia]", message);
    return Response.json({ error: message }, { status: 500 });
  }
};

// Mesmo caminho que o app usa localmente (dispensa redirect).
export const config = { path: "/api/reply" };
