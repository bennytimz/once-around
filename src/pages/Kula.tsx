import { Link, useTitle } from "../lib/router.tsx";
import { Footer, TopBar } from "../components/Chrome.tsx";
import { useSea } from "../components/ui.tsx";
import s from "./Article.module.css";

export default function Kula() {
  useTitle("About the Kula Ring · Once Around");
  useSea({ horizon: 0.82, mood: "dusk", snow: false });
  return (
    <>
      <TopBar />
      <main className={`page ${s.main}`}>
        <article className={`paper ${s.article}`}>
          <p className="eyebrow" style={{ color: "var(--red-deep)" }}>
            Where the idea comes from
          </p>
          <h1 className={s.h1}>About the Kula Ring</h1>
          <p className={s.lede}>
            Once Around is <em>inspired by</em> the Kula, a real and living exchange tradition of the Massim islands in Milne Bay Province, Papua New Guinea.
            This page explains what the Kula is, what we borrowed, and what we deliberately did not.
          </p>

          <h2>What the Kula is</h2>
          <p>
            The Kula is a ceremonial exchange that links some eighteen island communities of the Massim archipelago, including the Trobriand Islands, and
            involves thousands of people. Exchange partners, often on islands far apart, give each other shell valuables. The relationships are meant to be
            strong and ideally lifelong; on Muyuw (Woodlark Island) a good Kula partnership has been described as being like a marriage.
          </p>
          <p>
            The valuables move in two directions. Necklaces of red shell discs, called <i>veigun</i> or <i>soulava</i>, travel clockwise around the ring of
            islands. Armbands of white shell, called <i>mwali</i>, travel counterclockwise. A valuable is not kept: after a time it must be passed on to
            another partner. Valuables are ranked by value and age, and the owners of renowned pieces become well known across the archipelago.
          </p>
          <p>
            Alongside the Kula, people also traded everyday goods by barter, called <i>gimwali</i>. The two are distinct: the Kula is about relationships,
            reputation and obligation, not profit.
          </p>

          <h2>How the world came to know it</h2>
          <p>
            The Polish-born anthropologist Bronisław Malinowski lived in the Trobriand Islands during the First World War and described the Kula in{" "}
            <i>Argonauts of the Western Pacific</i> (1922). His account shaped how anthropology thinks about gifts. Marcel Mauss drew on it in{" "}
            <i>The Gift</i> (<i>Essai sur le don</i>, 1925), where the Kula became a classic example of how gifts create lasting bonds between people.
          </p>
          <p>
            Outsiders' accounts are only part of the story. The Kula belongs to the people of the Massim, and Kula exchange remains part of life in many of
            its communities, carried on and adapted by each generation.
          </p>

          <h2>What we borrowed</h2>
          <ul>
            <li>
              <b>Two directions.</b> Red-ribbon gifts sail clockwise and gold-ribbon gifts counterclockwise, echoing the necklaces and armbands.
            </li>
            <li>
              <b>Never kept, always passed on.</b> You can't keep a gift that reaches you. You add a wish and send it on.
            </li>
            <li>
              <b>Value from the journey.</b> A gift arrives carrying the wishes and places of everyone who held it.
            </li>
            <li>
              <b>Renown, not possessions.</b> Points come from giving: wishes that reach home, and gifts you launched arriving.
            </li>
          </ul>

          <h2>What we did not do</h2>
          <ul>
            <li>We do not reproduce soulava, mwali or any traditional designs, patterns or objects. Our ribbons, boxes, islands and canoes are original holiday artwork.</li>
            <li>We do not claim to recreate or represent the Kula. It is a complex social institution with its own rules, ceremonies and meanings that a game cannot capture.</li>
            <li>We use the words "Kula moment" only as a small tribute: when a red and a gold gift meet on one island, we celebrate the two currents crossing.</li>
          </ul>

          <h2>With thanks</h2>
          <p>
            To the people of the Massim archipelago and the communities of Milne Bay Province, whose tradition of giving across the sea inspired this small
            holiday game. If you are from one of these communities and would like something here corrected or changed, please{" "}
            <a href="https://github.com/Bennytimz/once-around/issues" rel="noopener">open an issue</a> and we will listen.
          </p>

          <h2>Sources and further reading</h2>
          <ul className={s.sources}>
            <li>
              Bronisław Malinowski, <i>Argonauts of the Western Pacific</i> (1922).{" "}
              <a href="https://archive.org/details/argonautsofweste00mali" rel="noopener">
                Read it at the Internet Archive
              </a>
            </li>
            <li>
              <a href="https://www.britannica.com/topic/kula" rel="noopener">
                "Kula", Encyclopaedia Britannica
              </a>
            </li>
            <li>
              <a href="https://en.wikipedia.org/wiki/Kula_ring" rel="noopener">
                "Kula ring", Wikipedia
              </a>
            </li>
            <li>Marcel Mauss, <i>The Gift</i> (<i>Essai sur le don</i>, 1925).</li>
          </ul>
          <p className={s.back}>
            <Link href="/" className="btn btn-ribbon">
              Back to Once Around
            </Link>
          </p>
        </article>
      </main>
      <Footer />
    </>
  );
}
