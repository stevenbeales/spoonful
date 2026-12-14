import Link from "next/link";
import { LoginForm } from "./form";

export const metadata = { title: "Sign in" };

export default async function Login({ searchParams }: { searchParams: Promise<{ next?: string; error?: string }> }) {
  const sp = await searchParams;
  return (
    <div className="auth">
      <section className="card">
        <Link href="/" className="logo" style={{ color: "var(--ink)", padding: 0 }}>Spoonful</Link>
        <h1 style={{ fontSize: 30 }}>Sign in</h1>
        {sp.error ? <p className="err">That link didn&apos;t work or has expired. Request a new one.</p> : null}
        <LoginForm next={sp.next ?? "/home"} />
      </section>
    </div>
  );
}
