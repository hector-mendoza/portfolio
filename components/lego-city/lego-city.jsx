"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  Moon,
  Sun,
  Sunset,
  Cloud,
  CloudRain,
  CloudSnow,
  CloudLightning,
  CloudFog,
  CloudSun,
  CloudMoon,
  MapPin,
  Pause,
  Play,
  Eye,
  Footprints,
  TramFront,
  X,
  Image as ImageIcon,
  Volume2,
  VolumeX,
  ArrowUp,
  Orbit,
  ZoomIn,
  ZoomOut,
  RotateCcw,
  Download,
  RefreshCw,
  MoreHorizontal,
  Plane,
  ScanFace,
  Gift,
} from "lucide-react";
import { resolveLandmark } from "@/lib/lego-city/content";
import { browserStorage, CHRISTMAS_PARAM, resolveChristmas, saveChristmasChoice } from "@/lib/lego-city/christmas";
import { CITIES, HOME_CITY, listDestinations, resolveCityId } from "@/lib/lego-city/cities";
import { sanitizeSvgMarkup } from "@/lib/sanitize-svg";
import { usePrefersReducedMotion } from "@/lib/use-prefers-reduced-motion";
import { BrandLogo } from "@/components/site-chrome";
import Joystick from "./joystick";
import styles from "./lego-city.module.css";

function supportsWebGL() {
  try {
    const canvas = document.createElement("canvas");
    return !!(window.WebGLRenderingContext && (canvas.getContext("webgl2") || canvas.getContext("webgl")));
  } catch {
    return false;
  }
}

const TIME_CHOICES = [
  ["live", "Live"],
  ["day", "Day"],
  ["dusk", "Sunset"],
  ["night", "Night"],
];

const WEATHER_CHOICES = [
  ["live", "Live", null],
  ["clear", "Clear", Sun],
  ["cloudy", "Cloudy", Cloud],
  ["fog", "Fog", CloudFog],
  ["rain", "Rain", CloudRain],
  ["storm", "Storm", CloudLightning],
  ["snow", "Snow", CloudSnow],
];

function SkyIcon({ sky, size = 15 }) {
  if (!sky) return <CloudSun size={size} aria-hidden="true" />;
  const props = { size, "aria-hidden": "true" };
  switch (sky.kind) {
    case "storm":
      return <CloudLightning {...props} />;
    case "rain":
    case "drizzle":
      return <CloudRain {...props} />;
    case "snow":
      return <CloudSnow {...props} />;
    case "fog":
      return <CloudFog {...props} />;
    case "cloudy":
      return sky.dark ? <CloudMoon {...props} /> : <CloudSun {...props} />;
    default:
      if (sky.phase === "Sunset" || sky.phase === "Sunrise") return <Sunset {...props} />;
      return sky.dark ? <Moon {...props} /> : <Sun {...props} />;
  }
}

function skyLabel(sky) {
  if (!sky) return "Sky";
  const parts = [];
  parts.push(sky.timeMode === "live" ? sky.clock : sky.phase);
  if (sky.season) parts.push("Snow");
  else if (sky.weatherMode !== "live") parts.push(sky.weatherLabel);
  else if (sky.temp != null) parts.push(`${sky.temp}°`);
  return parts.filter(Boolean).join(" · ");
}

function SkyPanel({ sky, app, onClose }) {
  const liveLine = sky.season
    ? "Christmas mode: always snowing"
    : sky.weatherMode !== "live"
      ? `${sky.weatherLabel} (preview)`
      : sky.status === "offline"
      ? `Live weather unavailable, showing the sun only`
      : sky.status === "loading"
        ? "Fetching the weather…"
        : `${sky.weatherLabel}${sky.temp != null ? `, ${sky.temp}°C` : ""}`;
  return (
    <div className={styles.skyPanel} role="dialog" aria-label="Sky controls">
      <header className={styles.cardHead}>
        <p className={styles.eyebrow}>
          <MapPin size={12} aria-hidden="true" /> Live from {sky.place}
        </p>
        <button type="button" className={styles.iconButton} onClick={onClose} aria-label="Close sky controls">
          <X size={16} />
        </button>
      </header>
      <p className={styles.skyNow}>
        <SkyIcon sky={sky} size={22} />
        <span>
          {sky.clock ? (
            <>
              <strong>{sky.clock}</strong> · {sky.phase}
            </>
          ) : (
            <strong>{sky.phase}</strong>
          )}
          <small>{liveLine}</small>
        </span>
      </p>
      <p className={styles.skyGroup}>Time of day</p>
      <div className={styles.skyChips} role="group" aria-label="Time of day">
        {TIME_CHOICES.map(([id, label]) => (
          <button key={id} type="button" aria-pressed={sky.timeMode === id} onClick={() => app?.setTimeMode(id)}>
            {label}
          </button>
        ))}
      </div>
      <p className={styles.skyGroup}>Weather</p>
      <div className={styles.skyChips} role="group" aria-label="Weather">
        {WEATHER_CHOICES.map(([id, label, Icon]) => (
          <button key={id} type="button" aria-pressed={sky.season ? id === "snow" : sky.weatherMode === id} disabled={sky.season} onClick={() => app?.setWeatherMode(id)}>
            {Icon && <Icon size={13} aria-hidden="true" />}
            {label}
          </button>
        ))}
      </div>
      <p className={styles.skyFoot}>{sky.season ? "Turn Christmas mode off to get the live weather back. " : ""}Live follows the real sun and weather in {sky.place}. Pick anything else to preview it.</p>
    </div>
  );
}

const OUTFITS = [
  { id: "red", torso: "bright-red", legs: "dark-blue", hex: "#C91A09", label: "Classic red" },
  { id: "blue", torso: "bright-blue", legs: "black", hex: "#0055BF", label: "City blue" },
  { id: "lime", torso: "lime", legs: "dark-bluish-gray", hex: "#BBE90B", label: "Lime" },
  { id: "pink", torso: "dark-pink", legs: "dark-purple", hex: "#C870A0", label: "Dark pink" },
  { id: "yellow", torso: "bright-yellow", legs: "dark-blue", hex: "#F2CD37", label: "Yellow" },
  { id: "white", torso: "white", legs: "dark-bluish-gray", hex: "#F4F4F4", label: "White" },
];

const HOME_POSTCARDS = [
  { file: "overview", title: "The whole city", note: "Cycles render, 1920×1080" },
  { file: "station", title: "Central Station", note: "Where every visit starts" },
  { file: "square", title: "Mendoza Square", note: "Fountain and the brick sign" },
  { file: "night", title: "After dark", note: "Lamps, windows, and the Ferris wheel" },
  { file: "minifig", title: "Meet the locals", note: "A minifig up close, printed face and all" },
  { src: "/city/blueprints/pilleland.svg", title: "Blueprint: the city", note: "Plan view, drawn from the bricks" },
  { src: "/city/blueprints/minifig.svg", title: "Blueprint: the minifig", note: "Front, side, back and top" },
];

/** The city's plan drawing, inlined so its lines can be traced like a plotter pen while the bricks load. */
function BlueprintSkeleton({ cityId, done, christmas }) {
  const [markup, setMarkup] = useState("");
  useEffect(() => {
    let live = true;
    fetch(`/city/blueprints/${cityId}.svg`)
      .then((r) => (r.ok ? r.text() : ""))
      .then((t) => live && setMarkup(sanitizeSvgMarkup(t)))
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [cityId]);
  return (
    <div
      className={styles.skeleton}
      data-done={done ? "true" : "false"}
      data-christmas={christmas ? "true" : undefined}
      aria-hidden="true"
      dangerouslySetInnerHTML={{ __html: markup }}
    />
  );
}

function postcardsFor(cityId) {
  if (cityId === HOME_CITY) return HOME_POSTCARDS;
  return [
    { file: `${cityId}-overview`, title: "The whole city", note: "Cycles render, 1920×1080" },
    { file: `${cityId}-landmark`, title: "Up close", note: "A landmark, built from bricks" },
    { src: `/city/blueprints/${cityId}.svg`, title: "Blueprint", note: "Plan view, drawn from the bricks" },
  ];
}

function Postcards({ onClose, cityId = HOME_CITY, cityName = "Pilleland" }) {
  const [index, setIndex] = useState(0);
  const POSTCARDS = useMemo(() => postcardsFor(cityId), [cityId]);
  const card = POSTCARDS[index];
  return (
    <div className={styles.postcards} role="dialog" aria-label="Blender postcards">
      <header className={styles.cardHead}>
        <p className={styles.eyebrow}>
          <span className={styles.brick} aria-hidden="true" /> {card.src ? "Drawn with three-edge-projection" : "Rendered in Blender"}
        </p>
        <button type="button" className={styles.iconButton} onClick={onClose} aria-label="Close postcards">
          <X size={16} />
        </button>
      </header>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={card.src ?? `/city/renders/${card.file}.png`} alt={card.src ? `${card.title} of ${cityName}, a blueprint line drawing` : `${card.title}: ${cityName} rendered in Blender`} />
      <div className={styles.postcardNav}>
        <button type="button" className={styles.iconButton} onClick={() => setIndex((index + POSTCARDS.length - 1) % POSTCARDS.length)} aria-label="Previous postcard">
          <ChevronLeft size={18} />
        </button>
        <div>
          <strong>{card.title}</strong>
          <small>{card.note}</small>
        </div>
        <button type="button" className={styles.iconButton} onClick={() => setIndex((index + 1) % POSTCARDS.length)} aria-label="Next postcard">
          <ChevronRight size={18} />
        </button>
      </div>
      <p className={styles.postcardFoot}>
        The same spec builds the city in Three.js (what you are walking through) and in Blender via{" "}
        <code>tools/blender/build_lego_city.py</code>.{" "}
        {card.src && (
          <>
            <a href={card.src} target="_blank" rel="noreferrer">
              Open the blueprint full size
            </a>
            {cityId === HOME_CITY ? " · " : ""}
          </>
        )}
        {cityId === HOME_CITY && (
          <a href="/city/lego-city.glb" download>
            Download the glTF model
          </a>
        )}
      </p>
    </div>
  );
}

function TravelPanel({ current, onFly, onClose }) {
  const places = listDestinations();
  return (
    <dialog open className={styles.travel} aria-label="Departures">
      <header className={styles.cardHead}>
        <p className={styles.eyebrow}>
          <Plane size={14} aria-hidden="true" /> Departures
        </p>
        <button type="button" className={styles.iconButton} onClick={onClose} aria-label="Close departures">
          <X size={16} />
        </button>
      </header>
      <h2>Where to?</h2>
      <ul className={styles.destinations}>
        {places.map((c) => {
          const here = c.id === current;
          const ready = !!c.spec;
          return (
            <li key={c.id}>
              <div>
                <strong>{c.name}</strong>
                <small>
                  {c.country} · {c.blurb}
                </small>
              </div>
              <button type="button" disabled={here || !ready} onClick={() => onFly(c.id)}>
                {here ? "You are here" : ready ? (c.id === HOME_CITY ? "Fly home" : "Fly") : "Soon"}
              </button>
            </li>
          );
        })}
      </ul>
    </dialog>
  );
}

function LandmarkCard({ landmark, onClose, onTravel, compact = false }) {
  const data = useMemo(() => resolveLandmark(landmark), [landmark]);
  if (!data) return null;
  return (
    <article className={`${styles.card} ${compact ? styles.cardCompact : ""}`} aria-live="polite">
      <header className={styles.cardHead}>
        <p className={styles.eyebrow}>
          <span className={styles.brick} style={data.accent ? { background: data.accent } : undefined} aria-hidden="true" />
          {data.eyebrow}
        </p>
        {onClose && (
          <button type="button" className={styles.iconButton} onClick={onClose} aria-label="Close card">
            <X size={16} />
          </button>
        )}
      </header>
      <h2>{data.title}</h2>
      {data.subtitle && <p className={styles.subtitle}>{data.subtitle}</p>}
      {!compact && data.body && <p className={styles.body}>{data.body}</p>}
      {!compact && data.stats && (
        <dl className={styles.stats}>
          {data.stats.map(([value, label]) => (
            <div key={label}>
              <dt>{value}</dt>
              <dd>{label}</dd>
            </div>
          ))}
        </dl>
      )}
      {data.tags?.length > 0 && (
        <ul className={styles.tags}>
          {data.tags.map((tag) => (
            <li key={tag}>{tag}</li>
          ))}
        </ul>
      )}
      {!compact && data.links && (
        <ul className={styles.links}>
          {data.links.map(([label, href]) => (
            <li key={href}>
              <a href={href} target="_blank" rel="noreferrer">
                {label} <ArrowUpRight size={13} aria-hidden="true" />
              </a>
            </li>
          ))}
        </ul>
      )}
      {data.action === "travel" && onTravel && (
        <button type="button" className={styles.cta} onClick={onTravel}>
          <Plane size={15} aria-hidden="true" /> {data.cta}
        </button>
      )}
      {data.href && data.cta && data.external && (
        <a className={styles.cta} href={data.href} target={data.href.startsWith("mailto:") ? undefined : "_blank"} rel="noreferrer">
          {data.cta}
          <ArrowUpRight size={15} aria-hidden="true" />
        </a>
      )}
      {data.href && data.cta && !data.external && (
        <Link className={styles.cta} href={data.href}>
          {data.cta}
          <ArrowUpRight size={15} aria-hidden="true" />
        </Link>
      )}
    </article>
  );
}

/** Bottom controls while Christmas mode is on. */
function ChristmasBar({ app, state, still }) {
  const walking = state.mode === "walk";
  const atHome = state.mode === "explore" && !state.santa;
  return (
    <nav className={styles.xmasBar} aria-label="Christmas village">
      <button type="button" aria-pressed={atHome} onClick={() => app.christmas?.overview()}>
        <Orbit size={16} aria-hidden="true" /> <span>Whole village</span>
      </button>
      <button type="button" aria-pressed={walking} onClick={() => app.setMode("walk")}>
        <Footprints size={16} aria-hidden="true" /> <span>Take a walk</span>
      </button>
      <div className={styles.xmasTime} role="group" aria-label="Time of day">
        <button type="button" aria-pressed={!state.night} onClick={() => app.setTimeMode("day")}>
          <Sun size={16} aria-hidden="true" /> <span>Day</span>
        </button>
        <button type="button" aria-pressed={!!state.night} onClick={() => app.setTimeMode("night")} title="Night (N)">
          <Moon size={16} aria-hidden="true" /> <span>Night</span>
        </button>
      </div>
      <button type="button" aria-pressed={!!state.santa} onClick={() => app.christmas?.rideWithSanta()}>
        <Gift size={16} aria-hidden="true" /> <span>Ride with Santa</span>
      </button>
      {!still && (
        <button type="button" onClick={() => app.christmas?.replay()} title="Replay the opening flyover">
          <RotateCcw size={16} aria-hidden="true" /> <span>Replay</span>
        </button>
      )}
    </nav>
  );
}

export default function LegoCity() {
  const containerRef = useRef(null);
  const minimapRef = useRef(null);
  const appRef = useRef(null);
  const reducedMotion = usePrefersReducedMotion();
  const [state, setState] = useState(null);
  const [status, setStatus] = useState("loading");
  const [open, setOpen] = useState(null);
  const [cardIndex, setCardIndex] = useState(0);
  const [landmarks, setLandmarks] = useState([]);
  const [showHelp, setShowHelp] = useState(false);
  const [showPostcards, setShowPostcards] = useState(false);
  const [showSky, setShowSky] = useState(false);
  const [touch, setTouch] = useState(false);
  const [outfit, setOutfit] = useState("red");
  const [menu, setMenu] = useState(false);
  const [cityId, setCityId] = useState(null);
  const [showTravel, setShowTravel] = useState(false);
  const [flight, setFlight] = useState(null);
  const [christmas, setChristmas] = useState(false); // what was asked for; `state.christmas` is what is on screen
  const [christmasBusy, setChristmasBusy] = useState(false);
  const [drafted, setDrafted] = useState(false); // the blueprint stays up for a beat, even on a fast load

  useEffect(() => {
    const id = setTimeout(() => setDrafted(true), 900);
    return () => clearTimeout(id);
  }, []);

  useEffect(() => {
    setTouch(window.matchMedia("(pointer: coarse)").matches);
    setCityId(resolveCityId(new URLSearchParams(window.location.search).get("city")));
  }, []);

  useEffect(() => {
    if (!cityId) return undefined;
    let app;
    let cancelled = false;
    setState(null);
    setStatus("loading");
    setOpen(null);
    setLandmarks([]);
    const wantChristmas = cityId === HOME_CITY && resolveChristmas({ search: window.location.search, storage: browserStorage() });
    setChristmas(wantChristmas);
    if (!supportsWebGL()) {
      setStatus("unsupported");
      return undefined;
    }
    import("@/lib/lego-city/three/city-app")
      .then(async ({ CityApp }) => {
        if (cancelled || !containerRef.current) return;
        app = new CityApp(containerRef.current, {
          cityId,
          minimapCanvas: minimapRef.current,
          reducedMotion: window.matchMedia("(prefers-reduced-motion: reduce)").matches,
          quality:
            window.matchMedia("(pointer: coarse)").matches || (navigator.hardwareConcurrency ?? 8) < 4 ? "low" : "high",
          onState: (next) => {
            setState(next);
            if (next.open) setOpen(next.open);
          },
        });
        // without its chunk the city simply opens in its everyday look
        const dressed = wantChristmas && (await app.loadChristmas().catch(() => false));
        if (cancelled) return;
        try {
          app.init({ christmas: dressed });
          appRef.current = app;
          setStatus("ready");
        } catch (err) {
          console.error("Pilleland failed to start", err);
          setStatus("error");
        }
      })
      .catch((err) => {
        console.error(err);
        setStatus("error");
      });
    return () => {
      cancelled = true;
      app?.dispose();
      appRef.current = null;
    };
  }, [cityId]);

  const travel = useCallback((id) => {
    const place = CITIES.find((c) => c.id === id);
    if (!place?.spec) return;
    setShowTravel(false);
    setOpen(null);
    setFlight({ name: place.name, home: id === HOME_CITY });
    window.setTimeout(() => {
      const url = new URL(window.location.href);
      if (id === HOME_CITY) url.searchParams.delete("city");
      else url.searchParams.set("city", id);
      window.history.replaceState(null, "", url);
      setCityId(id);
    }, 900);
  }, []);

  // the flight overlay lifts once the new city is built (or failed to build)
  useEffect(() => {
    if (!flight || (status !== "ready" && status !== "error")) return undefined;
    if (cityId && CITIES.find((c) => c.id === cityId)?.name !== flight.name) return undefined;
    const t = window.setTimeout(() => setFlight(null), 600);
    return () => window.clearTimeout(t);
  }, [flight, status, cityId]);

  // cards for the current stop (ride) or proximity (walk)
  const stopId = state?.stop?.id;
  const nearId = state?.near?.id;
  const mode = state?.mode ?? "ride";
  useEffect(() => setMenu(false), [mode]);

  useEffect(() => {
    const app = appRef.current;
    if (!app || !app.state) return;
    if (mode === "ride" && app.ride?.stop) setLandmarks(app.landmarksFor(app.ride.stop));
    else if (mode === "walk") setLandmarks(app.state.near ? [app.state.near] : []);
    setCardIndex(0);
  }, [mode, stopId, nearId]);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === "Escape") {
        appRef.current?.endTalk?.();
        setOpen(null);
        setShowHelp(false);
        setShowPostcards(false);
        setShowSky(false);
        setShowTravel(false);
      }
      if (e.key === "?") setShowHelp((v) => !v);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const app = appRef.current;
  const ready = status === "ready" && state?.ready;
  const isHome = state?.city?.home ?? true;
  const stops = app?.city.route.stops ?? [];
  const current = landmarks[cardIndex] ?? landmarks[0] ?? null;

  const startTour = useCallback(() => {
    appRef.current?.startTour();
  }, []);
  const startWalk = useCallback(() => {
    const a = appRef.current;
    if (!a) return;
    a.sounds.unlock();
    a.setState({ intro: false });
    a.setMode("walk");
  }, []);

  const toggleChristmas = useCallback(async () => {
    const a = appRef.current;
    if (!a) return;
    const want = !a.state.christmas;
    setChristmasBusy(true);
    try {
      const on = await a.setChristmas(want);
      setChristmas(on);
      saveChristmasChoice(browserStorage(), on);
      // a ?xmas link has done its job: from here on the visitor's own choice decides
      const url = new URL(window.location.href);
      if (url.searchParams.has(CHRISTMAS_PARAM)) {
        url.searchParams.delete(CHRISTMAS_PARAM);
        window.history.replaceState(null, "", url);
      }
    } catch (err) {
      console.error("Christmas mode failed to load", err);
    } finally {
      setChristmasBusy(false);
      setMenu(false);
    }
  }, []);

  if (status === "unsupported" || status === "error") {
    return (
      <div className={styles.fallback}>
        <BrandLogo className={styles.fallbackLogo} />
        <h2>Pilleland needs WebGL.</h2>
        <p>
          This portfolio is a 3D LEGO® city rendered in your browser. Your device couldn&apos;t start it, but
          everything in the city also lives on the classic page.
        </p>
        <Link href="/classic">Open the classic portfolio</Link>
      </div>
    );
  }

  const flying = !!state?.flyover;
  return (
    <div className={styles.shell} data-mode={mode} data-night={state?.night ? "true" : "false"} data-christmas={state?.christmas && !state.intro ? "true" : undefined}>
      <div ref={containerRef} className={styles.canvas} />
      {cityId && <BlueprintSkeleton cityId={cityId} done={ready && drafted} christmas={christmas} />}
      <div className={styles.vignette} aria-hidden="true" />

      {/* top bar */}
      <header className={styles.topbar}>
        <Link href="/classic" className={styles.brand} aria-label="Hector Mendoza, classic portfolio">
          <BrandLogo />
          <span>
            <strong>{state?.city?.name ?? "Pilleland"}</strong>
            <small>Hector Mendoza · Software Engineer</small>
          </span>
        </Link>
        {ready && !state?.intro && (
          <div className={styles.studCounter} aria-live="polite" title="Gold studs collected on foot">
            <span className={styles.goldStud} aria-hidden="true" />
            <strong>{state.studs}</strong>
            <small>/ {state.studsTotal}</small>
          </div>
        )}
        <div className={styles.controls} role="toolbar" aria-label="City controls">
          <div className={styles.segment} role="group" aria-label="Mode">
            <button
              type="button"
              aria-pressed={mode === "ride"}
              onClick={() => app?.setMode("ride")}
              disabled={!ready}
            >
              <TramFront size={15} aria-hidden="true" /> Ride
            </button>
            <button
              type="button"
              aria-pressed={mode === "walk"}
              onClick={() => app?.setMode("walk")}
              disabled={!ready}
            >
              <Footprints size={15} aria-hidden="true" /> Walk
            </button>
            <button
              type="button"
              aria-pressed={mode === "explore"}
              onClick={() => app?.setMode("explore")}
              disabled={!ready}
              title="3D model viewer"
            >
              <Orbit size={15} aria-hidden="true" /> Explore
            </button>
          </div>
          <button
            type="button"
            className={`${styles.pill} ${styles.skyPill}`}
            onClick={() => {
              setShowSky((v) => !v);
              setMenu(false);
            }}
            aria-expanded={showSky}
            disabled={!ready}
            title="Sky: live time and weather (N toggles night)"
          >
            <SkyIcon sky={state?.sky} />
            <span>{skyLabel(state?.sky)}</span>
          </button>
          <button
            type="button"
            className={`${styles.pill} ${styles.moreToggle}`}
            onClick={() => setMenu((v) => !v)}
            aria-expanded={menu}
            aria-label="More controls"
          >
            <MoreHorizontal size={16} aria-hidden="true" />
          </button>
          <div className={`${styles.secondaryControls} ${menu ? styles.secondaryOpen : ""}`}>
          {isHome && (
            <button
              type="button"
              className={`${styles.pill} ${styles.xmasToggle}`}
              onClick={toggleChristmas}
              aria-pressed={!!state?.christmas}
              aria-busy={christmasBusy}
              disabled={!ready || christmasBusy}
              title={state?.christmas ? "Back to the everyday city" : "Dress the city for Christmas"}
            >
              <i aria-hidden="true">🎄</i>
              <span>Christmas</span>
            </button>
          )}
          {mode === "explore" ? (
            <button
              type="button"
              className={styles.pill}
              onClick={() => app?.setAutoRotate(!state?.autoRotate)}
              aria-pressed={!!state?.autoRotate}
              disabled={!ready}
              title="Turntable"
            >
              <RefreshCw size={15} aria-hidden="true" />
              <span>{state?.autoRotate ? "Turning" : "Still"}</span>
            </button>
          ) : mode === "ride" ? (
            <button
              type="button"
              className={styles.pill}
              onClick={() => app?.setAutoplay(!state?.autoplay)}
              aria-pressed={!!state?.autoplay}
              disabled={!ready}
              title="Auto-advance through the stops"
            >
              {state?.autoplay ? <Pause size={15} aria-hidden="true" /> : <Play size={15} aria-hidden="true" />}
              <span>{state?.autoplay ? "Touring" : "Paused"}</span>
            </button>
          ) : (
            <>
            <button
              type="button"
              className={styles.pill}
              onClick={() => app?.setCloseUp(!state?.closeUp)}
              aria-pressed={!!state?.closeUp}
              disabled={!ready}
              title="Close-up of your minifig (C)"
            >
              <ScanFace size={15} aria-hidden="true" />
              <span>Close-up</span>
            </button>
            <button
              type="button"
              className={styles.pill}
              onClick={() => app?.setView(state?.view === "third" ? "first" : "third")}
              disabled={!ready}
              title="Toggle first / third person (V)"
            >
              <Eye size={15} aria-hidden="true" />
              <span>{state?.view === "first" ? "1st person" : "3rd person"}</span>
            </button>
            {state?.christmas && (
              <button type="button" className={`${styles.pill} ${styles.xmasToggle}`} onClick={() => app?.christmas?.setHat(!state.hat)} aria-pressed={!!state.hat} title="Wear the Santa hat">
                <i aria-hidden="true">🎅</i>
                <span>Santa hat</span>
              </button>
            )}
            </>
          )}
          <button
            type="button"
            className={styles.pill}
            onClick={() => app?.setMuted(!state?.muted)}
            aria-pressed={!state?.muted}
            disabled={!ready}
            title="Sound (M)"
          >
            {state?.muted ? <VolumeX size={15} aria-hidden="true" /> : <Volume2 size={15} aria-hidden="true" />}
            <span>{state?.muted ? "Muted" : "Sound"}</span>
          </button>
          <button
            type="button"
            className={styles.pill}
            onClick={() => {
              setShowTravel((v) => !v);
              setMenu(false);
            }}
            aria-expanded={showTravel}
            disabled={!ready}
            title="Departures: fly to another city"
          >
            <Plane size={15} aria-hidden="true" />
            <span>Travel</span>
          </button>
          <button
            type="button"
            className={styles.pill}
            onClick={() => setShowPostcards((v) => !v)}
            aria-expanded={showPostcards}
            title="Blender renders of the city"
          >
            <ImageIcon size={15} aria-hidden="true" />
            <span>Postcards</span>
          </button>
          <button type="button" className={styles.pill} onClick={() => setShowHelp((v) => !v)} aria-expanded={showHelp} aria-label="Controls help">
            ?
          </button>
          <Link href="/classic" className={`${styles.pill} ${styles.classicLink}`}>
            Classic site
          </Link>
          </div>
        </div>
      </header>

      {/* minimap */}
      <aside className={styles.minimapWrap} aria-label="City map">
        <canvas ref={minimapRef} className={styles.minimap} width={180} height={180} />
        <ul className={styles.legend}>
          <li>
            <i style={{ background: "#f2cd37" }} /> Line 1
          </li>
          <li>
            <i style={{ background: "#c91a09" }} /> Tram
          </li>
          <li>
            <i style={{ background: "#ffffff" }} /> You
          </li>
        </ul>
      </aside>

      {/* ride navigator */}
      {ready && mode === "ride" && !state?.intro && (
        <nav className={styles.navigator} aria-label="Tram stops">
          <button type="button" className={styles.iconButton} onClick={() => app?.prevStop()} aria-label="Previous stop">
            <ChevronLeft size={18} />
          </button>
          <div className={styles.stopInfo}>
            <small>
              {state?.moving ? "Next stop" : "Now at"} · {state.stopIndex + 1} / {stops.length}
            </small>
            <strong>{state?.stop?.title}</strong>
            <ol className={styles.dots}>
              {stops.map((s, i) => (
                <li key={s.id}>
                  <button
                    type="button"
                    aria-label={`Go to ${s.title}`}
                    aria-current={i === state.stopIndex ? "step" : undefined}
                    onClick={() => app?.goToStop(i)}
                    title={s.title}
                  />
                </li>
              ))}
            </ol>
          </div>
          <button type="button" className={styles.iconButton} onClick={() => app?.nextStop()} aria-label="Next stop">
            <ChevronRight size={18} />
          </button>
        </nav>
      )}

      {/* explore (model viewer) toolbar */}
      {ready && mode === "explore" && !state?.intro && !flying && !state?.santa && (
        <>
          <nav className={styles.viewerBar} aria-label="Model viewer">
            <button type="button" className={styles.iconButton} onClick={() => app?.orbitZoom(0.8)} aria-label="Zoom in" title="Zoom in">
              <ZoomIn size={18} />
            </button>
            <button type="button" className={styles.iconButton} onClick={() => app?.orbitZoom(1.25)} aria-label="Zoom out" title="Zoom out">
              <ZoomOut size={18} />
            </button>
            <span className={styles.viewerSep} aria-hidden="true" />
            <button type="button" className={styles.viewerView} onClick={() => app?.orbitView("home")}>
              <RotateCcw size={14} aria-hidden="true" /> Reset
            </button>
            <button type="button" className={styles.viewerView} onClick={() => app?.orbitView("top")}>
              Top
            </button>
            {!touch && (
              <>
                <button type="button" className={styles.viewerView} onClick={() => app?.orbitView("front")}>
                  Front
                </button>
                <button type="button" className={styles.viewerView} onClick={() => app?.orbitView("side")}>
                  Side
                </button>
                <span className={styles.viewerSep} aria-hidden="true" />
                {isHome && (<a className={styles.viewerView} href="/city/lego-city.glb" download title="Download the glTF model">
                  <Download size={14} aria-hidden="true" /> glTF
                </a>)}
              </>
            )}
          </nav>
          {!touch && <div className={styles.hint}>Drag to orbit · scroll to zoom · right-drag to pan · click a label to open it</div>}
        </>
      )}

      {/* Christmas mode */}
      {ready && state?.christmas && !flying && !state.intro && <ChristmasBar app={app} state={state} still={reducedMotion} />}
      {ready && state?.santa && !flying && !touch && <div className={styles.hint}>Drag to look around · Esc to hop off the sleigh</div>}
      {flying && (
        <>
          <div className={styles.xmasTitle} data-show={state.title ? "true" : "false"} role="status">
            <strong>Pilleland</strong>
            <span aria-hidden="true">·</span>
            <em>Christmas</em>
          </div>
          <button type="button" className={styles.xmasSkip} onClick={() => app?.christmas?.skip()}>
            Skip intro <span className={styles.key}>Esc</span>
          </button>
        </>
      )}

      {/* walk helpers */}
      {ready && mode === "walk" && !state?.intro && (
        <>
          {touch && <Joystick onMove={(x, z) => app?.setJoystick(x, z)} />}
          {touch && (
            <button type="button" className={styles.jumpButton} onClick={() => app?.jump()} aria-label="Jump">
              <ArrowUp size={22} />
            </button>
          )}
          {!touch && <div className={styles.hint}>WASD walk · Shift run · Space jump · drag to look · E enter/talk · C close-up · Tab ride</div>}
          {state?.talkable && !state.talk && !open && (
            <button type="button" className={styles.enter} onClick={() => app?.startTalk()}>
              <span className={styles.key}>E</span> Talk to {state.talkable.name}
            </button>
          )}
          {state?.near && !state?.talkable && !state?.talk && !open && (
            <button type="button" className={styles.enter} onClick={() => setOpen(state.near)}>
              <span className={styles.key}>E</span> Enter {state.near.title}
            </button>
          )}
          {state?.talk && (
            <dialog open className={styles.talk} aria-label={`Conversation with ${state.talk.name}`}>
              <div className={styles.talkHead}>
                <strong>{state.talk.name}</strong>
                <span>{state.talk.role}</span>
              </div>
              <p className={styles.talkText} aria-live="polite">
                {state.talk.text}
              </p>
              <div className={styles.talkOptions}>
                {state.talk.options.map((o) => (
                  <button key={o.id} type="button" onClick={() => app?.talkChoose(o.id)}>
                    {o.label}
                  </button>
                ))}
                {state.talk.options.length === 0 && (
                  <button type="button" onClick={() => app?.endTalk()}>
                    Close
                  </button>
                )}
              </div>
            </dialog>
          )}
          {state?.waypoint && (
            <div className={styles.waypoint}>
              <MapPin size={14} aria-hidden="true" />
              <span>
                {state.waypoint.title} · {state.waypoint.dist} studs
              </span>
              <button type="button" onClick={() => app?.clearWaypoint()} aria-label="Cancel route">
                <X size={14} aria-hidden="true" />
              </button>
            </div>
          )}
        </>
      )}

      {/* ride cards: what's at this stop */}
      {ready && mode === "ride" && !state?.intro && !open && current && (
        <section className={styles.stopCards} aria-label="At this stop">
          {landmarks.length > 1 && (
            <div className={styles.cardTabs} role="tablist">
              {landmarks.map((lm, i) => (
                <button
                  key={lm.id}
                  type="button"
                  role="tab"
                  aria-selected={i === cardIndex}
                  onClick={() => setCardIndex(i)}
                >
                  {lm.title}
                </button>
              ))}
            </div>
          )}
          <LandmarkCard landmark={current} compact onTravel={() => setShowTravel(true)} />
          <button type="button" className={styles.more} onClick={() => setOpen(current)}>
            Open {current.title}
          </button>
        </section>
      )}

      {/* full card */}
      {open && (
        <div className={styles.cardWrap}>
          <LandmarkCard landmark={open} onClose={() => setOpen(null)} onTravel={() => { setOpen(null); setShowTravel(true); }} />
        </div>
      )}

      {showPostcards && <Postcards key={cityId} onClose={() => setShowPostcards(false)} cityId={cityId ?? HOME_CITY} cityName={state?.city?.name} />}
      {showTravel && <TravelPanel current={cityId} onFly={travel} onClose={() => setShowTravel(false)} />}

      {/* flight transition between cities */}
      {flight && (
        <div className={styles.flight} role="status" aria-live="polite">
          <Plane size={36} aria-hidden="true" />
          <strong>{flight.home ? "Flying home…" : `Flying to ${flight.name}…`}</strong>
        </div>
      )}

      {showSky && state?.sky && <SkyPanel sky={state.sky} app={app} onClose={() => setShowSky(false)} />}

      {/* help */}
      {showHelp && (
        <div className={styles.help} role="dialog" aria-label="Controls">
          <h3>Controls</h3>
          <dl>
            <dt>Tab</dt>
            <dd>Cycle Ride → Walk → Explore</dd>
            <dt>Explore</dt>
            <dd>3D viewer: drag to orbit, scroll or pinch to zoom, right-drag or two fingers to pan</dd>
            <dt>Space / ← →</dt>
            <dd>Next / previous tram stop (riding)</dd>
            <dt>WASD</dt>
            <dd>Walk (hold Shift to run)</dd>
            <dt>Space</dt>
            <dd>Jump (walking)</dd>
            <dt>Gold studs</dt>
            <dd>Walk into them to collect all {state?.studsTotal ?? ""}</dd>
            <dt>Drag</dt>
            <dd>Look around · scroll to zoom</dd>
            <dt>E</dt>
            <dd>Enter the building you&apos;re standing at</dd>
            <dt>Tap a label</dt>
            <dd>Open any building from afar</dd>
            <dt>V · N · M</dt>
            <dd>First person · night · mute</dd>
            {isHome && (
              <>
                <dt>🎄</dt>
                <dd>Dress the city for Christmas: market, skating rink, and a sleigh you can ride</dd>
              </>
            )}
            <dt>Sky</dt>
            <dd>The city follows the real time and weather in Morelia. Open Sky to preview any hour or condition.</dd>
          </dl>
          <button type="button" className={styles.more} onClick={() => setShowHelp(false)}>
            Got it
          </button>
        </div>
      )}

      {/* intro / loading */}
      {(!ready || (state?.intro && !flying)) && (
        <div className={styles.intro} role="dialog" aria-label="Welcome">
          <div className={styles.introCard}>
            <p className={styles.eyebrow}>
              <span className={styles.brick} aria-hidden="true" /> Welcome to
            </p>
            <h2 className={styles.title}>
              {isHome ? (
                <>
                  <span>Pille</span><span>land</span>
                </>
              ) : (
                <span>{state?.city?.name ?? ""}</span>
              )}
            </h2>
            <p>
              {isHome
                ? "A brick-built portfolio you can travel through. Every building is a project, a job, or a chapter of my story. Ride the tram for the guided tour, get off and walk anywhere, or spin the whole set around like a model."
                : `${state?.city?.tagline ?? ""} Ride the tram, get off and walk anywhere, or spin the whole set around like a model.`}
            </p>
            {ready && (
              <div className={styles.picker} role="radiogroup" aria-label="Pick your minifig">
                <span>Your minifig</span>
                {OUTFITS.map((o) => (
                  <button
                    key={o.id}
                    type="button"
                    role="radio"
                    aria-checked={outfit === o.id}
                    aria-label={o.label}
                    title={o.label}
                    style={{ background: o.hex }}
                    onClick={() => {
                      setOutfit(o.id);
                      app?.setPlayerColors({ torso: o.torso, legs: o.legs });
                    }}
                  />
                ))}
              </div>
            )}
            {ready ? (
              <div className={styles.introActions}>
                <button type="button" className={styles.primary} onClick={startTour}>
                  <TramFront size={16} aria-hidden="true" /> Start the tour
                </button>
                <button type="button" className={styles.secondary} onClick={startWalk}>
                  <Footprints size={16} aria-hidden="true" /> Walk instead
                </button>
                <button type="button" className={styles.secondary} onClick={() => appRef.current?.explore()}>
                  <Orbit size={16} aria-hidden="true" /> Just look around
                </button>
              </div>
            ) : (
              <div className={styles.loading} aria-live="polite">
                <span className={styles.studs}>
                  <i />
                  <i />
                  <i />
                  <i />
                </span>
                Building {reducedMotion ? "" : "thousands of studs"}…
              </div>
            )}
            <small>
              Prefer a plain page? <Link href="/classic">Open the classic portfolio</Link> or read <Link href="/about">about Hector</Link>.
            </small>
          </div>
        </div>
      )}
    </div>
  );
}
