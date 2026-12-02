import { useState, type FormEvent } from "react";
import { api } from "../lib/api.ts";
import { getName, setName } from "../lib/identity.ts";
import { navigate, useTitle } from "../lib/router.tsx";
import { Footer, TopBar } from "../components/Chrome.tsx";
import { useSea } from "../components/ui.tsx";
import s from "./FamilyStart.module.css";

export default function FamilyStart() {
  useTitle("Start a Family Ring · Once Around");
  useSea({ horizon: 0.55, mood: "night", snow: true });
  const [name, setN] = useState(getName());
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const create = async (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setBusy(true);
    setError(null);
    try {
      setName(name);
      const r = await api.createFamily(name.trim());
      navigate(`/family/${r.code}`);
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  };

  const join = (e: FormEvent) => {
    e.preventDefault();
    const c = code.trim().toUpperCase();
    if (/^[A-Z]{5}$/.test(c)) navigate(`/family/${c}`);
    else setError("Table codes are five letters.");
  };

  return (
    <>
      <TopBar />
      <main className={`page ${s.main}`}>
        <section className={s.intro}>
          <p className="eyebrow">After dinner, around the table</p>
          <h1>Start a Family Ring</h1>
          <p className={s.lede}>
            Put this screen where everyone can see it. Each person joins on their phone, wraps a gift for someone at the table, and the gifts sail around the
            ring in both directions. Everyone adds a wish as they pass. Then you unwrap them together.
          </p>
        </section>

        <div className={s.cards}>
          <form className={`paper ${s.card}`} onSubmit={create}>
            <h2 className={s.h}>Host the table</h2>
            <div className="field">
              <label htmlFor="host-name">Your name</label>
              <input id="host-name" className="input" value={name} maxLength={24} onChange={(e) => setN(e.target.value)} placeholder="Mum, Uncle Femi, Ada…" autoComplete="given-name" />
            </div>
            <button className="btn btn-ribbon btn-big" disabled={busy || !name.trim()}>
              {busy ? "Setting the table…" : "Start the ring"}
            </button>
            <p className={s.small}>Alone? You can practise with four friendly elves once you're in.</p>
          </form>

          <form className={`paper ${s.card}`} onSubmit={join}>
            <h2 className={s.h}>Join a table</h2>
            <div className="field">
              <label htmlFor="join-code">Five-letter code</label>
              <input
                id="join-code"
                className={`input ${s.code}`}
                value={code}
                maxLength={5}
                onChange={(e) => setCode(e.target.value.replace(/[^a-zA-Z]/g, "").toUpperCase())}
                placeholder="ABCDE"
                autoCapitalize="characters"
                autoComplete="off"
              />
            </div>
            <button className="btn btn-pine btn-big" disabled={code.length !== 5}>
              Join
            </button>
            <p className={s.small}>Or scan the QR code on the host's screen.</p>
          </form>
        </div>
        {error && (
          <p role="alert" className={s.error}>
            {error}
          </p>
        )}
      </main>
      <Footer />
    </>
  );
}
