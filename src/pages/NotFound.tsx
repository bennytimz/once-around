import { Link, useTitle } from "../lib/router.tsx";
import { TopBar } from "../components/Chrome.tsx";
import { useSea } from "../components/ui.tsx";

export default function NotFound() {
  useTitle("Lost at sea · Once Around");
  useSea({ horizon: 0.55, mood: "night", snow: true });
  return (
    <>
      <TopBar />
      <main className="page" style={{ display: "grid", justifyItems: "center", gap: "1rem", padding: "5rem 0", textAlign: "center" }}>
        <p className="eyebrow">404</p>
        <h1>Lost at sea</h1>
        <p className="muted">There's no island at this address. The tide may have carried it away.</p>
        <Link href="/" className="btn btn-ribbon">
          Back to the harbour
        </Link>
      </main>
    </>
  );
}
