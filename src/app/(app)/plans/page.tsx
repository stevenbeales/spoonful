import { getSession } from "@/lib/session";
import { PLANS } from "@/lib/plans";

export const metadata = { title: "Plans" };

export default async function Plans({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const { plan } = await getSession();
  const { status } = await searchParams;
  const billing = !!process.env.STRIPE_SECRET_KEY;
  return (
    <>
      <h1>Plans</h1>
      <p className="mute">Community is always free. Pay only for deeper tracking and sharing.</p>
      {status === "success" ? <p className="nudge" role="status">Thank you! Your plan updates as soon as Stripe confirms payment.</p> : null}
      {!billing ? <p className="err">Billing isn&apos;t configured on this deployment yet (STRIPE_SECRET_KEY is missing).</p> : null}
      <div className="plans">
        {PLANS.map((p) => (
          <section key={p.id} className={`card plan${plan === p.id ? " on" : ""}`}>
            <b style={{ fontSize: 18 }}>{p.name}</b>
            <div><span className="price">{p.price}</span> <span className="mute">{p.per}</span></div>
            <ul>{p.features.map((f) => <li key={f}>{f}</li>)}</ul>
            {plan === p.id ? <span className="btn line" style={{ cursor: "default" }}>Current plan</span>
              : p.id === "org" ? <a className="btn" href="mailto:hello@spoonful.example">Contact us</a>
              : p.id === "free" ? <form action="/api/stripe/portal" method="post"><button className="btn ghost">Manage or cancel</button></form>
              : <form action="/api/stripe/checkout" method="post"><input type="hidden" name="plan" value={p.id} /><button className="btn" disabled={!billing}>Choose {p.name}</button></form>}
          </section>
        ))}
      </div>
    </>
  );
}
