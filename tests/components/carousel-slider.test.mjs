import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";

function createDomEnv({ reducedMotion = false } = {}) {
  const byId = new Map();
  const intervals = new Map();
  let nextIntervalId = 1;
  const mediaListeners = [];

  const motionQuery = {
    matches: reducedMotion,
    addEventListener(type, fn) {
      if (type === "change") mediaListeners.push(fn);
    },
    trigger(matches) {
      this.matches = matches;
      for (const fn of mediaListeners) fn({ matches });
    },
  };

  function el(tag, classes = []) {
    const attrs = new Map();
    const listeners = new Map();
    const children = [];
    const classSet = new Set(classes);
    let _id = "";
    const node = {
      tagName: tag.toUpperCase(),
      type: "",
      src: "",
      textContent: "",
      innerHTML: "",
      style: {
        setProperty(k, v) { this[k] = v; },
        removeProperty(k) { delete this[k]; },
      },
      parentElement: null,
      parentNode: null,
      children,
      clientWidth: 1000,
      offsetWidth: 300,
      offsetHeight: 200,
      scrollHeight: 200,
      complete: true,
      get id() { return _id; },
      set id(v) { _id = String(v); byId.set(_id, node); },
      get firstChild() { return children[0] ?? null; },
      get firstElementChild() { return children[0] ?? null; },
      classList: {
        contains: (c) => classSet.has(c),
        add: (...cs) => cs.forEach((c) => classSet.add(c)),
        remove: (...cs) => cs.forEach((c) => classSet.delete(c)),
        toggle: (c, force) => {
          if (force === undefined) {
            if (classSet.has(c)) { classSet.delete(c); return false; }
            classSet.add(c); return true;
          }
          if (force) classSet.add(c);
          else classSet.delete(c);
          return Boolean(force);
        },
      },
      set className(v) {
        classSet.clear();
        for (const c of String(v).split(/\s+/).filter(Boolean)) classSet.add(c);
      },
      get className() { return Array.from(classSet).join(" "); },
      setAttribute(k, v) { attrs.set(k, String(v)); if (k === "id") node.id = v; },
      getAttribute(k) { return k === "id" && _id ? _id : (attrs.has(k) ? attrs.get(k) : null); },
      removeChild(child) { const idx = children.indexOf(child); if (idx >= 0) children.splice(idx, 1); child.parentNode = null; return child; },
      appendChild(child) {
        if (child.parentNode) {
          const old = child.parentNode.children.indexOf(child);
          if (old >= 0) child.parentNode.children.splice(old, 1);
        }
        child.parentNode = node;
        child.parentElement = node;
        children.push(child);
        return child;
      },
      append(...nodes) {
        for (const n of nodes) {
          if (typeof n === "string") node.textContent += n;
          else node.appendChild(n);
        }
      },
      insertBefore(child, ref) {
        if (child.parentNode) {
          const old = child.parentNode.children.indexOf(child);
          if (old >= 0) child.parentNode.children.splice(old, 1);
        }
        child.parentNode = node;
        child.parentElement = node;
        const idx = ref ? children.indexOf(ref) : -1;
        if (idx === -1) children.push(child);
        else children.splice(idx, 0, child);
        return child;
      },
      matches: (sel) => sel === ":focus-visible",
      contains(target) {
        if (!target) return false;
        if (target === node) return true;
        return children.some((c) => c.contains(target));
      },
      cloneNode() { return el(tag, Array.from(classSet)); },
      getBoundingClientRect() { return { left: 0, right: 300, width: 300, height: 200 }; },
      getElementsByClassName(cls) {
        const wanted = cls.split(/\s+/).filter(Boolean);
        const out = [];
        const walk = (cur) => {
          for (const c of cur.children) {
            if (wanted.every((w) => c.classList.contains(w))) out.push(c);
            walk(c);
          }
        };
        walk(node);
        return out;
      },
      querySelector(sel) { return node.querySelectorAll(sel)[0] ?? null; },
      querySelectorAll(sel) {
        const out = [];
        const match = (cur) => {
          if (sel === ".ui.image") return cur.classList.contains("ui") && cur.classList.contains("image");
          if (sel === ".dot") return cur.classList.contains("dot");
          if (sel === ".dot-container") return cur.classList.contains("dot-container");
          if (sel === ".flexbox") return cur.classList.contains("flexbox");
          if (sel === ".left-arrow-container") return cur.classList.contains("left-arrow-container");
          if (sel === ".right-arrow-container") return cur.classList.contains("right-arrow-container");
          if (sel === "img") return cur.tagName === "IMG";
          if (sel === "img[contentlink]") return cur.tagName === "IMG" && cur.getAttribute("contentlink") !== null;
          return false;
        };
        const walk = (cur) => {
          for (const c of cur.children) {
            if (match(c)) out.push(c);
            walk(c);
          }
        };
        walk(node);
        return out;
      },
      addEventListener(type, fn) {
        if (!listeners.has(type)) listeners.set(type, []);
        listeners.get(type).push(fn);
      },
      removeEventListener(type, fn) {
        const list = listeners.get(type);
        if (!list) return;
        const idx = list.indexOf(fn);
        if (idx >= 0) list.splice(idx, 1);
      },
      dispatch(type, extra = {}) {
        const event = { target: node, stopPropagation() {}, preventDefault() {}, ...extra };
        if (type === "click" && typeof node.onclick === "function") node.onclick(event);
        for (const fn of listeners.get(type) ?? []) fn(event);
      },
      click() { node.dispatch("click"); },
    };
    return node;
  }

  const body = el("body");
  const wrapper = el("div", ["ui", "full-width-container"]);
  const carousel = el("div", ["ui", "carousel"]);
  for (let i = 0; i < 3; i++) {
    const slide = el("div", ["ui", "image", "fluid"]);
    const img = el("img");
    img.src = "https://example.org" + (i + 1) + ".jpg";
    slide.appendChild(img);
    carousel.appendChild(slide);
  }
  wrapper.appendChild(carousel);
  body.appendChild(wrapper);

  const slider = el("div", ["ui", "slider"]);
  for (let i = 0; i < 5; i++) {
    slider.appendChild(el("div", ["image-card"]));
  }
  body.appendChild(slider);

  const document = {
    body,
    readyState: "complete",
    documentElement: { clientWidth: 1200 },
    createElement: (t) => el(t),
    getElementById: (id) => byId.get(id) ?? null,
    querySelectorAll(sel) {
      if (sel === ".ui.carousel") return [carousel];
      if (sel === ".ui.slider") return [slider];
      return [];
    },
    addEventListener() {},
    fonts: { ready: Promise.resolve() },
  };

  const window = {
    innerWidth: 1200,
    matchMedia: () => motionQuery,
    getComputedStyle: () => ({ marginTop: "0", marginBottom: "0", marginLeft: "0", marginRight: "0" }),
    addEventListener() {},
  };

  const sandbox = {
    window,
    document,
    MutationObserver: class { observe() {} disconnect() {} },
    console,
    setInterval(fn, ms) {
      const id = nextIntervalId++;
      intervals.set(id, { fn, ms });
      return id;
    },
    clearInterval(id) { intervals.delete(id); },
    setTimeout() { return 0; },
    clearTimeout() {},
  };

  return { sandbox, carousel, slider, intervals, motionQuery };
}

test("carousel injects pause/play button, pauses on hover/focus, and keeps one timer", () => {
  const { sandbox, carousel, intervals } = createDomEnv();
  vm.runInNewContext(fs.readFileSync("library/javascript/components/carousel.js", "utf8"), sandbox);

  const pauseBtn = carousel.querySelector(".dot-container").children.find((c) => c.classList.contains("carousel-pause"));
  assert.ok(pauseBtn);
  assert.equal(pauseBtn.type, "button");
  assert.equal(pauseBtn.getAttribute("aria-label"), "Pause carousel");
  assert.equal(intervals.size, 1);

  pauseBtn.click();
  assert.equal(pauseBtn.getAttribute("aria-label"), "Play carousel");
  assert.equal(intervals.size, 0);

  carousel.querySelector(".flexbox").children[1].click();
  assert.equal(intervals.size, 0);
  carousel.querySelectorAll(".dot")[1].click();
  assert.equal(intervals.size, 0);

  carousel.dispatch("mouseenter");
  carousel.dispatch("mouseleave");
  assert.equal(intervals.size, 0);

  pauseBtn.click();
  assert.equal(intervals.size, 1);

  const nextArrow = carousel.querySelector(".flexbox").children[1];
  carousel.dispatch("focusin");
  assert.equal(intervals.size, 0);
  carousel.dispatch("focusout", { relatedTarget: nextArrow });
  assert.equal(intervals.size, 0);
  carousel.dispatch("focusout", { relatedTarget: null });
  assert.equal(intervals.size, 1);

  // Pressing Play while focus stays on the pause button resumes autoplay immediately
  pauseBtn.click();
  assert.equal(intervals.size, 0);
  carousel.dispatch("focusin", { target: pauseBtn });
  pauseBtn.click();
  assert.equal(intervals.size, 1);

  for (let i = 0; i < 6; i++) pauseBtn.click();
  assert.equal(intervals.size, 1);
});

test("slider injects pause/play button, pauses on focus/hover, and keeps one timer", () => {
  const { sandbox, slider, intervals } = createDomEnv();
  vm.runInNewContext(fs.readFileSync("library/javascript/components/slider.js", "utf8"), sandbox);

  const pauseBtn = slider.children.find((c) => c.classList.contains("slider-pause"));
  assert.ok(pauseBtn);
  assert.equal(pauseBtn.type, "button");
  assert.equal(pauseBtn.getAttribute("aria-label"), "Pause slider");
  assert.equal(intervals.size, 1);

  slider.dispatch("focusin");
  assert.equal(intervals.size, 0);
  slider.dispatch("focusout", { relatedTarget: pauseBtn });
  assert.equal(intervals.size, 0);
  slider.dispatch("focusout", { relatedTarget: null });
  assert.equal(intervals.size, 1);

  pauseBtn.click();
  assert.equal(pauseBtn.getAttribute("aria-label"), "Play slider");
  slider.querySelector(".right-arrow-container").children[0].click();
  assert.equal(intervals.size, 0);
  slider.dispatch("mouseenter");
  slider.dispatch("mouseleave");
  assert.equal(intervals.size, 0);

  pauseBtn.click();
  assert.equal(intervals.size, 1);
});

test("prefers-reduced-motion stops auto-advance on load and reacts to media changes", () => {
  const { sandbox, carousel, slider, intervals, motionQuery } = createDomEnv({ reducedMotion: true });
vm.runInNewContext(fs.readFileSync("library/javascript/components/carousel.js", "utf8"), sandbox);
vm.runInNewContext(fs.readFileSync("library/javascript/components/slider.js", "utf8"), sandbox);
assert.equal(intervals.size, 0);
  const carouselBtn = carousel.querySelector(".dot-container").children.find((c) => c.classList.contains("carousel-pause"));
  const sliderBtn = slider.children.find((c) => c.classList.contains("slider-pause"));
  assert.equal(carouselBtn.getAttribute("aria-label"), "Play carousel");
  assert.equal(sliderBtn.getAttribute("aria-label"), "Play slider");
  motionQuery.trigger(false);
  assert.equal(carouselBtn.getAttribute("aria-label"), "Pause carousel");
  assert.equal(sliderBtn.getAttribute("aria-label"), "Pause slider");
  assert.equal(intervals.size, 2);
});
test("carousel and slider CSS style pause controls with theme variables", () => {
const carouselCss = fs.readFileSync("library/css/components/carousel.css", "utf8");
const sliderCss = fs.readFileSync("library/css/components/slider.css", "utf8");
assert.match(carouselCss, /.carousel-pause/);
assert.match(carouselCss, /var\(--white\)/);
assert.match(carouselCss, /prefers-reduced-motion:\sreduce/);
assert.match(sliderCss, /.slider-pause/);
assert.match(sliderCss, /var\(--white\)/);
});

test("single-slide carousel does not schedule an idle timer and hover/focus overlap stays paused until both clear", () => {
  const { sandbox, carousel, intervals } = createDomEnv();
  // Remove slides 2 and 3 so only 1 slide remains
  while (carousel.children.length > 1) {
    carousel.removeChild(carousel.children[carousel.children.length - 1]);
  }
  vm.runInNewContext(fs.readFileSync("library/javascript/components/carousel.js", "utf8"), sandbox);
  assert.equal(intervals.size, 0);

  // Overlapping hover + focus on slider keeps timer paused until both leave
  const env2 = createDomEnv();
  vm.runInNewContext(fs.readFileSync("library/javascript/components/slider.js", "utf8"), env2.sandbox);
  assert.equal(env2.intervals.size, 1);
  env2.slider.dispatch("mouseenter");
  env2.slider.dispatch("focusin");
  assert.equal(env2.intervals.size, 0);
  env2.slider.dispatch("mouseleave");
  assert.equal(env2.intervals.size, 0);
  env2.slider.dispatch("focusout", { relatedTarget: null });
  assert.equal(env2.intervals.size, 1);
});
