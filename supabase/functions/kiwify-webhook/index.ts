import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

function equalConstantTime(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let result = 0;
  for (let i = 0; i < a.length; i++) result |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return result === 0;
}

async function hmacSha1Hex(secret: string, body: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-1" },
    false,
    ["sign"],
  );
  const signature = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(body));
  return Array.from(new Uint8Array(signature))
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}

async function sha256(value: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value.trim().toUpperCase()));
  return Array.from(new Uint8Array(digest))
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}

function toBase64(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}

function fromBase64(value: string): Uint8Array {
  return Uint8Array.from(atob(value), (character) => character.charCodeAt(0));
}

async function encryptionKey(secret: string, usage: KeyUsage[]): Promise<CryptoKey> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(secret));
  return await crypto.subtle.importKey("raw", digest, { name: "AES-GCM" }, false, usage);
}

async function encryptLicenseKey(value: string, secret: string) {
  const key = await encryptionKey(secret, ["encrypt"]);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const encrypted = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv },
    key,
    new TextEncoder().encode(value),
  );
  return { ciphertext: toBase64(new Uint8Array(encrypted)), iv: toBase64(iv) };
}

async function decryptLicenseKey(ciphertext: string, ivBase64: string, secret: string): Promise<string> {
  const key = await encryptionKey(secret, ["decrypt"]);
  const decrypted = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv: fromBase64(ivBase64) },
    key,
    fromBase64(ciphertext),
  );
  return new TextDecoder().decode(decrypted);
}

function generateLicenseKey(): string {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const random = crypto.getRandomValues(new Uint8Array(16));
  const parts: string[] = [];
  for (let part = 0; part < 4; part++) {
    let value = "";
    for (let index = 0; index < 4; index++) {
      value += alphabet[random[part * 4 + index] % alphabet.length];
    }
    parts.push(value);
  }
  return "J4NF-" + parts.join("-");
}

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (character) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  })[character] || character);
}

async function sendLicenseEmail(email: string, name: string, licenseKey: string) {
  const apiKey = Deno.env.get("RESEND_API_KEY");
  const from = Deno.env.get("LICENSE_DELIVERY_FROM");
  if (!apiKey || !from) throw new Error("Email de entrega não configurado.");

  const safeName = escapeHtml(name || "cliente");
  const safeKey = escapeHtml(licenseKey);
  const html =
    "<div style=\"font-family:Arial,sans-serif;max-width:560px;margin:auto;color:#172033\">" +
    "<h2>Bem-vindo ao J4N Fix!</h2>" +
    "<p>Olá, " + safeName + ". Seu pagamento foi confirmado e sua licença está pronta.</p>" +
    "<div style=\"padding:18px;background:#101827;color:#fff;border-radius:10px;font-size:20px;font-weight:bold;letter-spacing:1px;text-align:center\">" +
    safeKey + "</div>" +
    "<p>Abra o J4N Fix, cole a chave na tela de ativação e clique em Validar e entrar.</p>" +
    "<p>Esta licença deve ser ativada no computador permitido pelo seu plano. Guarde este e-mail.</p>" +
    "<p>Equipe J4N Fix</p></div>";
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      "Authorization": "Bearer " + apiKey,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from,
      to: [email],
      subject: "Sua licença J4N Fix está pronta",
      html,
      text:
        "Olá, " + (name || "cliente") + ". Seu pagamento foi confirmado.\n\n" +
        "Sua KEY J4N Fix: " + licenseKey + "\n\n" +
        "Abra o aplicativo, cole a chave na tela de ativação e clique em Validar e entrar.\n\nEquipe J4N Fix.",
    }),
    signal: AbortSignal.timeout(12000),
  });

  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    console.error("Resend delivery failed:", response.status, body?.message || "provider error");
    throw new Error("O provedor de e-mail não confirmou a entrega.");
  }
}

const BUILTIN_PRODUCT_PLAN_MAP: Record<string, { plan: string }> = {
  "1abf41e0-f2aa-11f1-8c71-17fda781d607": { plan: "basic" },
  "93dbbe50-f2aa-11f1-8076-1d05e7239667": { plan: "plus" },
  "ce79d8d0-f2aa-11f1-97a8-4169419284bf": { plan: "ultimate" },
};

function readPlanConfig(productId: string) {
  const rawMap = Deno.env.get("KIWIFY_PRODUCT_PLAN_MAP") || "{}";
  let mapping: Record<string, unknown>;
  try {
    mapping = JSON.parse(rawMap);
  } catch {
    throw new Error("KIWIFY_PRODUCT_PLAN_MAP precisa ser um JSON válido.");
  }

  // Store-owned product IDs are pre-mapped; an explicit secret mapping takes precedence.
  const mapped = mapping[productId] ?? BUILTIN_PRODUCT_PLAN_MAP[productId];
  const fallback = Deno.env.get("KIWIFY_DEFAULT_PLAN");
  const plan = typeof mapped === "string"
    ? mapped
    : (mapped && typeof mapped === "object" ? (mapped as Record<string, unknown>).plan : fallback);
  const mappedDevices = mapped && typeof mapped === "object"
    ? Number((mapped as Record<string, unknown>).max_devices)
    : Number.NaN;
  const defaultDevices = Number(Deno.env.get("LICENSE_DEVICE_LIMIT_DEFAULT") || "1");
  const maxDevices = Number.isInteger(mappedDevices) && mappedDevices > 0 && mappedDevices <= 10
    ? mappedDevices
    : (Number.isInteger(defaultDevices) && defaultDevices > 0 && defaultDevices <= 10 ? defaultDevices : 1);

  if (plan !== "basic" && plan !== "plus" && plan !== "ultimate") {
    throw new Error("Produto Kiwify sem plano reconhecido. Confira o ID do produto e a configuração.");
  }
  return { plan, maxDevices };
}

function resolvePeriodEnd(payload: Record<string, any>): string {
  const nextPayment =
    payload?.Subscription?.next_payment ??
    payload?.Subscription?.charges?.future?.[0]?.charge_date ??
    payload?.current_period_end;
  if (typeof nextPayment === "string") {
    const date = new Date(nextPayment);
    if (!Number.isNaN(date.getTime()) && date.getTime() > Date.now()) return date.toISOString();
  }
  const days = Number(Deno.env.get("LICENSE_DEFAULT_TERM_DAYS") || "30");
  const safeDays = Number.isInteger(days) && days > 0 && days <= 3660 ? days : 30;
  return new Date(Date.now() + safeDays * 24 * 60 * 60 * 1000).toISOString();
}

async function updateWebhookEvent(supabase: any, eventId: string, status: string) {
  const { error } = await supabase
    .from("webhook_events")
    .update({ status, processed_at: new Date().toISOString() })
    .eq("event_id", eventId);
  if (error) console.error("Could not update webhook event status:", error.message);
}

async function markOutboxAttempt(supabase: any, outboxId: string, sent: boolean, message?: string) {
  const { data, error } = await supabase
    .from("license_delivery_outbox")
    .select("attempt_count")
    .eq("id", outboxId)
    .single();
  if (error) throw new Error("Não foi possível consultar a fila de entrega.");
  const { error: updateError } = await supabase
    .from("license_delivery_outbox")
    .update({
      status: sent ? "sent" : "pending",
      attempt_count: Number(data.attempt_count || 0) + 1,
      last_error: sent ? null : (message || "Falha de envio"),
      key_ciphertext: sent ? "" : undefined,
      key_iv: sent ? "" : undefined,
      sent_at: sent ? new Date().toISOString() : null,
    })
    .eq("id", outboxId);
  if (updateError) throw new Error("Não foi possível atualizar a fila de entrega.");
}

async function processOutbox(supabase: any, eventId: string, encryptionSecret: string) {
  const { data: outbox, error } = await supabase
    .from("license_delivery_outbox")
    .select("id, recipient_email, key_ciphertext, key_iv, status, customer_id")
    .eq("event_id", eventId)
    .maybeSingle();
  if (error) throw new Error("Não foi possível consultar a fila de entrega.");
  if (!outbox || outbox.status === "sent") return { delivered: false, alreadySent: Boolean(outbox) };

  const { data: customer } = await supabase
    .from("customers")
    .select("full_name")
    .eq("id", outbox.customer_id)
    .maybeSingle();

  try {
    const licenseKey = await decryptLicenseKey(
      outbox.key_ciphertext,
      outbox.key_iv,
      encryptionSecret,
    );
    await sendLicenseEmail(outbox.recipient_email, customer?.full_name || "", licenseKey);
    await markOutboxAttempt(supabase, outbox.id, true);
    return { delivered: true, alreadySent: false };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Falha de entrega";
    await markOutboxAttempt(supabase, outbox.id, false, message);
    throw error;
  }
}

async function findSubscriptionId(supabase: any, providerSubscriptionId: string | null, orderId: string | null) {
  if (providerSubscriptionId) {
    const { data } = await supabase
      .from("subscriptions")
      .select("id")
      .eq("provider", "kiwify")
      .eq("provider_subscription_id", providerSubscriptionId)
      .maybeSingle();
    if (data?.id) return data.id;
  }
  if (orderId) {
    const { data: payment } = await supabase
      .from("payments")
      .select("subscription_id")
      .eq("provider_payment_id", orderId)
      .maybeSingle();
    return payment?.subscription_id || null;
  }
  return null;
}

async function processLifecycleEvent(
  supabase: any,
  eventType: string,
  providerSubscriptionId: string | null,
  orderId: string | null,
) {
  const subscriptionDbId = await findSubscriptionId(supabase, providerSubscriptionId, orderId);
  if (!subscriptionDbId) return;

  if (eventType === "subscription_canceled") {
    const { error } = await supabase.from("subscriptions")
      .update({ status: "canceled", cancel_at_period_end: true, updated_at: new Date().toISOString() })
      .eq("id", subscriptionDbId);
    if (error) throw new Error("Não foi possível registrar o cancelamento da assinatura.");
    return;
  }

  if (eventType === "subscription_late") {
    const { error } = await supabase.from("subscriptions")
      .update({ status: "past_due", cancel_at_period_end: false, updated_at: new Date().toISOString() })
      .eq("id", subscriptionDbId);
    if (error) throw new Error("Não foi possível registrar o atraso da assinatura.");
    return;
  }

  const isTrialCanceled = eventType === "subscription_trial_canceled";
  const isRefund = [
    "order_refunded", "purchase_refund", "purchase_refunded",
    "compra_reembolsada", "chargeback",
  ].includes(eventType);
  if (!isTrialCanceled && !isRefund) return;

  const now = new Date().toISOString();
  const subscriptionUpdate = await supabase.from("subscriptions")
    .update({
      status: "canceled",
      cancel_at_period_end: false,
      current_period_end: now,
      updated_at: now,
    })
    .eq("id", subscriptionDbId);
  if (subscriptionUpdate.error) throw new Error("Não foi possível bloquear a assinatura cancelada.");

  const { data: licenses, error: licenseLookupError } = await supabase
    .from("licenses").select("id").eq("subscription_id", subscriptionDbId);
  if (licenseLookupError) throw new Error("Não foi possível localizar as licenças da assinatura.");

  const licenseUpdate = await supabase.from("licenses")
    .update({ status: "revoked", expires_at: now })
    .eq("subscription_id", subscriptionDbId);
  if (licenseUpdate.error) throw new Error("Não foi possível desativar a licença.");

  if (Array.isArray(licenses) && licenses.length > 0) {
    const deviceUpdate = await supabase.from("devices")
      .update({ revoked_at: now })
      .in("license_id", licenses.map((license: Record<string, unknown>) => license.id));
    if (deviceUpdate.error) throw new Error("Não foi possível revogar os dispositivos da licença.");
  }

  if (isRefund && orderId) {
    const paymentStatus = eventType === "chargeback" ? "chargeback" : "refunded";
    const paymentUpdate = await supabase.from("payments")
      .update({ status: paymentStatus })
      .eq("provider_payment_id", orderId);
    if (paymentUpdate.error) throw new Error("Não foi possível atualizar o registro do pagamento.");
  }
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Método não permitido." }, 405);

  try {
    const webhookToken = Deno.env.get("KIWIFY_WEBHOOK_TOKEN");
    const requestUrl = new URL(req.url);
    const signature = requestUrl.searchParams.get("signature");
    const suppliedToken =
      req.headers.get("x-kiwify-token") ||
      req.headers.get("x-webhook-token") ||
      requestUrl.searchParams.get("token");
    if (!webhookToken) return json({ error: "Autenticação do webhook não configurada." }, 503);

    const rawBody = await req.text();
    if (rawBody.length > 1024 * 1024) return json({ error: "Evento muito grande." }, 413);

    // Support Kiwify's configured shared token delivery and HMAC-SHA1
    // signatures. Both mechanisms must match the server-side secret.
    const validHmac = signature
      ? equalConstantTime(signature.toLowerCase(), await hmacSha1Hex(webhookToken, rawBody))
      : false;
    const validSharedToken = suppliedToken
      ? equalConstantTime(suppliedToken, webhookToken)
      : false;
    if (!validHmac && !validSharedToken) {
      return json({ error: "Assinatura ou token do webhook inválido." }, 401);
    }

    let payload: Record<string, any>;
    try { payload = JSON.parse(rawBody); }
    catch { return json({ error: "JSON inválido." }, 400); }

    const eventType = String(payload.webhook_event_type ?? payload.event ?? payload.type ?? "unknown");
    const orderId = payload.order_id ? String(payload.order_id) : null;
    const providerSubscriptionId = payload.subscription_id
      ? String(payload.subscription_id)
      : (payload.Subscription?.id ? String(payload.Subscription.id) : null);
    const eventId = (orderId || await hmacSha1Hex(webhookToken, rawBody)) + ":" + eventType;

    const secretKeys = JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") || "{}");
    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const serviceKey = secretKeys.default;
    if (!supabaseUrl || !serviceKey) throw new Error("Configuração administrativa do Supabase ausente.");

    const supabase = createClient(supabaseUrl, serviceKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });

    // Store only non-sensitive event metadata. Avoid persisting buyer CPF, phone,
    // street address, card fragments or the full raw payload.
    const safePayload = {
      order_id: orderId,
      event_type: eventType,
      order_status: payload.order_status ?? null,
      product_id: payload.Product?.product_id ?? null,
      product_name: payload.Product?.product_name ?? null,
      subscription_id: providerSubscriptionId,
    };
    const { error: eventError } = await supabase.from("webhook_events").upsert({
      provider: "kiwify",
      event_id: eventId,
      event_type: eventType,
      order_id: orderId,
      subscription_id: providerSubscriptionId,
      payload: safePayload,
      status: "received",
    }, { onConflict: "event_id", ignoreDuplicates: true });
    if (eventError) throw new Error("Não foi possível registrar o evento.");

    if (["order_refunded", "purchase_refund", "purchase_refunded", "compra_reembolsada", "chargeback",
         "subscription_canceled", "subscription_late", "subscription_trial_canceled"].includes(eventType)) {
      await processLifecycleEvent(supabase, eventType, providerSubscriptionId, orderId);
      await updateWebhookEvent(supabase, eventId, "processed");
      return json({ received: true, processed: true });
    }

    const isPaidEvent = ["order_approved", "subscription_renewed", "compra_aprovada"].includes(eventType)
      && String(payload.order_status || "paid").toLowerCase() === "paid";
    if (!isPaidEvent) {
      await updateWebhookEvent(supabase, eventId, "ignored");
      return json({ received: true, processed: false });
    }

    const customerEmail = String(payload.Customer?.email || "").trim().toLowerCase();
    const customerName = String(payload.Customer?.full_name || payload.Customer?.first_name || "").trim();
    const productId = String(payload.Product?.product_id || "").trim();
    if (!orderId || !customerEmail || !productId || customerEmail.length > 320) {
      await updateWebhookEvent(supabase, eventId, "invalid_payload");
      return json({ error: "O evento aprovado não contém order_id, Product.product_id e Customer.email." }, 422);
    }

    // A one-time Kiwify product can reset the device binding only after this
    // authenticated, paid webhook is received. The SQL RPC is idempotent.
    const reactivationProductId = (Deno.env.get("KIWIFY_REACTIVATION_PRODUCT_ID") || "93848fc0-f42d-11f1-bf1d-4fa18adb2c8b").trim();
    if (reactivationProductId && productId === reactivationProductId) {
      const amount = Number(payload.Commissions?.charge_amount);
      const amountCents = Number.isInteger(amount) && amount >= 0 && amount <= 2147483647
        ? amount : null;
      const reactivation = await supabase.rpc("reactivate_license_device_binding", {
        p_email: customerEmail,
        p_order_id: orderId,
        p_event_id: eventId,
        p_amount_cents: amountCents,
      });
      if (reactivation.error) {
        console.error("Paid reactivation failed:", reactivation.error.message);
        throw new Error("Não foi possível confirmar a reativação da licença.");
      }
      if (reactivation.data?.reactivated !== true) {
        const reason = String(reactivation.data?.reason || "unknown");
        await updateWebhookEvent(supabase, eventId, "reactivation_rejected");
        const messages: Record<string, string> = {
          customer_not_found: "Não encontramos uma conta J4N Fix para este e-mail.",
          no_active_license: "Não existe uma assinatura ativa para reativar.",
          multiple_active_licenses: "Encontramos mais de uma licença ativa. Entre em contato com o suporte.",
          payment_already_used: "Este pagamento já foi utilizado em uma reativação.",
        };
        return json({ received: true, processed: false, error: messages[reason] || "Reativação não autorizada." }, 409);
      }
      await updateWebhookEvent(supabase, eventId, "processed");
      return json({ received: true, processed: true, reactivated: true });
    }

    const apiKey = Deno.env.get("RESEND_API_KEY");
    const sender = Deno.env.get("LICENSE_DELIVERY_FROM");
    const encryptionSecret = Deno.env.get("LICENSE_ENCRYPTION_KEY");
    if (!apiKey || !sender || !encryptionSecret) {
      await updateWebhookEvent(supabase, eventId, "delivery_not_configured");
      return json({
        error: "Entrega de licença ainda não configurada. Cadastre RESEND_API_KEY, LICENSE_DELIVERY_FROM e LICENSE_ENCRYPTION_KEY nos secrets do Supabase.",
      }, 503);
    }

    const { plan, maxDevices } = readPlanConfig(productId);
    const periodEnd = resolvePeriodEnd(payload);
    const planEnd = new Date(periodEnd);
    if (Number.isNaN(planEnd.getTime()) || planEnd.getTime() <= Date.now()) {
      return json({ error: "A validade calculada para a assinatura é inválida." }, 422);
    }

    const licenseKey = generateLicenseKey();
    const [keyHash, encryptedKey] = await Promise.all([
      sha256(licenseKey),
      encryptLicenseKey(licenseKey, encryptionSecret),
    ]);
    const amount = Number(payload.Commissions?.charge_amount);
    const amountCents = Number.isInteger(amount) && amount >= 0 && amount <= 2147483647 ? amount : null;
    const result = await supabase.rpc("provision_kiwify_sale", {
      p_event_id: eventId,
      p_order_id: orderId,
      p_provider_subscription_id: providerSubscriptionId || orderId,
      p_email: customerEmail,
      p_full_name: customerName || null,
      p_plan: plan,
      p_period_end: periodEnd,
      p_key_hash: keyHash,
      p_key_ciphertext: encryptedKey.ciphertext,
      p_key_iv: encryptedKey.iv,
      p_amount_cents: amountCents,
      p_max_devices: maxDevices,
    });
    if (result.error) {
      console.error("Kiwify provisioning failed:", result.error.message);
      throw new Error("Não foi possível provisionar a licença.");
    }

    const delivery = await processOutbox(supabase, eventId, encryptionSecret);
    await updateWebhookEvent(supabase, eventId, "processed");
    return json({
      received: true,
      processed: true,
      license_created: Boolean(result.data?.created),
      email_delivered: delivery.delivered,
      email_already_sent: delivery.alreadySent,
    });
  } catch (error) {
    console.error("Kiwify webhook failed:", error instanceof Error ? error.message : "unknown");
    return json({ error: error instanceof Error ? error.message : "Erro interno ao processar webhook." }, 500);
  }
});
