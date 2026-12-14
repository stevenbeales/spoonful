import { NextResponse, type NextRequest } from "next/server";
import type Stripe from "stripe";
import { createAdminClient } from "@/lib/supabase/admin";
import { planForPrice, stripe } from "@/lib/stripe";

export async function POST(req: NextRequest) {
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  const sig = req.headers.get("stripe-signature");
  if (!secret || !sig) return NextResponse.json({ error: "not configured" }, { status: 400 });
  let event: Stripe.Event;
  try {
    event = stripe().webhooks.constructEvent(await req.text(), sig, secret);
  } catch {
    return NextResponse.json({ error: "bad signature" }, { status: 400 });
  }
  if (event.type.startsWith("customer.subscription.")) {
    const sub = event.data.object as Stripe.Subscription;
    const admin = createAdminClient();
    let uid = sub.metadata?.user_id;
    if (!uid) {
      const { data } = await admin.from("billing_customers").select("user_id").eq("stripe_customer_id", String(sub.customer)).maybeSingle();
      uid = data?.user_id;
    }
    if (uid) {
      const item = sub.items.data[0];
      const end = (item as unknown as { current_period_end?: number })?.current_period_end ?? (sub as unknown as { current_period_end?: number }).current_period_end;
      const status = event.type === "customer.subscription.deleted" ? "canceled" : sub.status;
      await admin.from("subscriptions").upsert({
        user_id: uid,
        plan: planForPrice(item?.price?.id),
        status,
        stripe_subscription_id: sub.id,
        current_period_end: end ? new Date(end * 1000).toISOString() : null,
        updated_at: new Date().toISOString(),
      });
    }
  }
  return NextResponse.json({ received: true });
}
