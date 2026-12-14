import Link from "next/link";
export const metadata = { title: "Privacy" };
export default function Privacy() {
  return (
    <main className="wrap prose" style={{ padding: "32px 22px" }}>
      <Link href="/">← Spoonful</Link>
      <h1>Privacy policy</h1>
      <p className="err">Template text. Have a lawyer review this before launch; health data is regulated (for example the FTC Health Breach Notification Rule and Washington&apos;s My Health My Data Act).</p>
      <h2>What we collect</h2>
      <p>Your email address and profile; posts, comments, reactions and messages you send; and, only with your consent, the health logs you enter in trackers.</p>
      <h2>Health data</h2>
      <p>Health logs are encrypted before they are stored, are visible only to you, and are never used for advertising or sold. Consent to store logs and consent to share summaries are separate, and you can withdraw either at any time in Account. Withdrawing stops new collection; you can also delete all existing logs.</p>
      <h2>Sharing</h2>
      <p>A summary of a log appears in a post only when you choose to share it. We use processors to run the service (database hosting, email delivery, payments), each under contract. We use no third-party advertising or tracking pixels.</p>
      <h2>Your rights</h2>
      <p>Download your data or delete your account from Account › Your data. Deleting your account removes your profile, posts, messages and health logs.</p>
      <h2>Breaches</h2>
      <p>If health data is ever accessed or disclosed without authorization, we will notify affected members and the authorities as the law requires.</p>
    </main>
  );
}
