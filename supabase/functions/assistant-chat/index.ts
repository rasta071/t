import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { withSupabase } from "npm:@supabase/server@1";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function reply(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

async function sha256(value: string): Promise<string> {
  const bytes = new TextEncoder().encode(value.trim());
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest))
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}

function sanitizeSystemInfo(value: unknown): string {
  if (!value || typeof value !== "object") return "Não foram enviados dados de diagnóstico.";
  const source = value as Record<string, unknown>;
  const safe = {
    processor: typeof source.processor === "string" ? source.processor.slice(0, 120) : undefined,
    cpu_usage_percent: Number.isFinite(Number(source.cpu_usage_percent)) ? Number(source.cpu_usage_percent) : undefined,
    ram_usage_percent: Number.isFinite(Number(source.ram_usage_percent)) ? Number(source.ram_usage_percent) : undefined,
    ram_total_gb: Number.isFinite(Number(source.ram_total_gb)) ? Number(source.ram_total_gb) : undefined,
    ram_available_gb: Number.isFinite(Number(source.ram_available_gb)) ? Number(source.ram_available_gb) : undefined,
    os_name: typeof source.os_name === "string" ? source.os_name.slice(0, 40) : undefined,
    os_version: typeof source.os_version === "string" ? source.os_version.slice(0, 40) : undefined,
    gpu_name: typeof source.gpu_name === "string" ? source.gpu_name.slice(0, 120) : undefined,
    disks: Array.isArray(source.disks) ? source.disks.slice(0, 4) : undefined,
  };
  return JSON.stringify(safe);
}

Deno.serve(
  withSupabase({ auth: ["publishable", "secret"] }, async (req, ctx) => {
    if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
    if (req.method !== "POST") return reply({ error: "Método não permitido." }, 405);

    const apiKey = Deno.env.get("GEMINI_API_KEY");
    if (!apiKey) {
      return reply({
        error: "Integração ainda não configurada: falta cadastrar GEMINI_API_KEY nos secrets do Supabase.",
      }, 503);
    }

    try {
      const rawBody = await req.text();
      if (rawBody.length > 24000) return reply({ error: "Solicitação muito grande." }, 413);
      const body = JSON.parse(rawBody);
      const licenseKey = body?.license_key;
      const deviceHash = body?.device_hash;
      const message = typeof body?.message === "string" ? body.message.trim() : "";

      if (typeof licenseKey !== "string" || licenseKey.trim().length < 20 || licenseKey.length > 200) {
        return reply({ error: "Licença inválida." }, 400);
      }
      if (typeof deviceHash !== "string" || deviceHash.trim().length < 16 || deviceHash.length > 256) {
        return reply({ error: "Dispositivo inválido." }, 400);
      }
      if (!message || message.length > 2000) return reply({ error: "A mensagem deve ter entre 1 e 2.000 caracteres." }, 400);

      const now = Date.now();
      const keyHash = await sha256(licenseKey.toUpperCase());
      const fingerprintHash = await sha256(deviceHash);

      const { data: license, error: licenseError } = await ctx.supabaseAdmin
        .from("licenses")
        .select("id, plan, status, expires_at, subscription_id")
        .eq("key_hash", keyHash)
        .maybeSingle();
      if (licenseError) throw licenseError;
      if (!license || license.status !== "active" ||
          (license.expires_at && new Date(license.expires_at).getTime() <= now) ||
          !license.subscription_id) {
        return reply({ error: "Licença inválida, expirada ou inativa." }, 403);
      }

      const { data: subscription, error: subscriptionError } = await ctx.supabaseAdmin
        .from("subscriptions")
        .select("status, current_period_end, cancel_at_period_end")
        .eq("id", license.subscription_id)
        .maybeSingle();
      if (subscriptionError) throw subscriptionError;
      const periodEnd = subscription?.current_period_end
        ? new Date(subscription.current_period_end).getTime() : null;
      const active = subscription?.status === "active" ||
        (subscription?.status === "canceled" && subscription.cancel_at_period_end === true &&
         periodEnd !== null && periodEnd > now);
      if (!active || (periodEnd !== null && periodEnd <= now)) {
        return reply({ error: "Assinatura inativa." }, 403);
      }

      const { data: device, error: deviceError } = await ctx.supabaseAdmin
        .from("devices")
        .select("id")
        .eq("license_id", license.id)
        .eq("fingerprint_hash", fingerprintHash)
        .is("revoked_at", null)
        .maybeSingle();
      if (deviceError) throw deviceError;
      if (!device) return reply({ error: "Este computador não está vinculado à licença." }, 403);

      const { data: quotaAllowed, error: quotaError } = await ctx.supabaseAdmin.rpc(
        "consume_assistant_usage",
        { p_license_id: license.id, p_hourly_limit: 30 },
      );
      if (quotaError) throw quotaError;
      if (quotaAllowed !== true) {
        return reply({ error: "Limite do assistente atingido: 30 perguntas por hora. Tente novamente mais tarde." }, 429);
      }

      const history = Array.isArray(body.history) ? body.history.slice(-8) : [];
      const transcript = history.map((item: Record<string, unknown>) => {
        const role = item?.role === "assistant" ? "Assistente" : "Usuário";
        const text = typeof item?.text === "string" ? item.text.slice(0, 2000) : "";
        return text ? role + ": " + text : "";
      }).filter(Boolean).join("\n");
      const systemInfo = sanitizeSystemInfo(body.system_info);
      const prompt = [
        "Você é o assistente técnico do J4N Fix, um aplicativo de diagnóstico e otimização do Windows.",
        "Responda em português do Brasil, de forma objetiva e didática.",
        "Use os dados reais do computador quando existirem. Nunca invente temperatura, FPS, benchmark ou sensor.",
        "Não diga que executou alterações. Você não tem controle do computador.",
        "Não recomende desativar Defender, Firewall, antivírus, atualizações ou serviços essenciais.",
        "Prefira mudanças reversíveis e explique riscos, limitações e como desfazer.",
        "Diagnóstico técnico fornecido pelo aplicativo: " + systemInfo,
        transcript,
        "Usuário: " + message,
      ].filter(Boolean).join("\n\n");

      const model = Deno.env.get("GEMINI_MODEL") || "gemini-4-hydrogen";
      const geminiResponse = await fetch("https://generativelanguage.googleapis.com/v1beta/interactions", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
        body: JSON.stringify({ model, input: prompt, store: false }),
      });
      const result = await geminiResponse.json().catch(() => ({}));
      if (!geminiResponse.ok) {
        console.error("Gemini API error:", geminiResponse.status, result?.error?.message || "unknown");
        return reply({ error: "O serviço Gemini não conseguiu responder. Confira a chave e o modelo configurado." }, 502);
      }
      const answer = typeof result.output_text === "string"
        ? result.output_text.trim()
        : Array.isArray(result.steps)
          ? result.steps
              .filter((step: Record<string, unknown>) => step?.type === "model_output")
              .flatMap((step: Record<string, unknown>) =>
                Array.isArray(step.content) ? step.content : []
              )
              .filter((part: Record<string, unknown>) => part?.type === "text" && typeof part.text === "string")
              .map((part: Record<string, unknown>) => String(part.text).trim())
              .filter(Boolean)
              .join("\n\n")
          : "";
      if (!answer) return reply({ error: "O Gemini retornou uma resposta vazia." }, 502);
      return reply({ answer, model });
    } catch (error) {
      console.error("assistant-chat error:", error);
      return reply({ error: "Falha interna ao processar a solicitação." }, 500);
    }
  }),
);
