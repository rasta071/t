import { serve } from "https://deno.land/std@0.224.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const { licenseKey, deviceHash, deviceLabel } = await req.json();
    const key = String(licenseKey ?? "").trim().toUpperCase();
    const devHash = String(deviceHash ?? "").trim();

    if (!key || !devHash) {
      return new Response(
        JSON.stringify({ valid: false, status: "invalid", message: "Chave ou identificador de dispositivo ausente." }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
    );

    const { data: license, error } = await supabase
      .from("licenses")
      .select("*, license_devices(id, device_hash)")
      .eq("license_key", key)
      .maybeSingle();

    if (error || !license) {
      return new Response(
        JSON.stringify({ valid: false, status: "invalid", message: "Licença inválida." }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const now = new Date();
    const expiresAt = license.expires_at ? new Date(license.expires_at) : null;
    const graceUntil = license.grace_until ? new Date(license.grace_until) : null;

    if (license.status === "canceled") {
      return new Response(
        JSON.stringify({ valid: false, status: "canceled", message: "Assinatura cancelada.", license }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    if (license.status === "refunded") {
      return new Response(
        JSON.stringify({ valid: false, status: "refunded", message: "Licença reembolsada ou revogada.", license }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    if (license.status === "suspended") {
      const inGrace = graceUntil && graceUntil > now;
      if (!inGrace) {
        return new Response(
          JSON.stringify({ valid: false, status: "suspended", message: "Licença suspensa por pendência de pagamento.", license }),
          { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
    }

    if (expiresAt && expiresAt <= now) {
      return new Response(
        JSON.stringify({ valid: false, status: "expired", message: "Licença expirada.", license }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const devices = license.license_devices ?? [];
    const alreadyRegistered = devices.some((d: { device_hash: string }) => d.device_hash === devHash);

    if (!alreadyRegistered) {
      if (devices.length >= license.device_limit) {
        return new Response(
          JSON.stringify({
            valid: false,
            status: "device_limit_reached",
            message: `Limite de dispositivos atingido (${devices.length}/${license.device_limit}).`,
            license,
          }),
          { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      await supabase.from("license_devices").insert({
        license_id: license.id,
        device_hash: devHash,
        device_label: deviceLabel ?? "Windows PC",
      });
    } else {
      await supabase
        .from("license_devices")
        .update({ last_seen_at: now.toISOString() })
        .eq("license_id", license.id)
        .eq("device_hash", devHash);
    }

    const updatedCount = alreadyRegistered ? devices.length : devices.length + 1;

    return new Response(
      JSON.stringify({
        valid: true,
        status: "active",
        message: "Licença ativa.",
        planName: license.plan_name,
        expiresAt: license.expires_at,
        devicesUsed: updatedCount,
        deviceLimit: license.device_limit,
      }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (err) {
    return new Response(
      JSON.stringify({ valid: false, status: "connection_error", message: `Falha na validação: ${String(err)}` }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
