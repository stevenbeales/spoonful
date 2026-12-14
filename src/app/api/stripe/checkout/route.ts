import { NextResponse, type NextRequest } from "next/server";
import { getSession } from "@/lib/session";
import { createAdminClient } from "@/lib/supabase/admin";
import { priceFor, stripe } from "@/lib/stripe";

export async function POST(req: NextRequest) {
  const { uid, email } = await getSession({ allowNoConsent: true });
  const plan = String((await req.formData()).get("plan") ?? "");
  const price = priceFor(plan);
  const origin = req.nextUrl.origin;
  if (!price) return NextResponse.redirect(new URL("/plans?status=unavailable", origin), 303);
  const s = stripe();
  const admin = createAdminClient();
  const { data: bc } = await admin.from("billing_customers").select("stripe_customer_id").eq("user_id", uid).maybeSingle();
  let customer = bc?.stripe_customer_id;
  if (!customer) {
    customer = (await s.customers.create({ email, metadata: { user_id: uid } })).id;
    await admin.from("billing_customers").insert({ user_id: uid, stripe_customer_id: customer });
  }
  const session = await s.checkout.sessions.create({
    mode: "subscription",
    customer,
    client_reference_id: uid,
    line_items: [{ price, quantity: 1 }],
    subscription_data: { metadata: { user_id: uid } },
    success_url: `${origin}/plans?status=success`,
    cancel_url: `${origin}/plans`,
    allow_promotion_codes: true,
  });
  return NextResponse.redirect(session.url!, 303);
}
