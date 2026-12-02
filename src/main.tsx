import { createRoot } from "react-dom/client";
import { lazy, Suspense, useCallback, useState } from "react";
import "./styles/global.css";
import "./lib/gsap.ts";
import { useLocation } from "./lib/router.tsx";
import { armFirstTap } from "./lib/sound.ts";
import { SeaCanvas } from "./components/SeaCanvas.tsx";
import { Loading, SeaContext, type SeaSettings } from "./components/ui.tsx";

const Landing = lazy(() => import("./pages/Landing.tsx"));
const FamilyStart = lazy(() => import("./pages/FamilyStart.tsx"));
const FamilyRoom = lazy(() => import("./pages/FamilyRoom.tsx"));
const Sea = lazy(() => import("./pages/Sea.tsx"));
const Launch = lazy(() => import("./pages/Launch.tsx"));
const GiftPage = lazy(() => import("./pages/GiftPage.tsx"));
const Kula = lazy(() => import("./pages/Kula.tsx"));
const HowItWorks = lazy(() => import("./pages/HowItWorks.tsx"));
const NotFound = lazy(() => import("./pages/NotFound.tsx"));

function route(path: string) {
  if (path === "/") return <Landing />;
  if (path === "/family" || path === "/family/") return <FamilyStart />;
  const fam = path.match(/^\/family\/([A-Za-z]{5})\/?$/);
  if (fam) return <FamilyRoom code={fam[1].toUpperCase()} />;
  if (/^\/sea\/?$/.test(path)) return <Sea />;
  if (/^\/launch\/?$/.test(path)) return <Launch />;
  const gift = path.match(/^\/g\/([A-Za-z0-9_-]{4,16})\/?$/);
  if (gift) return <GiftPage slug={gift[1]} />;
  if (/^\/kula\/?$/.test(path)) return <Kula />;
  if (/^\/how-it-works\/?$/.test(path)) return <HowItWorks />;
  return <NotFound />;
}

function App() {
  const { path } = useLocation();
  const [sea, setSeaState] = useState<SeaSettings>({ horizon: 0.42, mood: "night", snow: true });
  const setSea = useCallback((s: Partial<SeaSettings>) => setSeaState((v) => ({ ...v, ...s })), []);
  return (
    <SeaContext.Provider value={setSea}>
      <SeaCanvas horizon={sea.horizon} mood={sea.mood} snow={sea.snow} />
      <div className="shell">
        <Suspense fallback={<Loading />}>{route(path)}</Suspense>
      </div>
    </SeaContext.Provider>
  );
}

armFirstTap();
createRoot(document.getElementById("root")!).render(<App />);
