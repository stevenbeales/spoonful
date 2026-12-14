import Link from "next/link";
export const metadata = { title: "Terms" };
export default function Terms() {
  return (
    <main className="wrap prose" style={{ padding: "32px 22px" }}>
      <Link href="/">← Spoonful</Link>
      <h1>Terms and community guidelines</h1>
      <p className="err">Template text. Have a lawyer review this before launch.</p>
      <h2>Not medical advice</h2>
      <p>Spoonful is a peer-support community and personal tracking tool. Nothing here is medical advice. Talk with your clinician before changing treatment. In an emergency, call your local emergency number (911 in the US); in the US you can call or text 988 for crisis support.</p>
      <h2>Be kind</h2>
      <ul><li>Lead with kindness; assume people are doing their best on limited energy.</li><li>Share what worked for you; offer advice only when asked.</li><li>No selling, no miracle cures, no medical claims.</li><li>Use a content note for flares, mental health or medication detail.</li></ul>
      <h2>Moderation</h2>
      <p>Peer moderators may hide posts that break these guidelines. Repeated or serious breaches can lead to removal.</p>
    </main>
  );
}
