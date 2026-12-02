import { useEffect, useState, type FormEvent } from "react";
import type { Ribbon } from "../../shared/types.ts";
import { api } from "../lib/api.ts";
import { getName, setName } from "../lib/identity.ts";
import { Link, useLocation, useTitle } from "../lib/router.tsx";
import { sfx } from "../lib/sound.ts";
import { Footer, TopBar } from "../components/Chrome.tsx";
import { LaunchFlow } from "../components/LaunchFlow.tsx";
import { Loading, useSea } from "../components/ui.tsx";
import s from "./Launch.module.css";

/** Wrap a gift for the Global Ring. */
export default function Launch() {
  useTitle("Wrap a gift · Once Around");
  useSea({ horizon: 0.72, mood: "night", snow: true });
  const { search } = useLocation();
  const toName = new URLSearchParams(search).get("to") ?? "";
  const [joined, setJoined] = useState<boolean | null>(null);
  const [done, setDone] = useState<{ slug: string; toName: string; ribbon: Ribbon } | null>(null);

  useEffect(() => {
    // Already lit on the Global Ring?
    api
      .sea()
      .then((snap) => setJoined(!!snap.you))
      .catch(() => setJoined(false));
  }, []);

  return (
    <>
      <TopBar />
      <main className={`page ${s.main}`}>
        {done ? (
          <Launched {...done} />
        ) : joined === null ? (
          <Loading text="Unrolling the wrapping paper…" />
        ) : !joined ? (
          <JoinFirst onJoined={() => setJoined(true)} />
        ) : (
          <>
            <header className={s.head}>
              <p className="eyebrow">The Global Ring</p>
              <h1>Wrap a gift for someone you love</h1>
              <p className="muted">It will sail through up to twelve islands around the world before it reaches them, gathering a wish at every stop.</p>
            </header>
            <LaunchFlow ringId="global" ringKind="global" defaultToName={toName} onLaunched={setDone} />
          </>
        )}
      </main>
      <Footer />
    </>
  );
}

function JoinFirst({ onJoined }: { onJoined: () => void }) {
  const [name, setN] = useState(getName());
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      setName(name);
      await api.joinGlobal(name.trim());
      sfx.chime();
      onJoined();
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  };
  return (
    <form className={`paper ${s.join}`} onSubmit={submit}>
      <p className="eyebrow" style={{ color: "var(--red-deep)" }}>
        First, light your island
      </p>
      <h1 className={s.joinH}>Every gift sets out from an island</h1>
      <p className="on-paper-muted">Yours will appear on the Global Ring with your first name and your country. No account needed.</p>
      <div className="field">
        <label htmlFor="launch-name">Your name</label>
        <input id="launch-name" className="input" value={name} onChange={(e) => setN(e.target.value)} maxLength={24} autoComplete="given-name" />
      </div>
      {error && (
        <p role="alert" style={{ color: "var(--red-deep)", fontWeight: 600, margin: 0 }}>
          {error}
        </p>
      )}
      <button className="btn btn-ribbon btn-big" disabled={busy || !name.trim()}>
        Light my island
      </button>
    </form>
  );
}

function Launched({ slug, toName }: { slug: string; toName: string; ribbon: Ribbon }) {
  const url = `${location.origin}/g/${slug}`;
  const [copied, setCopied] = useState(false);
  return (
    <section className={s.done}>
      <p className="eyebrow">At sea</p>
      <h1>It's sailing</h1>
      <p className={s.lede}>
        Send this link to <b>{toName}</b>. While the gift is at sea it shows the journey so far; when it comes home, it becomes the unwrapping.
      </p>
      <div className={`paper ${s.link}`}>
        <code>{url.replace(/^https?:\/\//, "")}</code>
        <button
          type="button"
          className="btn btn-gold btn-small"
          onClick={async () => {
            await navigator.clipboard.writeText(url).catch(() => {});
            setCopied(true);
            sfx.tap();
          }}
        >
          {copied ? "Copied" : "Copy link"}
        </button>
      </div>
      <div className={s.row}>
        <Link href="/sea" className="btn btn-ribbon">
          Watch it sail
        </Link>
        <Link href={`/g/${slug}`} className="btn btn-ghost">
          Open the gift page
        </Link>
      </div>
    </section>
  );
}
