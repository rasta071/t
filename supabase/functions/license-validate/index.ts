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
    if (req.method !== "POST") return json({ valid: false, message: "Método não permitido." }, 405);

    try {
      const rawBody = await req.text();
      if (rawBody.length > 4000) return json({ valid: false, message: "Solicitação muito grande." }, 413);
      const body = JSON.parse(rawBody);
      const licenseKey = body?.license_key;
      const deviceHash = body?.device_hash;
      const legacyDeviceHash = body?.legacy_device_hash;

      if (typeof licenseKey !== "string" || !LICENSE_KEY_PATTERN.test(licenseKey.trim().toUpperCase())) {
        return json({ valid: false, status: "invalid_key", message: "Formato de KEY inválido. Use J4NF-XXXX-XXXX-XXXX-XXXX." }, 400);
      }
      if (typeof deviceHash !== "string" || deviceHash.trim().length < 16 || deviceHash.length > 256) {
        return json({ valid: false, message: "Identificação do dispositivo inválida." }, 400);
      }
      if (legacyDeviceHash !== undefined && legacyDeviceHash !== null &&
          (typeof legacyDeviceHash !== "string" || legacyDeviceHash.trim().length < 16 || legacyDeviceHash.length > 256)) {
        return json({ valid: false, message: "Identificação anterior do dispositivo inválida." }, 400);
      }

      const now = Date.now();
      // License keys are canonicalized to uppercase; device fingerprints are
      // hashed exactly as emitted by the native Tauri backend to preserve bindings.
      const keyHash = await sha256(licenseKey.trim().toUpperCase());
      const fingerprintHash = await sha256(deviceHash);
      const legacyFingerprintHash = typeof legacyDeviceHash === "string"
        ? await sha256(legacyDeviceHash)
        : null;

      const { data: license, error: licenseError } = await ctx.supabaseAdmin
        .from("licenses")
        .select("id, plan, status, expires_at, max_devices, subscription_id")
        .eq("key_hash", keyHash)
        .maybeSingle();

      if (licenseError) {
        console.error("License lookup failed:", licenseError.message);
        return json({ valid: false, message: "Erro interno ao validar a licença." }, 500);
      }
      if (!license || license.status !== "active") return json({ valid: false });
      if (license.expires_at && new Date(license.expires_at).getTime() <= now) {
        return json({ valid: false, message: "Licença expirada." });
      }
      if (!license.subscription_id) return json({ valid: false });

      const { data: subscription, error: subscriptionError } = await ctx.supabaseAdmin
        .from("subscriptions")
        .select("status, current_period_end, cancel_at_period_end")
        .eq("id", license.subscription_id)
        .maybeSingle();

      if (subscriptionError) {
        console.error("Subscription lookup failed:", subscriptionError.message);
        return json({ valid: false, message: "Erro interno ao validar a assinatura." }, 500);
      }
      if (!subscription) return json({ valid: false });

      const periodEnd = subscription.current_period_end
        ? new Date(subscription.current_period_end).getTime() : null;
      const subscriptionActive = subscription.status === "active" ||
        (subscription.status === "canceled" && subscription.cancel_at_period_end === true &&
         periodEnd !== null && periodEnd > now);
      if (!subscriptionActive || (periodEnd !== null && periodEnd <= now)) {
        return json({ valid: false, message: "Assinatura inativa." });
      }

      const deviceLimit = license.max_devices ?? 1;
      const { data: claim, error: claimError } = await ctx.supabaseAdmin.rpc(
        "claim_license_device_compatible",
        {
          p_license_id: license.id,
          p_fingerprint_hash: fingerprintHash,
          p_legacy_fingerprint_hash: legacyFingerprintHash,
          p_device_name: null,
          p_max_devices: deviceLimit,
        },
      );

      if (claimError) {
        console.error("Device claim failed:", claimError.message);
        return json({ valid: false, message: "Não foi possível validar este computador." }, 500);
      }
      if (claim?.allowed !== true) {
        return json({
          valid: false,
          message: claim?.reason === "permanent_device_binding" || claim?.reason === "binding_revoked"
            ? "Esta KEY já foi vinculada a outro computador ou instalação. Para reativar, será necessário confirmar uma reativação paga."
            : "Não foi possível vincular este computador.",
          max_devices: claim?.device_limit ?? deviceLimit,
          active_devices: claim?.active_devices ?? 0,
        }, 409);
      }

      return json({
        valid: true,
        already_activated: claim.already_activated === true,
        plan: license.plan,
        expires_at: license.expires_at,
        max_devices: claim.device_limit ?? deviceLimit,
        active_devices: claim.active_devices ?? 1,
      });
    } catch (error) {
      console.error("License validation failed:", error instanceof Error ? error.message : "unknown");
      return json({ valid: false, message: "Erro interno ao validar a licença." }, 500);
    }
  }),
);
