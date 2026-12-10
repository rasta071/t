
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { withSupabase } from "npm:@supabase/server@1";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-license-create-secret",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function response(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

function generateLicenseKey(): string {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const random = new Uint8Array(16);
  crypto.getRandomValues(random);

  const parts: string[] = [];
  for (let i = 0; i < 16; i += 4) {
    let part = "";
    for (let j = 0; j < 4; j++) {
      part += alphabet[random[i + j] % alphabet.length];
    }
    parts.push(part);
  }

  return `J4NF-${parts.join("-")}`;
}

async function hashValue(value: string): Promise<string> {
  const data = new TextEncoder().encode(value);
  const digest = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(digest))
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}

Deno.serve(
  withSupabase(
    { auth: ["publishable", "secret"] },
    async (req, ctx) => {
      if (req.method === "OPTIONS") {
        return new Response("ok", { headers: corsHeaders });
      }

      if (req.method !== "POST") {
        return response({ error: "Método não permitido" }, 405);
      }

      const configuredSecret = Deno.env.get("LICENSE_CREATE_SECRET");
      const suppliedSecret = req.headers.get("x-license-create-secret");

      if (!configuredSecret || !suppliedSecret ||
          suppliedSecret !== configuredSecret) {
        return response({ error: "Acesso não autorizado" }, 401);
      }

      try {
        const body = await req.json();

        const email = String(body.email ?? "").trim().toLowerCase();
        const fullName = String(body.full_name ?? "").trim();
        const plan = String(body.plan ?? "").trim().toLowerCase();
        const providerSubscriptionId =
          String(body.provider_subscription_id ?? "").trim();
        const currentPeriodEnd = body.current_period_end;
        const maxDevices = 1; // Uma KEY J4N Fix sempre pode vincular somente um dispositivo.

        if (!email || !email.includes("@")) {
          return response({ error: "E-mail inválido" }, 400);
        }

        if (!["basic", "plus", "ultimate"].includes(plan)) {
          return response({ error: "Plano inválido" }, 400);
        }

        if (!providerSubscriptionId) {
          return response({
            error: "Identificador da assinatura é obrigatório",
          }, 400);
        }

        const expiry = new Date(currentPeriodEnd);
        if (!currentPeriodEnd || Number.isNaN(expiry.getTime()) ||
            expiry.getTime() <= Date.now()) {
          return response({ error: "Data de validade inválida" }, 400);
        }

        const db = ctx.supabaseAdmin;

        // Evita criar uma segunda licença para a mesma assinatura.
        const { data: existing } = await db
          .from("subscriptions")
          .select("id")
          .eq("provider", "kiwify")
          .eq("provider_subscription_id", providerSubscriptionId)
          .maybeSingle();

        if (existing) {
          return response({
            error: "Essa assinatura já possui cadastro. Não foi criada outra KEY.",
          }, 409);
        }

        // Localiza o cliente pelo e-mail ou cria um novo.
        let { data: customer, error: customerError } = await db
          .from("customers")
          .select("id")
          .eq("email", email)
          .maybeSingle();

        if (customerError) {
          console.error("Erro ao consultar cliente:", customerError);
          return response({ error: "Erro ao consultar cliente" }, 500);
        }

        if (!customer) {
          const { data: newCustomer, error } = await db
            .from("customers")
            .insert({
              email,
              full_name: fullName || null,
            })
            .select("id")
            .single();

          if (error) {
            console.error("Erro ao criar cliente:", error);
            return response({ error: "Erro ao criar cliente" }, 500);
          }

          customer = newCustomer;
        }

        // Cria a assinatura confirmada.
        const { data: subscription, error: subscriptionError } = await db
          .from("subscriptions")
          .insert({
            customer_id: customer.id,
            provider: "kiwify",
            provider_subscription_id: providerSubscriptionId,
            plan,
            status: "active",
            current_period_end: expiry.toISOString(),
            cancel_at_period_end: false,
          })
          .select("id")
          .single();

        if (subscriptionError) {
          console.error("Erro ao criar assinatura:", subscriptionError);
          return response({ error: "Erro ao criar assinatura" }, 500);
        }

        // Gera a KEY e guarda somente seu hash no banco.
        const licenseKey = generateLicenseKey();
        const keyHash = await hashValue(licenseKey);

        const { data: license, error: licenseError } = await db
          .from("licenses")
          .insert({
            customer_id: customer.id,
            subscription_id: subscription.id,
            key_hash: keyHash,
            plan,
            status: "active",
            expires_at: expiry.toISOString(),
            max_devices: maxDevices,
          })
          .select("id")
          .single();

        if (licenseError) {
          console.error("Erro ao criar licença:", licenseError);
          return response({
            error: "Assinatura criada, mas houve erro ao criar a licença. Verifique o banco antes de tentar novamente.",
          }, 500);
        }

        return response({
          success: true,
          message: "Licença criada com sucesso",
          license_key: licenseKey,
          plan,
          expires_at: expiry.toISOString(),
          max_devices: maxDevices,
          license_id: license.id,
        }, 201);
      } catch (error) {
        console.error("Erro inesperado:", error);
        return response({ error: "Erro interno ao processar solicitação" }, 500);
      }
    },
  ),
);
