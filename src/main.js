/**
 * Movimento e interação.
 *
 * - GSAP + ScrollTrigger conduzem todas as animações.
 * - Lenis é o único motor de rolagem suave (ligado ao ticker do GSAP).
 * - Com "reduzir movimento" ativo nada disso é iniciado: a página fica
 *   estática, completa e com rolagem nativa.
 */
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { SplitText } from "gsap/SplitText";
import Lenis from "lenis";

gsap.registerPlugin(ScrollTrigger, SplitText);
ScrollTrigger.config({ ignoreMobileResize: true });

const root = document.documentElement;
const $ = (selector, scope = document) => scope.querySelector(selector);
const $$ = (selector, scope = document) => Array.from(scope.querySelectorAll(selector));

/** Instância atual do Lenis (null quando o movimento está reduzido). */
let lenis = null;
let introPlayed = false;

/* -------------------------------------------------------------------------- */
/* Menu (telas pequenas)                                                       */
/* -------------------------------------------------------------------------- */
function initMenu() {
  const toggle = $("[data-menu-toggle]");
  const menu = $("[data-menu]");
  const label = $("[data-menu-label]");
  const outside = [$("main"), $(".site-footer"), $("[data-wa-bar]")];
  if (!toggle || !menu) return;

  let open = false;

  const setOpen = (next, { restoreFocus = true } = {}) => {
    if (next === open) return;
    open = next;
    menu.classList.toggle("is-open", open);
    menu.inert = !open;
    outside.forEach((el) => el && (el.inert = open));
    toggle.setAttribute("aria-expanded", String(open));
    label.textContent = open ? "Fechar" : "Menu";
    root.classList.toggle("menu-open", open);
    if (lenis) open ? lenis.stop() : lenis.start();
    if (open) $("a", menu)?.focus({ preventScroll: true });
    else if (restoreFocus) toggle.focus({ preventScroll: true });
  };

  toggle.addEventListener("click", () => setOpen(!open));
  window.addEventListener("keydown", (event) => {
    if (event.key === "Escape") setOpen(false);
  });
  $$("a", menu).forEach((link) => link.addEventListener("click", () => setOpen(false, { restoreFocus: false })));
  window.matchMedia("(min-width: 900px)").addEventListener("change", (event) => {
    if (event.matches) setOpen(false, { restoreFocus: false });
  });
}

/* -------------------------------------------------------------------------- */
/* Barra fixa do WhatsApp (telas pequenas)                                     */
/* -------------------------------------------------------------------------- */
function initWhatsAppBar() {
  const bar = $("[data-wa-bar]");
  const hero = $(".hero");
  const endings = [$(".convite"), $(".site-footer")].filter(Boolean);
  if (!bar || !hero || !("IntersectionObserver" in window)) return;

  let pastHero = false;
  const atEnd = new Set();
  const update = () => bar.classList.toggle("is-visible", pastHero && atEnd.size === 0);

  new IntersectionObserver(
    ([entry]) => {
      pastHero = entry.intersectionRatio < 0.3;
      update();
    },
    { threshold: [0, 0.3, 1] },
  ).observe(hero);

  const endObserver = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => (entry.isIntersecting ? atEnd.add(entry.target) : atEnd.delete(entry.target)));
      update();
    },
    { rootMargin: "0px 0px -30% 0px" },
  );
  endings.forEach((el) => endObserver.observe(el));
}

/* -------------------------------------------------------------------------- */
/* Cabeçalho: recolhe quando o rodapé ocupa a tela                             */
/* -------------------------------------------------------------------------- */
function initHeader() {
  const header = $("[data-header]");
  const footer = $(".site-footer");
  if (!header || !footer || !("IntersectionObserver" in window)) return;

  new IntersectionObserver(
    ([entry]) => {
      // não recolhe enquanto o foco do teclado estiver no cabeçalho
      const tucked = entry.isIntersecting && !header.contains(document.activeElement);
      header.classList.toggle("is-tucked", tucked);
    },
    { rootMargin: "0px 0px -82% 0px" },
  ).observe(footer);
}

/* -------------------------------------------------------------------------- */
/* Logotipo do rodapé: ocupa a largura exata, seja qual for o nome da marca    */
/* -------------------------------------------------------------------------- */
function initFooterMark() {
  const mark = $("[data-footer-mark]");
  const text = $("[data-footer-mark-text]");
  if (!mark || !text) return;

  const fit = () => {
    mark.style.fontSize = "";
    const base = parseFloat(getComputedStyle(mark).fontSize);
    const natural = text.offsetWidth;
    if (!natural) return;
    const next = Math.min(base * (mark.clientWidth / natural) * 0.985, window.innerHeight * 0.62);
    mark.style.fontSize = `${next}px`;
  };

  fit();
  document.fonts?.ready.then(fit);
  let frame = 0;
  new ResizeObserver(() => {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(fit);
  }).observe(root);
}

/* -------------------------------------------------------------------------- */
/* Animações                                                                   */
/* -------------------------------------------------------------------------- */

/** Abertura: a fotografia se revela, o título sobe linha a linha. */
function heroIntro() {
  const media = $("[data-hero-media]");
  const img = $("[data-hero-img]");
  const lines = $$(".hero .tl__in");
  const fades = $$("[data-hero-fade]");

  if (!introPlayed) {
    gsap.set(lines, { yPercent: 135 });
    gsap.set(fades, { autoAlpha: 0, y: 16 });
    gsap.set(media, { clipPath: "inset(100% 0% 0% 0%)" });
    gsap.set(img, { scale: 1.26 });
    root.classList.remove("anim-pending");

    const timeline = gsap
      .timeline({ paused: true, defaults: { ease: "expo.out" }, onComplete: () => (introPlayed = true) })
      .to(media, { clipPath: "inset(0% 0% 0% 0%)", duration: 1.7, ease: "expo.inOut", clearProps: "clipPath" }, 0)
      .to(img, { scale: 1, duration: 2.6, ease: "power3.out" }, 0.1)
      .to(lines, { yPercent: 0, duration: 1.5, stagger: 0.13 }, 0.4)
      .to(fades, { autoAlpha: 1, y: 0, duration: 1.1, stagger: 0.08, ease: "power3.out" }, 0.55);

    const ready = Promise.all([
      document.fonts?.ready ?? Promise.resolve(),
      img?.decode ? img.decode().catch(() => {}) : Promise.resolve(),
    ]);
    const timeout = new Promise((resolve) => setTimeout(resolve, 1400));
    Promise.race([ready, timeout]).then(() => timeline.play());
  }

  // Ao rolar: a fotografia desce devagar dentro da máscara, o título sobe.
  const scrub = { trigger: ".hero", start: "top top", end: "bottom top", scrub: true };
  gsap.to("[data-hero-par]", { yPercent: 5, ease: "none", scrollTrigger: scrub });
  gsap.to(".hero__head", { yPercent: -10, ease: "none", scrollTrigger: scrub });
}

/** Títulos: cada linha sobe de dentro da própria máscara. */
function revealLines(el, trigger = el, start = "top 86%") {
  const lines = $$(".tl__in", el);
  const big = el.classList.contains("ato__word");
  gsap.from(lines, {
    yPercent: 135,
    duration: big ? 1.7 : 1.4,
    ease: "expo.out",
    stagger: 0.11,
    scrollTrigger: { trigger, start, once: true },
  });
}

/** Fotografias: máscara que sobe + zoom que assenta. */
function revealPlate(figure, scrollTrigger) {
  const frame = $(".plate__frame", figure);
  const img = $(".plate__img", figure);
  const caption = $(".plate__caption", figure);

  const timeline = gsap.timeline({ scrollTrigger });
  timeline
    .fromTo(
      frame,
      { clipPath: "inset(100% 0% 0% 0%)" },
      { clipPath: "inset(0% 0% 0% 0%)", duration: 1.5, ease: "expo.inOut", clearProps: "clipPath" },
      0,
    )
    .fromTo(img, { scale: 1.28 }, { scale: 1, duration: 2.1, ease: "power3.out" }, 0.1);
  if (caption) timeline.from(caption, { autoAlpha: 0, y: 10, duration: 0.9, ease: "power3.out" }, 0.95);
}

function initMotion({ wide }) {
  root.classList.add("js-zones");

  /* ---- Lenis: único motor de rolagem suave, no ticker do GSAP ---- */
  lenis = new Lenis({ autoRaf: false, anchors: true });
  lenis.on("scroll", ScrollTrigger.update);
  const tick = (time) => lenis?.raf(time * 1000);
  gsap.ticker.add(tick);
  gsap.ticker.lagSmoothing(0);
  if (root.classList.contains("menu-open")) lenis.stop();

  /* ---- Ato III: sequência horizontal fixa (telas largas) ---- */
  const strip = $("[data-strip]");
  const track = $("[data-strip-track]");
  const stripWord = $("[data-strip-word]");
  let stripTimeline = null;

  if (wide && strip && track) {
    strip.classList.add("is-horizontal");
    const distance = () => Math.max(0, track.scrollWidth - window.innerWidth);

    stripTimeline = gsap
      .timeline({
        defaults: { ease: "none", duration: 1 },
        scrollTrigger: {
          trigger: strip,
          start: "top top",
          end: () => `+=${distance()}`,
          pin: true,
          scrub: true,
          anticipatePin: 1,
          invalidateOnRefresh: true,
          refreshPriority: 1,
        },
      })
      .to(track, { x: () => -distance() }, 0)
      .to(stripWord, { xPercent: -16 }, 0)
      // O texto de apresentação sai antes de a primeira prancha alcançá-lo.
      .fromTo(
        $(".strip__text", strip),
        { autoAlpha: 1 },
        { autoAlpha: 0, duration: 0.09, immediateRender: false },
        0.03,
      );
  }

  /* ---- Abertura ---- */
  heroIntro();

  /* ---- Cabeçalhos de seção: o fio se desenha ---- */
  $$('[data-reveal="head"]').forEach((head) => {
    const timeline = gsap.timeline({ scrollTrigger: { trigger: head, start: "top 90%", once: true } });
    timeline
      .from($(".rule", head), { scaleX: 0, duration: 1.6, ease: "expo.inOut" }, 0)
      .from($$(".micro", head), { autoAlpha: 0, y: 8, duration: 0.9, ease: "power3.out", stagger: 0.08 }, 0.35);
  });

  /* ---- Títulos por linhas ---- */
  $$("[data-lines]").forEach((el) => {
    if (el.closest(".hero")) return;
    if (stripTimeline && el === stripWord) revealLines(el, strip, "top 55%");
    else revealLines(el);
  });

  /* ---- Parágrafos por linhas (SplitText) ---- */
  $$("[data-split]").forEach((el) => {
    const inStrip = stripTimeline && strip.contains(el);
    SplitText.create(el, {
      type: "lines",
      mask: "lines",
      linesClass: "sl",
      autoSplit: true,
      aria: "none",
      onSplit: (self) =>
        gsap.from(self.lines, {
          yPercent: 115,
          duration: 1.3,
          ease: "expo.out",
          stagger: 0.1,
          scrollTrigger: inStrip
            ? { trigger: strip, start: "top 50%", once: true }
            : { trigger: el, start: "top 88%", once: true },
        }),
    });
  });

  /* ---- Blocos de apoio ---- */
  $$('[data-reveal="fade"]').forEach((el) => {
    const inStrip = stripTimeline && strip.contains(el);
    // só opacidade (sem visibility): links ainda não revelados continuam
    // alcançáveis pelo teclado, e o foco rola a página até eles.
    gsap.from(el, {
      opacity: 0,
      y: 22,
      duration: 1.2,
      ease: "power3.out",
      scrollTrigger: inStrip
        ? { trigger: strip, start: "top 60%", once: true }
        : { trigger: el, start: "top 90%", once: true },
    });
  });

  /* ---- Fotografias ---- */
  $$('[data-reveal="plate"]').forEach((figure) => {
    if (stripTimeline && strip.contains(figure)) {
      // Visíveis desde o início da sequência → entram com a seção;
      // as demais, conforme atravessam a borda direita.
      const offset = figure.getBoundingClientRect().left - track.getBoundingClientRect().left;
      revealPlate(
        figure,
        offset < window.innerWidth
          ? { trigger: strip, start: "top 45%", once: true }
          : { trigger: figure, containerAnimation: stripTimeline, start: "left 94%", once: true },
      );
    } else {
      revealPlate(figure, { trigger: figure, start: "top 90%", once: true });
    }
  });

  /* ---- Parallax interno (a fotografia desliza dentro da moldura) ---- */
  $$("[data-parallax]").forEach((figure) => {
    gsap.fromTo(
      $(".plate__par", figure),
      { yPercent: -6.8 },
      {
        yPercent: 6.8,
        ease: "none",
        scrollTrigger: { trigger: figure, start: "top bottom", end: "bottom top", scrub: true },
      },
    );
  });

  /* ---- Profundidade: pranchas que flutuam em velocidades diferentes ---- */
  $$("[data-float]").forEach((figure) => {
    const amount = () => (Number(figure.dataset.float) / 100) * window.innerHeight * (wide ? 1 : 0.55);
    gsap.fromTo(
      figure,
      { y: () => amount() },
      {
        y: () => -amount(),
        ease: "none",
        scrollTrigger: {
          trigger: figure,
          start: "top bottom",
          end: "bottom top",
          scrub: true,
          invalidateOnRefresh: true,
        },
      },
    );
  });

  /* ---- Palavras gigantes derivam na horizontal ---- */
  $$("[data-drift]").forEach((word) => {
    gsap.fromTo(
      word,
      { xPercent: 0 },
      {
        xPercent: Number(word.dataset.drift),
        ease: "none",
        scrollTrigger: { trigger: word, start: "top bottom", end: "bottom top", scrub: true },
      },
    );
  });

  /* ---- Transição de fundo entre zonas (papel → noite → marfim) ---- */
  // A zona escura só devolve o fundo quando seu conteúdo (texto marfim)
  // já deixou a tela: a linha de troca na saída fica mais alta.
  const zoneColors = { light: "#f4f1eb", dark: "#141311", ivory: "#e8e2d7" };
  const zones = $$("[data-zone]");
  const line = (zone) => (zone?.dataset.zone === "dark" ? "26%" : "62%");
  zones.forEach((zone, index) => {
    ScrollTrigger.create({
      trigger: zone,
      start: `top ${line(zones[index - 1])}`,
      end: `bottom ${line(zone)}`,
      onToggle: (self) => {
        if (!self.isActive) return;
        gsap.to(document.body, {
          backgroundColor: zoneColors[zone.dataset.zone],
          duration: 0.9,
          ease: "power2.out",
          overwrite: "auto",
        });
      },
    });
  });

  /* ---- Rodapé: o logotipo sobe ---- */
  gsap.from("[data-footer-mark-text]", {
    yPercent: 105,
    duration: 1.9,
    ease: "expo.out",
    scrollTrigger: { trigger: "[data-footer-mark]", start: "top 94%", once: true },
  });

  /* ---- Medidas mudam quando fontes e imagens chegam ---- */
  const refresh = () => ScrollTrigger.refresh();
  document.fonts?.ready.then(refresh);
  window.addEventListener("load", refresh, { once: true });

  /* ---- Limpeza (troca de breakpoint ou de preferência de movimento) ---- */
  return () => {
    window.removeEventListener("load", refresh);
    gsap.ticker.remove(tick);
    lenis?.destroy();
    lenis = null;
    strip?.classList.remove("is-horizontal");
    root.classList.remove("js-zones", "anim-pending");
    document.body.style.removeProperty("background-color");
  };
}

/* -------------------------------------------------------------------------- */
/* Início                                                                      */
/* -------------------------------------------------------------------------- */
initMenu();
initHeader();
initWhatsAppBar();
initFooterMark();

gsap.matchMedia().add(
  {
    motion: "(prefers-reduced-motion: no-preference)",
    wide: "(min-width: 1024px) and (min-height: 560px)",
  },
  (context) => {
    const { motion, wide } = context.conditions;
    if (!motion) {
      root.classList.remove("anim-pending");
      return undefined;
    }
    return initMotion({ wide });
  },
);
