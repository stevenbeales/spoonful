import { NextResponse, type NextRequest } from "next/server";
import { getSession } from "@/lib/session";
import { stripe } from "@/lib/stripe";

export async function POST(req: NextRequest) {
  const { supabase, uid } = await getSession({ allowNoConsent: true });
  const { data } = await supabase.from("billing_customers").select("stripe_customer_id").eq("user_id", uid).maybeSingle();
  if (!data) return NextResponse.redirect(new URL("/plans", req.nextUrl.origin), 303);
  const portal = await stripe().billingPortal.sessions.create({ customer: data.stripe_customer_id, return_url: `${req.nextUrl.origin}/account` });
  return NextResponse.redirect(portal.url, 303);
}
