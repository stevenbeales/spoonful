import "server-only";
import Stripe from "stripe";

export function stripe() {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) throw new Error("STRIPE_SECRET_KEY is not set");
  return new Stripe(key);
}
export const priceFor = (plan: string) =>
  plan === "plus" ? process.env.STRIPE_PRICE_PLUS : plan === "care" ? process.env.STRIPE_PRICE_CARE : undefined;
export const planForPrice = (price?: string | null) =>
  price && price === process.env.STRIPE_PRICE_PLUS ? "plus" : price && price === process.env.STRIPE_PRICE_CARE ? "care" : "free";
