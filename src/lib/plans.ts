export type PlanId = "free" | "plus" | "care";
export const PLANS: { id: PlanId | "org"; name: string; price: string; per: string; features: string[]; priceEnv?: string }[] = [
  { id: "free", name: "Free", price: "$0", per: "forever", features: ["Community feed, groups and messages", "Daily check-in, flare diary and rating scale", "30 days of insights"] },
  { id: "plus", name: "Spoonful Plus", price: "$6", per: "per month", priceEnv: "STRIPE_PRICE_PLUS", features: ["All 14 trackers and the full pacing plan", "Unlimited history and trend charts", "Appointment summaries to bring to your clinician", "Priority access to peer-mentor meetups"] },
  { id: "care", name: "Care Circle", price: "$12", per: "per month", priceEnv: "STRIPE_PRICE_CARE", features: ["Everything in Plus", "Invite a partner or caregiver to view chosen logs (coming soon)", "Shared relapse and special-event plans (coming soon)"] },
  { id: "org", name: "Clinics & support groups", price: "Custom", per: "per organisation", features: ["Private branded community spaces", "Moderator tools and reporting queue", "Aggregated, anonymised trend reports", "BAA available"] },
];
