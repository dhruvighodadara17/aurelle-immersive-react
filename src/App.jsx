import React, { Component, lazy, Suspense, useEffect, useMemo, useRef, useState } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { ArrowLeft, ArrowRight, Heart, Menu, Minus, Plus, Search, ShoppingBag, X } from "lucide-react";
import { byPiece, carats, collection, formatPrice, kinds, metals, ROOMS, stoneDots, stones } from "./data";
import { journey, measure, readScroll } from "./scene/journey";

gsap.registerPlugin(ScrollTrigger);
const World = lazy(() => import("./scene/World"));
const Portrait = lazy(() => import("./scene/Portrait"));
const Viewer = lazy(() => import("./scene/Viewer"));

const calm = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const goTo = (id) => document.getElementById(id)?.scrollIntoView({ behavior: calm() ? "auto" : "smooth" });
const picture = (p, view = "front") => (p.still ? photo(p) : `/products/${p.piece}-${view}.webp`);
const photo = (p) => `/products/photo/${p.piece}.webp`;
const roomStyle = (room) => ({ "--room": ROOMS[room][0], "--room-edge": ROOMS[room][1], "--ink": ROOMS[room][2], "--glow": ROOMS[room][3] });

/* Ribbons of light: wide faint strokes under a fine bright one */
/* If WebGL is missing the page still sells jewellery: show stills instead. */
class Fallback extends Component {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() { return this.state.failed ? this.props.fallback : this.props.children; }
}

function Dialog({ open, onClose, className, label, children }) {
  const ref = useRef();
  useEffect(() => {
    if (open && !ref.current.open) ref.current.showModal();
    if (!open && ref.current.open) ref.current.close();
  }, [open]);
  return (
    <dialog ref={ref} className={className} aria-label={label} onClose={onClose} onClick={(e) => e.target === ref.current && onClose()}>
      {open && children}
    </dialog>
  );
}

function Chapter({ id, length, side = "left", children }) {
  return (
    <section id={id} className="chapter" style={{ "--length": length }}>
      <div className={`chapter-pin ${side}`}>{children}</div>
    </section>
  );
}

function PieceChapter({ id, piece, side, length, title, onAdd, onView, children }) {
  const p = byPiece(piece);
  return (
    <Chapter id={id} side={side} length={length}>
      <div className="copy">
        <h2 data-rise>{title}</h2>
        <p data-rise>{children}</p>
        <p className="price-line" data-rise>{p.name}<span>{formatPrice(p.price)}</span></p>
        <div className="actions" data-rise>
          <button className="btn solid" onClick={() => onAdd(p)}>Add to bag</button>
          <button className="btn text" onClick={() => onView(p)}>View details</button>
        </div>
      </div>
    </Chapter>
  );
}

function Worn({ onAdd }) {
  const ref = useRef();
  const [metal, setMetal] = useState("White"), [carat, setCarat] = useState("1.5 ct");
  const [close, setClose] = useState(false);
  const [near, setNear] = useState(false), [live, setLive] = useState(false);
  useEffect(() => {
    const load = new IntersectionObserver(([e]) => e.isIntersecting && setNear(true), { rootMargin: "120% 0px" });
    const run = new IntersectionObserver(([e]) => setLive(e.isIntersecting));
    load.observe(ref.current); run.observe(ref.current);
    return () => { load.disconnect(); run.disconnect(); };
  }, []);
  const p = byPiece("layers"), price = p.price + carats[carat].price - carats["1.5 ct"].price;
  const gold = metal === "Rose" ? "Rose and White" : `${metal} and Rose`;
  const addThis = () => onAdd({ ...p, id: `${p.id}-${metal}-${carat}`, metal: `18K ${gold} Gold`, stone: `${carat} Diamond`, price, custom: true });
  return (
    <section id="worn" className="worn" ref={ref} style={roomStyle("gold")}>
      <div className="worn-pin">
        <div className="copy">
          <h2 data-rise>See it on the hand.</h2>
          <p data-rise>Keep scrolling. Three rows of diamonds slide past the nail, over the knuckle and home.</p>
          <div data-rise>
            <Choice legend="Diamond" name="worn-carat" value={carat} onChange={setCarat} options={Object.keys(carats).map((c) => [c, c])} />
            <Choice legend="Gold" name="worn-metal" value={metal} onChange={setMetal} swatch={metals} options={["Yellow", "Rose", "White"].map((m) => [m, m])} />
          </div>
          <p className="price-line" data-rise>{p.name}<span>{formatPrice(price)}</span></p>
          <div className="actions" data-rise><button className="btn solid" onClick={addThis}>Add this ring to bag</button></div>
        </div>
        <div className="worn-hand">
          <div className="worn-stage" aria-hidden="true">
            <Fallback fallback={<img src="/images/hand-portrait.webp" alt="" />}>
              <Suspense fallback={null}>{near && <Portrait section={ref} live={live} metal={metal} carat={carat} close={close} onArrive={setClose} />}</Suspense>
            </Fallback>
          </div>
          <div className="worn-view" role="group" aria-label="View">
            <button aria-pressed={!close} onClick={() => setClose(false)}>Whole hand</button>
            <button aria-pressed={close} onClick={() => setClose(true)}>Close up</button>
          </div>
        </div>
      </div>
    </section>
  );
}

/* Real footage of a ring being worn. Loads when near, plays only in view. */
function Film() {
  const ref = useRef();
  useEffect(() => {
    if (calm()) return;
    const el = ref.current;
    const watch = new IntersectionObserver(([e]) => { if (e.isIntersecting) el.play().catch(() => {}); else el.pause(); }, { rootMargin: "25% 0px" });
    watch.observe(el);
    return () => watch.disconnect();
  }, []);
  return (
    <section id="film" className="film">
      <video ref={ref} src="/video/hand-film.mp4" poster="/video/hand-film.webp" muted loop playsInline preload="none"
        aria-label="A woman’s hand wearing a white gold solitaire, swaying gently as she walks" />
      <h2>Not made for a moment. Made to mean something.</h2>
    </section>
  );
}

function Choice({ legend, name, options, value, onChange, swatch }) {
  return (
    <fieldset className="choice">
      <legend>{legend}</legend>
      <div>
        {options.map(([key, label]) => (
          <label key={key} className={value === key ? "on" : ""}>
            <input type="radio" name={name} checked={value === key} onChange={() => onChange(key)} />
            {swatch && <i style={{ background: swatch[key] }} />}
            {label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

const material = (p) => p.metal + (p.stone === "No stone" ? "" : `, ${p.stone.toLowerCase()}`);

/* The collection as a showcase: one photograph at the front, its neighbours waiting
   on a curve either side. Arrows, a swipe, a neighbour or a small picture moves it on. */
function Showcase({ items, wishes, onAdd, onView, onWish }) {
  const [at, setAt] = useState(0), strip = useRef(), from = useRef(null), swiped = useRef(false);
  const n = items.length, now = Math.min(at, n - 1), p = items[now], half = Math.floor((n - 1) / 2);
  const step = (by) => setAt((now + by + n) % n);
  useEffect(() => {
    const el = strip.current, on = el?.children[now];
    if (on) el.scrollTo({ left: on.offsetLeft - (el.clientWidth - on.clientWidth) / 2, behavior: calm() ? "auto" : "smooth" });
  }, [now, items]);
  return (
    <div className="showcase">
      <div className="show-stage"
        onPointerDown={(e) => { from.current = e.clientX; swiped.current = false; }}
        onPointerUp={(e) => {
          const by = from.current === null ? 0 : e.clientX - from.current;
          from.current = null;
          if (Math.abs(by) > 40 && n > 1) { swiped.current = true; step(by < 0 ? 1 : -1); }
        }}
        onPointerCancel={() => { from.current = null; }}>
        {items.map((x, i) => {
          const d = ((i - now + n + half) % n) - half, far = Math.abs(d);
          return (
            <button key={x.id} className={`show-piece${d ? "" : " on"}${x.tall ? " tall" : ""}`} tabIndex={d ? -1 : 0} aria-hidden={!!d} draggable={false}
              style={{ "--d": d, "--far": far, zIndex: 5 - Math.min(far, 4), opacity: far > 1 ? 0 : [1, 0.7, 0][far], pointerEvents: far > 1 ? "none" : undefined }}
              onClick={() => { if (swiped.current) swiped.current = false; else if (d) setAt(i); else onView(x); }} aria-label={`View ${x.name}`}>
              <img src={photo(x)} alt="" loading="lazy" draggable={false} />
            </button>
          );
        })}
        {n > 1 && (
          <>
            <button className="show-arrow back" onClick={() => step(-1)} aria-label="Previous piece"><ArrowLeft size={22} strokeWidth={1.5} /></button>
            <button className="show-arrow next" onClick={() => step(1)} aria-label="Next piece"><ArrowRight size={22} strokeWidth={1.5} /></button>
          </>
        )}
      </div>
      <div className="show-info" key={p.id} aria-live="polite">
        <h3>{p.name}</h3>
        <p>{p.about}</p>
        <p className="show-price"><b>{formatPrice(p.price)}</b><span>{material(p)}</span></p>
        <div className="actions">
          <button className="btn solid" onClick={() => onAdd(p)}>Add to bag</button>
          <button className="btn text" onClick={() => onView(p)}>View larger</button>
          <button className="icon" onClick={() => onWish(p.id)} aria-pressed={wishes.includes(p.id)} aria-label={`Save ${p.name}`}>
            <Heart size={21} fill={wishes.includes(p.id) ? "currentColor" : "none"} strokeWidth={1.5} />
          </button>
        </div>
      </div>
      {n > 1 && (
        <div className="show-strip" ref={strip}>
          {items.map((x, i) => <button key={x.id} aria-label={x.name} aria-current={i === now} onClick={() => setAt(i)}><img src={photo(x)} alt="" loading="lazy" /></button>)}
        </div>
      )}
    </div>
  );
}

const readBag = () => {
  // Saved bags can outlive a piece or its colours, so take those from the catalogue.
  try { return (JSON.parse(localStorage.getItem("pendyora-bag")) || []).filter((x) => (x.still ? collection.some((c) => c.id === x.id) : byPiece(x.piece))).map((x) => (x.still ? x : { ...x, room: byPiece(x.piece).room })); } catch { return []; }
};

export default function App() {
  const [config, setConfig] = useState({ piece: "solitaire", metal: "Yellow", stone: "Diamond" });
  const [kind, setKind] = useState("All"), [search, setSearch] = useState(""), [sort, setSort] = useState("featured");
  const [bag, setBag] = useState(readBag), [wishes, setWishes] = useState([]);
  const [bagOpen, setBagOpen] = useState(false), [menuOpen, setMenuOpen] = useState(false), [viewing, setViewing] = useState(null);
  const [signup, setSignup] = useState("idle"), [toast, setToast] = useState("");
  const root = useRef(), toastTimer = useRef();
  const count = bag.reduce((s, x) => s + x.qty, 0), total = bag.reduce((s, x) => s + x.price * x.qty, 0);
  const set = (key) => (value) => setConfig((c) => ({ ...c, [key]: value }));

  useEffect(() => { try { localStorage.setItem("pendyora-bag", JSON.stringify(bag)); } catch { /* private mode */ } }, [bag]);

  useEffect(() => {
    journey.room = root.current;
    const move = (e) => {
      if (e.pointerType === "touch") return;
      journey.pointer.x = (e.clientX / window.innerWidth) * 2 - 1;
      journey.pointer.y = (e.clientY / window.innerHeight) * 2 - 1;
    };
    measure();
    journey.t = journey.target;
    const watch = new ResizeObserver(measure);
    watch.observe(document.body);
    window.addEventListener("scroll", readScroll, { passive: true });
    window.addEventListener("resize", measure);
    window.addEventListener("pointermove", move);

    const ctx = gsap.context(() => {
      ScrollTrigger.create({ trigger: "#shop", start: "top 60px", end: "bottom 60px", toggleClass: { targets: ".site-header", className: "on-linen" } });
      ScrollTrigger.create({ trigger: "#film", start: "top 60px", end: "bottom 60px", toggleClass: { targets: ".site-header", className: "on-paper" } });
      ScrollTrigger.create({ trigger: "#house", start: "top 60px", end: 1e7, toggleClass: { targets: ".site-header", className: "on-dark" } });
      ScrollTrigger.create({ trigger: "#top", start: "bottom 70%", end: 1e7, toggleClass: { targets: ".site-header", className: "show-mark" } });
      if (calm()) return;
      gsap.utils.toArray(".chapter, .worn").forEach((el, i) => {
        const lines = el.querySelectorAll("[data-rise]");
        if (!i || !lines.length) return;
        gsap.from(lines, { y: 60, autoAlpha: 0, duration: 1, stagger: 0.09, ease: "power3.out",
          scrollTrigger: { trigger: el, start: "top 45%", toggleActions: "play none none reverse" } });
      });
      gsap.from("#top [data-rise]", { y: 40, autoAlpha: 0, duration: 1.2, stagger: 0.1, delay: 0.5, ease: "power3.out" });
      gsap.fromTo("#top .chapter-pin", { autoAlpha: 1 }, { autoAlpha: 0, ease: "none", scrollTrigger: { trigger: "#top", start: "20% top", end: "bottom 105%", scrub: true } });
      gsap.utils.toArray(".card:not(.feature)").forEach((el, i) =>
        gsap.from(el, { y: 90, rotationX: -14, transformPerspective: 1100, transformOrigin: "50% 100%", ease: "none",
          scrollTrigger: { trigger: el, start: "top 105%", end: `top ${72 - (i % 3) * 8}%`, scrub: 0.6 } }));
    }, root);
    return () => {
      ctx.revert(); watch.disconnect();
      window.removeEventListener("scroll", readScroll);
      window.removeEventListener("resize", measure);
      window.removeEventListener("pointermove", move);
    };
  }, []);

  const say = (text) => {
    setToast(text);
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(""), 3200);
  };
  const add = (p) => {
    setBag((b) => (b.some((x) => x.id === p.id) ? b.map((x) => (x.id === p.id ? { ...x, qty: x.qty + 1 } : x)) : [...b, { ...p, qty: 1 }]));
    setViewing(null);
    setBagOpen(true);
  };
  const changeQty = (id, by) => setBag((b) => b.map((x) => (x.id === id ? { ...x, qty: x.qty + by } : x)).filter((x) => x.qty > 0));
  const wish = (id) => setWishes((w) => (w.includes(id) ? w.filter((x) => x !== id) : [...w, id]));
  const shown = useMemo(() => {
    const q = search.trim().toLowerCase();
    const found = collection.filter((p) => (kind === "All" || p.kind === kind) && `${p.name} ${p.kind} ${p.metal} ${p.stone}`.toLowerCase().includes(q));
    return sort === "featured" ? found : found.sort((a, b) => (sort === "low" ? a.price - b.price : b.price - a.price));
  }, [kind, search, sort]);
  useEffect(() => { ScrollTrigger.refresh(); }, [shown]);
  const travel = (id) => { setMenuOpen(false); goTo(id); };

  const made = byPiece(config.piece);
  const addDesign = (p) => add({
    ...p, id: `${p.id}-${config.metal}-${config.stone}`, metal: `18K ${config.metal} Gold`, stone: config.stone, custom: true,
  });

  const grab = useRef(null);
  const drag = {
    onPointerDown: (e) => { grab.current = [e.clientX, e.clientY]; journey.dragging = true; e.currentTarget.setPointerCapture(e.pointerId); },
    onPointerMove: (e) => {
      if (!grab.current) return;
      journey.drag.x += (e.clientX - grab.current[0]) * 0.008;
      journey.drag.y = Math.max(-0.9, Math.min(0.9, journey.drag.y + (e.clientY - grab.current[1]) * 0.005));
      grab.current = [e.clientX, e.clientY];
    },
    onPointerUp: () => { grab.current = null; journey.dragging = false; },
    onPointerCancel: () => { grab.current = null; journey.dragging = false; },
  };
  const nav = [["making", "Craft"], ["pendant", "Pieces"], ["atelier", "Atelier"], ["shop", "Shop"], ["worn", "Try on"]];

  const subscribe = async (e) => {
    e.preventDefault();
    if (signup === "sending") return;
    const fields = Object.fromEntries(new FormData(e.currentTarget));
    setSignup("sending");
    try {
      const res = await fetch("/api/subscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...fields, page: window.location.origin + window.location.pathname }),
      });
      if (!res.ok || !(await res.json()).ok) throw new Error();
      setSignup("done");
    } catch { setSignup("error"); }
  };

  return (
    <div className="site" ref={root}>
      <a className="skip" href="#shop">Skip to the shop</a>
      <div className="room" aria-hidden="true"><img className="silk" src="/images/silk.webp" alt="" ref={(el) => { journey.silk = el; }} /></div>
      <div className="words" aria-hidden="true">
        {[[0, "Pendyora"], [3, "Lumière"], [4, "Étoile"], [5, "Petale"]].map(([c, w]) => (
          <span key={c} ref={(el) => { journey.words[c] = el; }} style={c ? { opacity: 0 } : undefined}>{w}</span>
        ))}
      </div>
      <div className="floor" aria-hidden="true" ref={(el) => { journey.floor = el; }} />
      <Fallback fallback={<img className="world-still" src="/products/solitaire-front.webp" alt="" />}>
        <Suspense fallback={null}><World config={config} /></Suspense>
      </Fallback>

      <header className="site-header">
        <button className="icon menu-toggle" onClick={() => setMenuOpen(true)} aria-label="Open menu"><Menu size={22} strokeWidth={1.5} /></button>
        <nav aria-label="Main">{nav.map(([id, label]) => <button key={id} onClick={() => travel(id)}>{label}</button>)}</nav>
        <button className="mark" onClick={() => travel("top")} aria-label="Pendyora, back to the start">Pendyora</button>
        <button className="bag-button" onClick={() => setBagOpen(true)} aria-label={`Open bag, ${count} item${count === 1 ? "" : "s"}`}>
          <ShoppingBag size={20} strokeWidth={1.5} />{count > 0 && <span>{count}</span>}
        </button>
      </header>

      <main>
        <Chapter id="top" length={200} side="opening">
          <h1 className="sr-only">Pendyora fine jewellery</h1>
          <p className="opening-line" data-rise>Fine jewellery in gold and diamond.</p>
          <div className="actions" data-rise>
            <button className="btn solid" onClick={() => travel("shop")}>Shop the collection</button>
            <button className="btn text" onClick={() => travel("stone")}>Look closer</button>
          </div>
        </Chapter>

        <Chapter id="stone" length={260}>
          <div className="copy">
            <h2 data-rise>Light goes in and takes its time leaving.</h2>
            <p data-rise>This round brilliant has 57 facets. Each is angled to bounce light back up through the top of the stone, rather than let it slip out underneath.</p>
          </div>
        </Chapter>

        <Chapter id="making" length={360} side="making">
          <div className="copy"><h2 data-rise>One ring, taken apart.</h2></div>
          {[
            ["stone", "Centre stone", "A round brilliant cut"],
            ["sides", "Side stones", "A smaller brilliant each side"],
            ["claws", "Claws", "Four slim claws for each stone"],
            ["pave", "Band diamonds", "Twenty-two small brilliants"],
            ["band", "Band", "Polished 18K yellow gold"],
          ].map(([key, name, text]) => (
            <div key={key} className={`callout ${key}`} ref={(el) => { journey.labels[key] = el; }}>
              <div><b>{name}</b><span>{text}</span></div>
            </div>
          ))}
        </Chapter>

        <PieceChapter id="pendant" piece="pendant" length={280} title="Link by link, to a single diamond." onAdd={add} onView={setViewing}>
          A fine rose gold chain gathers to one pear-cut diamond, ringed by a halo of small brilliants.
        </PieceChapter>
        <PieceChapter id="earrings" piece="earrings" side="right" length={280} title="Made to move when you do." onAdd={add} onView={setViewing}>
          The lower stone hangs free from the star, so every turn of the head sets it swinging. Scroll quickly and see.
        </PieceChapter>
        <PieceChapter id="bracelet" piece="bracelet" length={380} title="A line of diamonds with no end." onAdd={add} onView={setViewing}>
          Matched brilliants in white gold, set edge to edge all the way around.
        </PieceChapter>

        <Chapter id="atelier" length={170} side="atelier">
          <div className="turntable" {...drag} />
          <div className="copy">
            <h2 data-rise>Now make it yours.</h2>
            <div data-rise>
              <Choice legend="Piece" name="piece" value={config.piece} onChange={set("piece")} options={[["solitaire", "Ring"], ["pendant", "Pendant"], ["earrings", "Earrings"]]} />
              <Choice legend="Gold" name="metal" value={config.metal} onChange={set("metal")} swatch={metals} options={["Yellow", "Rose", "White"].map((m) => [m, m])} />
              <Choice legend="Stone" name="stone" value={config.stone} onChange={set("stone")} swatch={stoneDots} options={Object.keys(stones).map((s) => [s, s])} />
            </div>
            <p className="price-line" data-rise>{made.name}<span>{formatPrice(made.price)}</span></p>
            <div className="actions" data-rise>
              <button className="btn solid" onClick={() => addDesign(made)}>Add this design to bag</button>
              <span className="hint">Drag the piece to turn it</span>
            </div>
          </div>
        </Chapter>

        <section id="shop" className="shop">
          <div className="shop-head">
            <h2>The collection</h2>
            <label className="search"><Search size={18} strokeWidth={1.5} /><span className="sr-only">Search jewellery</span>
              <input type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search by name, metal or stone" />
            </label>
          </div>
          <div className="shop-bar">
            <div className="filters" role="group" aria-label="Filter by type">
              {kinds.map((k) => <button key={k} aria-pressed={kind === k} onClick={() => setKind(k)}>{k}<small>{k === "All" ? collection.length : collection.filter((p) => p.kind === k).length}</small></button>)}
            </div>
            <label className="sort">Sort by
              <select value={sort} onChange={(e) => setSort(e.target.value)}>
                <option value="featured">Featured</option>
                <option value="low">Price, low to high</option>
                <option value="high">Price, high to low</option>
              </select>
            </label>
          </div>
          {shown.length > 0 && <Showcase key={`${kind}-${sort}-${search}`} items={shown} wishes={wishes} onAdd={add} onView={setViewing} onWish={wish} />}
          {!shown.length && (
            <p className="empty">Nothing matches that. <button className="btn text" onClick={() => { setSearch(""); setKind("All"); }}>Show every piece</button></p>
          )}
        </section>

        <Worn onAdd={add} />

        <Film />

        <section id="house" className="house">
          <p className="house-line">We believe the most beautiful things gather meaning with time. A gift, a promise, a quiet reminder of who you are.</p>
          <div>
            <form onSubmit={subscribe}>
              {signup === "done" ? <p role="status">Thank you. You are on the list.</p> : (
                <>
                  <p>Hear about new pieces first</p>
                  <div className="email-row"><input name="name" required maxLength={80} pattern=".*\S.*" title="Enter your name" autoComplete="name" aria-label="Name" placeholder="Name" /></div>
                  <div className="email-row"><input name="phone" type="tel" required maxLength={20} pattern="\+?(?:[\s\(\)\-]*\d){7,15}\s*" title="Enter a valid mobile number, such as +91 98765 43210" autoComplete="tel" aria-label="Mobile number" placeholder="Mobile number" /></div>
                  <div className="email-row">
                    <input name="email" type="email" required maxLength={254} autoComplete="email" aria-label="Email address" placeholder="Email address" />
                    <input className="trap" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" />
                    <button className="icon" aria-label="Subscribe" disabled={signup === "sending"}><ArrowRight size={22} strokeWidth={1.5} /></button>
                  </div>
                  <p className="email-note" role="status">{signup === "sending" ? "Adding you to the list…" : signup === "error" ? "That did not go through. Please try again in a moment." : ""}</p>
                </>
              )}
            </form>
          </div>
        </section>
      </main>

      <footer>
        <div className="footer-mark" aria-hidden="true">Pendyora</div>
        <div className="footer-row">
          <span>© 2026 Pendyora. Concept store.</span>
          <span>Complimentary shipping over ₹15,000</span>
          <span>This website was created by <a href="https://vishvarth.com" target="_blank" rel="noreferrer">vishvarth.com</a></span>
          <a href="mailto:contact@vishvarth.com">Contact</a>
        </div>
      </footer>

      <Dialog open={menuOpen} onClose={() => setMenuOpen(false)} className="menu" label="Menu">
        <button className="icon close" onClick={() => setMenuOpen(false)} aria-label="Close menu"><X strokeWidth={1.5} /></button>
        {nav.map(([id, label]) => <button key={id} onClick={() => travel(id)}>{label}</button>)}
      </Dialog>

      <Dialog open={bagOpen} onClose={() => setBagOpen(false)} className="bag" label="Your bag">
        <div className="bag-head"><h2>Your bag</h2><button className="icon" onClick={() => setBagOpen(false)} aria-label="Close bag"><X strokeWidth={1.5} /></button></div>
        {!bag.length ? (
          <div className="bag-empty"><p>Your bag is empty.</p><button className="btn solid" onClick={() => { setBagOpen(false); travel("shop"); }}>Shop the collection</button></div>
        ) : (
          <>
            <ul>
              {bag.map((x) => (
                <li key={x.id}>
                  <div className={x.still ? "thumb still" : "thumb"} style={roomStyle(x.room)}><img src={picture(x)} alt="" /></div>
                  <div>
                    <b>{x.name}</b>
                    <small>{x.metal}{x.stone !== "No stone" && `, ${x.stone.toLowerCase()}`}{x.custom && ". Your design"}</small>
                    <div className="qty">
                      <button className="icon" onClick={() => changeQty(x.id, -1)} aria-label={`Remove one ${x.name}`}><Minus size={16} /></button>
                      <span>{x.qty}</span>
                      <button className="icon" onClick={() => changeQty(x.id, 1)} aria-label={`Add one ${x.name}`}><Plus size={16} /></button>
                    </div>
                  </div>
                  <span className="amount">{formatPrice(x.price * x.qty)}</span>
                </li>
              ))}
            </ul>
            <div className="bag-foot">
              <p><span>Subtotal</span><b>{formatPrice(total)}</b></p>
              <button className="btn solid" onClick={() => { setBagOpen(false); say("This is a concept store, so checkout isn’t connected yet."); }}>Check out</button>
            </div>
          </>
        )}
      </Dialog>

      <Dialog open={!!viewing} onClose={() => setViewing(null)} className="viewer" label={viewing?.name}>
        {viewing && (
          <div className="viewer-inner" style={roomStyle(viewing.room)}>
            <button className="icon close" onClick={() => setViewing(null)} aria-label="Close"><X strokeWidth={1.5} /></button>
            <div className="viewer-stage">
              {viewing.still ? <img className={viewing.tall ? "viewer-photo tall" : "viewer-photo"} src={photo(viewing)} alt={viewing.name} /> : (
                <Fallback fallback={<img src={picture(viewing)} alt={viewing.name} />}>
                  <Suspense fallback={null}><Viewer product={viewing} /></Suspense>
                </Fallback>
              )}
            </div>
            <div className="viewer-copy">
              <h2>{viewing.name}</h2>
              <p>{viewing.about}</p>
              <dl><dt>Metal</dt><dd>{viewing.metal}</dd><dt>Stone</dt><dd>{viewing.stone}</dd></dl>
              <p className="viewer-price">{formatPrice(viewing.price)}</p>
              <button className="btn solid" onClick={() => add(viewing)}>Add to bag</button>
            </div>
          </div>
        )}
      </Dialog>
      <div className="toast" role="status">{toast && <span>{toast}</span>}</div>
    </div>
  );
}
