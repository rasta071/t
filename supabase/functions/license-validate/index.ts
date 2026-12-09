import { serve } from "https://deno.land/std@0.224.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  if (req.method !== "POST") {
    return Response.json({ valid: false, status: "method_not_allowed", message: "Método não permitido." }, { status: 405, headers: corsHeaders });
  }

  try {
    const { license_key, device_hash } = await req.json();

    if (typeof license_key !== "string" || typeof device_hash !== "string" || !license_key.trim() || !device_hash.trim()) {
      return Response.json({ valid: false, status: "invalid_request", message: "Informe a chave e a identificação deste computador." }, { status: 400, headers: corsHeaders });
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!supabaseUrl || !serviceRoleKey) {
      return Response.json({ valid: false, status: "server_error", message: "Servidor de licenças não configurado." }, { status: 500, headers: corsHeaders });
    }

    const supabase = createClient(supabaseUrl, serviceRoleKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    const { data, error } = await supabase.rpc("claim_license_device", {
      p_license_key: license_key.trim().toUpperCase(),
      p_device_hash: device_hash.trim(),
    });

    if (error) {
      console.error("Falha na validação de licença:", error.message);
      return Response.json({ valid: false, status: "server_error", message: "Não foi possível validar a licença no servidor." }, { status: 500, headers: corsHeaders });
    }

    return Response.json(data, { status: data?.valid ? 200 : 403, headers: corsHeaders });
  } catch (error) {
    console.error("Erro inesperado na validação:", error);
    return Response.json({ valid: false, status: "server_error", message: "Erro inesperado ao validar a licença." }, { status: 500, headers: corsHeaders });
  }
});
