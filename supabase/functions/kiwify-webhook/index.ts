import { serve } from "https://deno.land/std@0.224.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

serve(async (req) => {
  try {
    if (req.method !== "POST") {
      return new Response(JSON.stringify({ error: "Method not allowed" }), { status: 405 });
    }

    const expectedToken = Deno.env.get("KIWIFY_WEBHOOK_TOKEN");
    const providedToken = req.headers.get("x-kiwify-token") ?? new URL(req.url).searchParams.get("token");
    if (!expectedToken || providedToken !== expectedToken) {
      return new Response(JSON.stringify({ error: "Unauthorized webhook" }), { status: 401 });
    }

    const body = await req.json();
    const eventType = String(body.order_status ?? body.event ?? "unknown");
    const eventId = String(body.order_id ?? body.webhook_event_id ?? crypto.randomUUID());
    const email = String(body.Customer?.email ?? body.customer_email ?? "").trim().toLowerCase();
    const customerName = String(body.Customer?.full_name ?? body.customer_name ?? "");
    const planName = String(body.Product?.name ?? body.product_name ?? "J4N Fix Commercial");

    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
    );

    const { data: existingEvent } = await supabase
      .from("webhook_events")
      .select("id")
      .eq("event_id", eventId)
      .maybeSingle();

    if (existingEvent) {
      return new Response(JSON.stringify({ ok: true, idempotent: true }), { status: 200 });
    }

    await supabase.from("webhook_events").insert({
      provider: "kiwify",
      event_id: eventId,
      event_type: eventType,
      payload: body,
    });

    if (!email) {
      return new Response(JSON.stringify({ error: "Missing customer email" }), { status: 400 });
    }

    const { data: customer } = await supabase
      .from("customers")
      .upsert({ email, full_name: customerName }, { onConflict: "email" })
      .select()
      .single();

    const { data: existingLicense } = await supabase
      .from("licenses")
      .select("*")
      .eq("customer_id", customer.id)
      .maybeSingle();

    const newExpiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString();
    const graceUntil = new Date(Date.now() + 3 * 24 * 60 * 60 * 1000).toISOString();

    if (eventType === "paid" || eventType === "approved" || eventType === "subscription_renewed") {
      const generatedKey =
        existingLicense?.license_key ??
        `J4NFIX-${crypto.randomUUID().slice(0, 8).toUpperCase()}-${crypto.randomUUID().slice(0, 4).toUpperCase()}`;

      await supabase.from("licenses").upsert(
        {
          customer_id: customer.id,
          license_key: generatedKey,
          plan_name: planName,
          status: "active",
          expires_at: newExpiresAt,
          grace_until: null,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "customer_id" }
      );
    } else if (eventType === "refused" || eventType === "payment_failed" || eventType === "chargeback_pending") {
      if (existingLicense) {
        await supabase
          .from("licenses")
          .update({ status: "suspended", grace_until: graceUntil, updated_at: new Date().toISOString() })
          .eq("id", existingLicense.id);
      }
    } else if (eventType === "canceled" || eventType === "subscription_canceled") {
      if (existingLicense) {
        await supabase
          .from("licenses")
          .update({ status: "canceled", updated_at: new Date().toISOString() })
          .eq("id", existingLicense.id);
      }
    } else if (eventType === "refunded" || eventType === "charged_back") {
      if (existingLicense) {
        await supabase
          .from("licenses")
          .update({ status: "refunded", updated_at: new Date().toISOString() })
          .eq("id", existingLicense.id);
      }
    }

    return new Response(JSON.stringify({ ok: true, event_id: eventId }), { status: 200 });
  } catch (err) {
    return new Response(JSON.stringify({ error: String(err) }), { status: 500 });
  }
});
