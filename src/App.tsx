import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Engine, EngineState, EngineTick } from "./engine/Engine";
import { FLOWER_LIST, FlowerKind } from "./engine/petals";
import { LANGS, translateAll } from "./engine/translate";
import {
  IconCamera,
  IconClose,
  IconFlower,
  IconGlobe,
  IconLeft,
  IconPen,
  IconReset,
  IconRight,
  IconSearch,
  IconStop,
} from "./ui/icons";

const INITIAL: EngineState = {
  mode: "studio",
  flower: "rose",
  typo: true,
  lens: true,
  cinematic: false,
  phase: "",
  busy: false,
};

export default function App() {
  const mountRef = useRef<HTMLDivElement>(null);
  const fadeRef = useRef<HTMLDivElement>(null);
  const engineRef = useRef<Engine | null>(null);
  const cancelRef = useRef<(() => void) | null>(null);
  const [st, setSt] = useState<EngineState>(INITIAL);
  const [tick, setTick] = useState<EngineTick>({ dist: 10, strips: 0, lensActive: false });
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(() => (typeof window !== "undefined" ? window.innerWidth >= 768 : true));
  const [text, setText] = useState("I love you");
  const [translateOn, setTranslateOn] = useState(true);
  const [progress, setProgress] = useState({ done: LANGS.length, total: LANGS.length });

  useEffect(() => {
    if (!mountRef.current || !fadeRef.current) return;
    let engine: Engine;
    try {
      engine = new Engine(mountRef.current, fadeRef.current, setSt, setTick);
    } catch {
      setFailed(true);
      return;
    }
    engineRef.current = engine;
    (window as unknown as { __aura?: Engine }).__aura = engine;
    const t = setTimeout(() => setReady(true), 500);
    return () => {
      clearTimeout(t);
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  useEffect(() => {
    const eng = engineRef.current;
    if (!eng) return;
    let latest: string[] | null = null;
    let timer = 0;
    const flush = () => {
      timer = 0;
      if (latest) eng.setTexts(latest);
      latest = null;
    };
    const push = (arr: string[]) => {
      latest = arr;
      if (!timer) timer = window.setTimeout(flush, 180);
    };
    const clean = text.trim() || "I love you";
    if (!translateOn) {
      push(LANGS.map(() => clean));
      setProgress({ done: LANGS.length, total: LANGS.length });
      return () => clearTimeout(timer);
    }
    const handle = window.setTimeout(() => {
      const h = translateAll(clean, (arr, done, total) => {
        push(arr);
        setProgress({ done, total });
      });
      cancelRef.current = h.cancel;
    }, 450);
    return () => {
      clearTimeout(handle);
      clearTimeout(timer);
      cancelRef.current?.();
    };
  }, [text, translateOn, ready]);

  const eng = () => engineRef.current;
  const inWorld = st.mode === "world";
  const tab = inWorld ? "world" : st.typo ? "customize" : "flowers";

  const goWorld = () => {
    setMenuOpen(false);
    eng()?.exitToWorld();
  };
  const goFlowers = () => {
    if (inWorld) setMenuOpen((m) => !m);
    else {
      eng()?.setTypo(false);
      setMenuOpen(false);
    }
  };
  const goCustomize = () => {
    setMenuOpen(false);
    setSheetOpen((s) => (st.typo && !inWorld ? !s : true));
    const e = eng();
    if (!e) return;
    e.setTypo(true);
    if (inWorld) e.enterStudio(st.flower, { typo: true });
  };
  const pickFlower = (k: FlowerKind) => {
    setMenuOpen(false);
    eng()?.selectFlower(k);
  };
  const closeCustomize = () => eng()?.setTypo(false);

  const zoomRange = engineRef.current?.zoomRange ?? { min: 0.05, max: 14 };
  const zoomT = useMemo(() => {
    const d = Math.min(Math.max(tick.dist, zoomRange.min), zoomRange.max);
    return 1 - Math.log(d / zoomRange.min) / Math.log(zoomRange.max / zoomRange.min);
  }, [tick.dist, zoomRange.min, zoomRange.max]);
  const onZoom = useCallback((v: number) => {
    const e = engineRef.current;
    if (!e) return;
    const r = e.zoomRange;
    e.setDistance(r.min * Math.pow(r.max / r.min, 1 - v));
  }, []);
  const zoomPct = Math.round(((inWorld ? 10 : 4.6) / Math.max(tick.dist, 0.01)) * 100);

  const flowerName = FLOWER_LIST.find((f) => f.id === st.flower)?.name ?? "";
  const locked = st.cinematic && st.phase.startsWith("Locked");

  if (failed) {
    return (
      <div className="flex h-full items-center justify-center p-8 text-center text-sm text-sky-200/80">
        WebGL2 is required to render this world. Please try a modern desktop or mobile browser.
      </div>
    );
  }

  return (
    <div className="relative h-full w-full select-none">
      <div ref={mountRef} className="absolute inset-0" />
      <div ref={fadeRef} className="pointer-events-none absolute inset-0 bg-black" style={{ opacity: 0 }} />

      <header className="pointer-events-none absolute inset-x-0 top-0 z-20 flex items-start justify-between gap-2 p-3 sm:gap-4 sm:p-4 md:p-6">
        <div className="pointer-events-auto flex items-center gap-2.5 sm:gap-3">
          <div className="grid h-9 w-9 place-items-center rounded-xl glass text-sky-200 sm:h-10 sm:w-10">
            <IconFlower size={20} />
          </div>
          <div className="leading-tight">
            <div className="text-[13px] font-semibold tracking-[0.16em] text-white sm:text-[15px] sm:tracking-[0.18em]">AURAFLORA</div>
            <div className="mono hidden text-[10px] tracking-wider text-sky-300/60 sm:block">// PROCEDURAL CRYSTAL FLORA</div>
          </div>
        </div>

        <nav className="pointer-events-auto glass flex items-center gap-1 rounded-2xl p-1 sm:p-1.5">
          <NavTab active={tab === "world"} onClick={goWorld} icon={<IconGlobe />} label="Explore World" />
          <NavTab active={tab === "flowers"} onClick={goFlowers} icon={<IconFlower />} label="3D Flowers" />
          <NavTab active={tab === "customize"} onClick={goCustomize} icon={<IconPen />} label="Customize" />
        </nav>
      </header>

      {menuOpen && inWorld && (
        <div className="absolute inset-0 z-30 grid place-items-center bg-black/40 p-4 backdrop-blur-[3px]" onClick={() => setMenuOpen(false)}>
          <div className="glass rise w-full max-w-3xl rounded-3xl p-6" onClick={(e) => e.stopPropagation()}>
            <div className="mb-5 flex items-center justify-between">
              <div>
                <div className="text-lg font-semibold text-white">Flower Inspector</div>
                <div className="mono text-[11px] text-sky-300/60">Choose a bloom to enter the pitch-black void studio</div>
              </div>
              <button className="glass-btn grid h-9 w-9 place-items-center rounded-full" onClick={() => setMenuOpen(false)}>
                <IconClose />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
              {FLOWER_LIST.map((f) => (
                <button key={f.id} onClick={() => pickFlower(f.id)} className="glass-btn group flex flex-col items-center gap-2 rounded-2xl px-3 py-5">
                  <FlowerGlyph id={f.id} />
                  <span className="text-sm font-medium text-white">{f.name}</span>
                  <span className="text-center text-[10.5px] leading-snug text-sky-200/55">{f.blurb}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {!inWorld && (
        <aside className="absolute right-4 top-24 z-20 hidden w-[250px] flex-col gap-3 md:flex md:right-6">
          <div className="glass rise rounded-2xl p-4">
            <div className="mb-3 flex items-center justify-between">
              <span className="mono text-[11px] tracking-[0.2em] text-sky-200/80">CAMERA</span>
              <span className="mono text-[11px] text-sky-300/70">{zoomPct}%</span>
            </div>
            <label className="mono mb-1.5 block text-[10px] tracking-wider text-sky-200/50">ZOOM · DEEP INSPECT</label>
            <input
              type="range"
              min={0}
              max={1}
              step={0.001}
              value={zoomT}
              onChange={(e) => onZoom(parseFloat(e.target.value))}
              className="w-full"
            />
            <div className="mt-4 grid grid-cols-2 gap-2">
              <button className="glass-btn flex items-center justify-center gap-1.5 rounded-xl py-2 text-xs" onClick={() => eng()?.resetView()}>
                <IconReset size={14} /> Reset
              </button>
              <button className="glass-btn flex items-center justify-center gap-1.5 rounded-xl py-2 text-xs" onClick={goWorld}>
                <IconGlobe size={14} /> World
              </button>
            </div>
          </div>
        </aside>
      )}

      {!inWorld && (
        <button
          data-active={st.cinematic}
          onClick={() => eng()?.toggleCinematic()}
          className="cine-btn rise absolute right-6 top-[250px] z-20 hidden w-[250px] items-center gap-3 rounded-2xl px-4 py-3.5 text-left md:flex"
        >
          <span className="grid h-9 w-9 place-items-center rounded-xl bg-white/10 text-sky-100">
            {st.cinematic ? <IconStop size={16} /> : <IconCamera size={18} />}
          </span>
          <span className="flex-1 leading-tight">
            <span className="block text-[13px] font-semibold tracking-[0.14em] text-white">ACTIVE ANIMATION</span>
            <span className="mono block text-[10.5px] text-sky-100/70">{st.cinematic ? st.phase || "Cinematic" : "Cinematic auto-camera"}</span>
          </span>
          <IconRight size={16} />
        </button>
      )}

      {st.mode === "studio" && st.typo && sheetOpen && (
        <section className="glass rise absolute bottom-14 left-3 right-3 z-20 max-h-[34vh] overflow-auto rounded-2xl p-3 md:bottom-6 md:left-6 md:right-auto md:max-h-[calc(100%-9rem)] md:w-[350px] md:p-4">
          <div className="mb-2 flex items-center justify-between md:mb-3">
            <span className="mono text-[10px] tracking-[0.16em] text-sky-200/85 md:text-[11px]">CUSTOMIZE · TEXT TO FLOWER</span>
            <div className="flex items-center gap-1.5">
              <button
                className="glass-btn rounded-lg px-2 py-0.5 text-[10.5px] text-sky-100/90 hover:text-white"
                onClick={() => setSheetOpen(false)}
              >
                Hide
              </button>
              <button className="grid h-6 w-6 place-items-center rounded-full text-sky-200/70 hover:text-white" onClick={closeCustomize} aria-label="Close customize">
                <IconClose size={13} />
              </button>
            </div>
          </div>
          <input
            value={text}
            maxLength={64}
            onChange={(e) => setText(e.target.value)}
            placeholder="I love you"
            className="mb-2 w-full rounded-xl border border-sky-300/20 bg-black/40 px-3 py-1.5 text-[13.5px] text-white outline-none transition focus:border-sky-300/60 focus:shadow-[0_0_20px_rgba(90,190,255,0.25)] md:mb-3 md:py-2.5 md:text-[15px]"
          />
          <div className="mb-2.5 hidden flex-wrap gap-1.5 md:mb-3 md:flex">
            {FLOWER_LIST.map((f) => (
              <button
                key={f.id}
                data-active={st.flower === f.id}
                onClick={() => eng()?.selectFlower(f.id)}
                className="glass-btn rounded-lg px-3 py-1.5 text-xs text-sky-100/90"
              >
                {f.name}
              </button>
            ))}
          </div>
          <Toggle label={`Translate to ${LANGS.length} languages`} on={translateOn} onChange={setTranslateOn} />
          <div className="hidden md:block">
            <Toggle label="Magnifying lens on hover" on={st.lens} onChange={(v) => eng()?.setLens(v)} />
          </div>
          <div className="mono mt-2 flex items-center justify-between border-t border-sky-300/10 pt-2 text-[9.5px] text-sky-200/55 md:mt-3 md:pt-3 md:text-[10px]">
            <span>{tick.strips.toLocaleString()} strips</span>
            <span>
              {progress.done >= progress.total ? `${LANGS.length} languages` : `weaving ${progress.done}/${progress.total}`}
            </span>
          </div>
        </section>
      )}

      {st.mode === "studio" && st.typo && !sheetOpen && (
        <button
          onClick={() => setSheetOpen(true)}
          className="glass-btn rise absolute bottom-6 left-6 z-20 hidden items-center gap-2 rounded-xl px-3.5 py-2 text-xs text-sky-100 md:flex"
        >
          <IconPen size={14} /> Edit Text
        </button>
      )}

      {st.mode === "studio" && (
        <div className="absolute bottom-3 left-1/2 z-20 flex w-[calc(100%-1.5rem)] max-w-md -translate-x-1/2 items-center justify-center md:bottom-6 md:w-auto md:max-w-none">
          <div className="glass rise flex w-full items-center justify-between gap-1 rounded-2xl p-1 sm:w-auto sm:p-1.5">
            <div className="flex items-center gap-1">
              <button className="glass-btn grid h-8 w-8 place-items-center rounded-xl sm:h-9 sm:w-9" onClick={() => eng()?.cycleFlower(-1)} aria-label="Previous flower">
                <IconLeft />
              </button>
              {FLOWER_LIST.map((f) => (
                <button
                  key={f.id}
                  data-active={st.flower === f.id}
                  onClick={() => eng()?.selectFlower(f.id)}
                  className="glass-btn hidden rounded-xl px-3 py-2 text-xs text-sky-100/90 md:block"
                >
                  {f.name}
                </button>
              ))}
              <span className="min-w-[60px] px-1.5 text-center text-xs font-medium text-white md:hidden">{flowerName}</span>
              <button className="glass-btn grid h-8 w-8 place-items-center rounded-xl sm:h-9 sm:w-9" onClick={() => eng()?.cycleFlower(1)} aria-label="Next flower">
                <IconRight />
              </button>
            </div>

            <div className="flex items-center gap-1 md:hidden">
              {st.typo && (
                <button
                  data-active={sheetOpen}
                  className="glass-btn flex h-8 items-center gap-1 rounded-xl px-2 text-[11px] text-sky-100"
                  onClick={() => setSheetOpen((s) => !s)}
                  aria-label="Toggle text editor"
                  title="Edit text"
                >
                  <IconPen size={13} />
                  <span>{sheetOpen ? "Hide" : "Text"}</span>
                </button>
              )}
              <button
                data-active={st.cinematic}
                onClick={() => {
                  setSheetOpen(false);
                  eng()?.toggleCinematic();
                }}
                className="cine-btn flex h-8 items-center gap-1.5 rounded-xl px-2.5 text-[11px] font-medium text-white"
                aria-label="Toggle animation"
              >
                {st.cinematic ? <IconStop size={13} /> : <IconCamera size={14} />}
                <span>{st.cinematic ? "Stop" : "Animate"}</span>
              </button>
              <button
                className="glass-btn grid h-8 w-8 place-items-center rounded-xl text-sky-100"
                onClick={() => eng()?.resetView()}
                aria-label="Reset view"
                title="Reset view"
              >
                <IconReset size={14} />
              </button>
            </div>
          </div>
        </div>
      )}

      {locked && (
        <div className="pointer-events-none absolute inset-x-0 bottom-16 z-10 flex flex-col items-center gap-1 px-4 text-center md:bottom-28">
          <div className="caption-glow rise text-2xl font-light tracking-[0.1em] text-white md:text-4xl">“{text.trim() || "I love you"}”</div>
          <div className="mono text-[10px] tracking-[0.25em] text-sky-200/70 md:text-[11px]">ENGLISH · LOCKED ON PETAL</div>
        </div>
      )}

      <div className="pointer-events-none absolute bottom-4 right-4 z-10 hidden text-right md:block md:right-6">
        <div className="mono text-[10px] leading-relaxed tracking-wider text-sky-200/40">
          {inWorld ? (
            <>
              DRAG ORBIT · RIGHT-DRAG PAN · SCROLL ZOOM-TO-CURSOR
              <br />
              W A S D FLY · Q E DOWN/UP · SHIFT BOOST
            </>
          ) : (
            <>
              DRAG 360° ORBIT · SCROLL DEEP ZOOM · RIGHT-DRAG PAN
              <br />
              {st.typo ? <><IconSearch size={10} /> HOVER THE FLOWER TO MAGNIFY</> : `${flowerName.toUpperCase()} · CRYSTAL PETAL STUDIO`}
            </>
          )}
        </div>
      </div>

      <div className={`pointer-events-none absolute inset-0 z-40 grid place-items-center bg-[#01030a] transition-opacity duration-1000 ${ready ? "opacity-0" : "opacity-100"}`}>
        <div className="flex flex-col items-center gap-3">
          <div className="h-10 w-10 animate-spin rounded-full border border-sky-300/30 border-t-sky-200" />
          <div className="mono text-[11px] tracking-[0.3em] text-sky-200/70">GROWING THE FROZEN GARDEN</div>
        </div>
      </div>
    </div>
  );
}

function NavTab(props: { active: boolean; onClick: () => void; icon: React.ReactNode; label: string }) {
  return (
    <button
      data-active={props.active}
      onClick={props.onClick}
      className="glass-btn flex items-center gap-2 rounded-xl px-3 py-2 text-xs text-sky-100/85 md:px-4"
    >
      {props.icon}
      <span className="hidden sm:inline">{props.label}</span>
    </button>
  );
}

function Toggle(props: { label: string; on: boolean; onChange: (v: boolean) => void }) {
  return (
    <button className="mt-1.5 flex w-full items-center justify-between gap-3 py-1 text-left" onClick={() => props.onChange(!props.on)}>
      <span className="text-xs text-sky-100/80">{props.label}</span>
      <span className="switch" data-on={props.on} />
    </button>
  );
}

function FlowerGlyph({ id }: { id: FlowerKind }) {
  const petals = { lotus: 8, rose: 12, lily: 6, peony: 14, aster: 20 }[id];
  const len = { lotus: 24, rose: 17, lily: 28, peony: 20, aster: 28 }[id];
  const w = { lotus: 6, rose: 7, lily: 4, peony: 8, aster: 1.8 }[id];
  return (
    <svg width="64" height="64" viewBox="-32 -32 64 64" className="drop-shadow-[0_0_10px_rgba(120,200,255,0.6)]">
      {Array.from({ length: petals }).map((_, i) => (
        <ellipse
          key={i}
          cx="0"
          cy={-len / 2}
          rx={w}
          ry={len / 2}
          fill="rgba(140,210,255,0.14)"
          stroke="rgba(190,230,255,0.75)"
          strokeWidth="0.7"
          transform={`rotate(${(i / petals) * 360})`}
        />
      ))}
      <circle r="3" fill="rgba(255,170,110,0.9)" />
    </svg>
  );
}
