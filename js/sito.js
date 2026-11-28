"use strict";

const select = (selector, parent = document) => parent.querySelector(selector);
const selectAll = (selector, parent = document) => [...parent.querySelectorAll(selector)];
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

function setupDialogs() {
  for (const trigger of selectAll("[data-open]")) {
    const dialog = document.getElementById(trigger.dataset.open);
    trigger.setAttribute("aria-controls", dialog.id);
    trigger.addEventListener("click", () => dialog.showModal());
  }

  for (const dialog of selectAll("dialog")) {
    for (const control of selectAll("[data-close], a[href^='#']", dialog)) {
      control.addEventListener("click", () => dialog.close());
    }

    dialog.addEventListener("click", (event) => {
      if (event.target !== dialog) return;

      const bounds = dialog.getBoundingClientRect();
      const outside = event.clientX < bounds.left || event.clientX > bounds.right
        || event.clientY < bounds.top || event.clientY > bounds.bottom;

      if (outside) dialog.close();
    });
  }
}

function setupHeader() {
  const header = select(".header");
  const logo = select(".brand", header);
  const sections = selectAll("main > section, .marquee-label");
  let scheduled = false;

  function update() {
    const y = header.offsetHeight / 2;
    const current = sections.find((section) => {
      const bounds = section.getBoundingClientRect();
      return bounds.top <= y && bounds.bottom > y;
    });
    const light = current?.matches(".ivory, .marquee-label") ?? false;
    header.classList.toggle("on-paper", light);
    header.classList.toggle("scrolled", window.scrollY > 64);
    const asset = light ? "firma-nero.svg" : "firma-avorio.svg";
    if (!logo.src.endsWith(asset)) logo.src = "assets/grafica/" + asset;
    scheduled = false;
  }

  function schedule() {
    if (scheduled) return;
    scheduled = true;
    requestAnimationFrame(update);
  }

  window.addEventListener("scroll", schedule, { passive: true });
  window.addEventListener("resize", schedule);
  update();
}

function setupLanguages() {
  const panels = selectAll(".language");
  const counter = select("[data-language-counter]");
  const hover = matchMedia("(hover: hover) and (min-width: 768px)");
  let current = 0;

  function activate(index) {
    current = (index + panels.length) % panels.length;
    panels.forEach((panel, position) => {
      const active = position === current;
      panel.classList.toggle("active", active);
      panel.setAttribute("aria-expanded", String(active));
      select(".language-symbol", panel).textContent = active ? "↗" : "+";
    });
    counter.textContent = formatCount(current + 1, panels.length);
  }

  panels.forEach((panel, index) => {
    panel.addEventListener("pointerenter", () => {
      if (hover.matches) activate(index);
    });
    panel.addEventListener("focus", () => activate(index));
    panel.addEventListener("click", () => activate(index));
    panel.addEventListener("keydown", (event) => {
      const direction = arrowDirection(event.key, true);
      if (!direction) return;
      event.preventDefault();
      activate(current + direction);
      panels[current].focus();
    });
  });

  select("[data-language-prev]").addEventListener("click", () => activate(current - 1));
  select("[data-language-next]").addEventListener("click", () => activate(current + 1));
}

function arrowDirection(key, vertical = false) {
  if (key === "ArrowRight" || (vertical && key === "ArrowDown")) return 1;
  if (key === "ArrowLeft" || (vertical && key === "ArrowUp")) return -1;
  return 0;
}

function formatCount(current, total) {
  return [current, total].map((value) => String(value).padStart(2, "0")).join(" / ");
}

function setupSteps() {
  const steps = selectAll(".step");
  function choose(button) {
    for (const step of steps) {
      const active = step === button;
      step.classList.toggle("active", active);
      step.setAttribute("aria-pressed", String(active));
    }
  }
  for (const step of steps) {
    step.addEventListener("click", () => choose(step));
    step.addEventListener("focus", () => choose(step));
    step.addEventListener("pointerenter", (event) => {
      if (event.pointerType === "mouse") choose(step);
    });
  }
}

function setupPortfolio() {
  const stage = select(".coverflow");
  const cards = selectAll(".gallery-card", stage);
  const filters = selectAll("[data-filter]");
  const featured = select('.gallery-card[aria-current="true"]', stage);
  const previous = select("[data-gallery-prev]");
  const next = select("[data-gallery-next]");
  const lightbox = select("#lightbox");
  const caption = select("[data-gallery-title]");
  const category = select("[data-gallery-category]");
  const count = select("[data-gallery-counter]");
  const progress = select(".progress span");
  let visible = [];
  let current = 0;
  let drag = null;
  let suppressClick = false;

  function positionCards(offset = 0) {
    const width = stage.clientWidth;
    const mobile = width < 768;
    const cardWidth = Math.min(width * (mobile ? 0.76 : 0.31), mobile ? 440 : 380);
    const stride = cardWidth * (mobile ? 0.86 : 0.82);

    visible.forEach((card, index) => {
      const distance = index - current;
      const depth = Math.abs(distance);
      const angle = Math.sign(distance) * 6;
      const scale = depth === 0 ? 1 : Math.max(0.68, 0.91 - depth * 0.05);
      const x = distance * stride + offset;
      const y = depth ? 18 + depth * 5 : 0;

      card.style.width = cardWidth + "px";
      card.style.transform = [
        "translate(calc(-50% + " + x + "px), " + y + "px)",
        "rotate(" + angle + "deg)",
        "scale(" + scale + ")"
      ].join(" ");
      card.style.zIndex = String(10 - depth);
      card.style.opacity = depth > 2 ? "0" : "1";
      card.style.pointerEvents = depth > 2 ? "none" : "";
      card.tabIndex = distance === 0 ? 0 : -1;
      card.setAttribute("aria-current", String(distance === 0));
    });
  }

  function show(index) {
    current = Math.max(0, Math.min(index, visible.length - 1));
    const card = visible[current];
    caption.textContent = card.dataset.title;
    category.textContent = card.dataset.label;
    count.textContent = formatCount(current + 1, visible.length);
    progress.style.width = ((current + 1) / visible.length * 100) + "%";
    previous.disabled = current === 0;
    next.disabled = current === visible.length - 1;
    positionCards();
  }

  function filterBy(filter) {
    const key = filter.dataset.filter;
    visible = cards.filter((card) => {
      const extra = card.hasAttribute("data-extra");
      if (key === "all") return !extra;
      if (key === "extra") return extra && card.dataset.category !== "piercing";
      if (key === "piercing") return card.dataset.category === key;
      return !extra && card.dataset.category === key;
    });
    for (const card of cards) card.hidden = !visible.includes(card);
    for (const button of filters) {
      button.classList.toggle("active", button === filter);
      button.setAttribute("aria-pressed", String(button === filter));
    }
    show(key === "all" ? visible.indexOf(featured) : 0);
  }

  for (const button of filters) {
    button.addEventListener("click", () => filterBy(button));
  }
  previous.addEventListener("click", () => show(current - 1));
  next.addEventListener("click", () => show(current + 1));
  stage.addEventListener("keydown", (event) => {
    const direction = arrowDirection(event.key);
    if (!direction) return;
    event.preventDefault();
    show(current + direction);
    visible[current].focus({ preventScroll: true });
  });

  for (const card of cards) {
    card.addEventListener("dragstart", (event) => event.preventDefault());
    card.addEventListener("click", (event) => {
      event.preventDefault();
      if (suppressClick) return;
      if (card !== visible[current]) {
        show(visible.indexOf(card));
        return;
      }
      const photo = select("img", lightbox);
      photo.src = card.href;
      photo.alt = select("img", card).alt;
      select("figcaption", lightbox).textContent = card.dataset.title + " · " + card.dataset.label;
      card.focus({ preventScroll: true });
      lightbox.showModal();
    });
  }

  stage.addEventListener("pointerdown", (event) => {
    if (!event.isPrimary || event.button !== 0) return;
    suppressClick = false;
    drag = { id: event.pointerId, start: event.clientX, captured: false };
  });
  stage.addEventListener("pointermove", (event) => {
    if (!drag || drag.id !== event.pointerId) return;
    const delta = event.clientX - drag.start;
    if (!drag.captured && Math.abs(delta) < 8) return;
    if (!drag.captured) {
      drag.captured = true;
      stage.setPointerCapture(event.pointerId);
      stage.classList.add("is-dragging");
    }
    positionCards(delta * 0.68);
  });
  function release(event) {
    if (!drag || drag.id !== event.pointerId) return;
    const delta = event.clientX - drag.start;
    suppressClick = drag.captured;
    drag = null;
    stage.classList.remove("is-dragging");
    if (event.type === "pointerup" && Math.abs(delta) > 44) {
      show(current - Math.sign(delta));
    } else {
      positionCards();
    }
    setTimeout(() => { suppressClick = false; }, 0);
  }
  window.addEventListener("pointerup", release);
  window.addEventListener("pointercancel", release);
  stage.classList.add("interactive");
  filterBy(filters[0]);
  new ResizeObserver(() => positionCards()).observe(stage);
}

async function setupMotion() {
  if (reducedMotion.matches) return;
  const body = document.body;
  const signature = select(".hero-signature");
  body.classList.add("js-motion");
  try {
    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        entry.target.classList.add("in-view");
        observer.unobserve(entry.target);
      }
    }, { threshold: 0.08 });
    selectAll(".reveal").forEach((element) => observer.observe(element));
    await Promise.race([
      Promise.allSettled([document.fonts.ready, select(".portrait").decode()]),
      new Promise((resolve) => setTimeout(resolve, 1200))
    ]);
    const strokes = new Image();
    strokes.alt = "";
    strokes.src = "assets/grafica/firma-animata.svg";
    await strokes.decode();
    signature.append(strokes);
    signature.classList.add("writing");
    setTimeout(() => {
      signature.classList.remove("writing");
      strokes.remove();
    }, 1800);
  } catch {
    body.classList.remove("js-motion");
  } finally {
    body.classList.add("is-ready");
  }
}

function setupContactPreview() {
  const callButton = select("[data-call-preview]");
  const status = select("[data-call-status]");

  callButton.addEventListener("click", () => {
    status.textContent = "Le chiamate non sono disponibili da questa pagina.";
  });
}

setupDialogs();
setupContactPreview();
setupHeader();
setupLanguages();
setupSteps();
setupPortfolio();
setupMotion();
