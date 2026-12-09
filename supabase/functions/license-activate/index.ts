import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { withSupabase } from "npm:@supabase/server@1";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

const LICENSE_KEY_PATTERN = /^J4NF-[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{4}(?:-[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{4}){3}$/;

async function sha256(value: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value.trim()));
  return Array.from(new Uint8Array(digest))
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}

Deno.serve(
  withSupabase({ auth: ["publishable", "secret"] }, async (req, ctx) => {
    if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
    if (req.method !== "POST") return json({ activated: false, message: "Método não permitido." }, 405);

    try {
      const body = await req.json();
      const licenseKey = body?.license_key;
      const deviceId = body?.device_id;
      const deviceName = typeof body?.device_name === "string"
        ? body.device_name.trim().slice(0, 100) : null;

      if (typeof licenseKey !== "string" || !LICENSE_KEY_PATTERN.test(licenseKey.trim().toUpperCase())) {
        return json({ activated: false, message: "Formato de KEY inválido. Use J4NF-XXXX-XXXX-XXXX-XXXX." }, 400);
      }
      if (typeof deviceId !== "string" || deviceId.trim().length < 16 || deviceId.length > 256) {
        return json({ activated: false, message: "Identificação do dispositivo inválida." }, 400);
      }

      const now = Date.now();
      const keyHash = await sha256(licenseKey.trim().toUpperCase());
      const fingerprintHash = await sha256(deviceId);
      const { data: license, error: licenseError } = await ctx.supabaseAdmin
        .from("licenses")
        .select("id, plan, status, expires_at, max_devices, subscription_id")
        .eq("key_hash", keyHash)
        .maybeSingle();

      if (licenseError) {
        console.error("License lookup failed:", licenseError.message);
        return json({ activated: false, message: "Erro interno ao consultar a licença." }, 500);
      }
      if (!license || license.status !== "active") {
        return json({ activated: false, message: "Licença inválida ou inativa." }, 403);
      }
      if (license.expires_at && new Date(license.expires_at).getTime() <= now) {
        return json({ activated: false, message: "Licença expirada." }, 403);
      }
      if (!license.subscription_id) {
        return json({ activated: false, message: "Assinatura não encontrada." }, 403);
      }

      const { data: subscription, error: subscriptionError } = await ctx.supabaseAdmin
        .from("subscriptions")
        .select("status, current_period_end, cancel_at_period_end")
        .eq("id", license.subscription_id)
        .maybeSingle();

      if (subscriptionError) {
        console.error("Subscription lookup failed:", subscriptionError.message);
        return json({ activated: false, message: "Erro interno ao consultar a assinatura." }, 500);
      }
      if (!subscription) return json({ activated: false, message: "Assinatura não encontrada." }, 403);

      const periodEnd = subscription.current_period_end
        ? new Date(subscription.current_period_end).getTime() : null;
      const active = subscription.status === "active" ||
        (subscription.status === "canceled" && subscription.cancel_at_period_end === true &&
         periodEnd !== null && periodEnd > now);
      if (!active || (periodEnd !== null && periodEnd <= now)) {
        return json({ activated: false, message: "Assinatura inativa." }, 403);
      }

      const deviceLimit = license.max_devices ?? 1;
      const { data: claim, error: claimError } = await ctx.supabaseAdmin.rpc(
        "claim_license_device",
        {
          p_license_id: license.id,
          p_fingerprint_hash: fingerprintHash,
          p_device_name: deviceName,
          p_max_devices: deviceLimit,
        },
      );

      if (claimError) {
        console.error("Device claim failed:", claimError.message);
        return json({ activated: false, message: "Não foi possível vincular este computador." }, 500);
      }
      if (claim?.allowed !== true) {
        return json({
          activated: false,
          message: "Limite de computadores atingido.",
          max_devices: claim?.device_limit ?? deviceLimit,
          active_devices: claim?.active_devices ?? 0,
        }, 409);
      }

      return json({
        activated: true,
        already_activated: claim.already_activated === true,
        plan: license.plan,
        max_devices: claim.device_limit ?? deviceLimit,
        active_devices: claim.active_devices ?? 1,
      });
    } catch (error) {
      console.error("License activation failed:", error instanceof Error ? error.message : "unknown");
      return json({ activated: false, message: "Erro interno ao ativar a licença." }, 500);
    }
  }),
);
