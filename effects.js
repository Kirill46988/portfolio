(() => {
  "use strict";
  const field = document.querySelector(".field");
  const svg = field?.querySelector("svg");
  const hero = document.querySelector(".hero");
  if (!field || !svg || !hero) return;
  const reduce = matchMedia("(prefers-reduced-motion: reduce)");
  const fine = matchMedia("(pointer: fine)");
  const flowers = Array.from(svg.querySelectorAll(".flower"), element => {
    const m = element.getAttribute("transform")?.match(/translate\(([\d.-]+)\s+([\d.-]+)\)/);
    return m ? { element, x: +m[1], y: +m[2] } : null;
  }).filter(Boolean);
  let geometry, pointer = null, lit = new Set(), frame = 0;
  let scrollDirty = true, measureDirty = true, lastPaint = 0;
  function measure() {
    const rect = field.getBoundingClientRect();
    const heroRect = hero.getBoundingClientRect();
    const matrix = svg.getScreenCTM();
    geometry = {
      left: rect.left, top: rect.top + scrollY, right: rect.right,
      height: rect.height, heroTop: heroRect.top + scrollY,
      heroHeight: Math.max(1, heroRect.height), scroll: scrollY,
      inverse: matrix?.inverse(), scale: matrix ? Math.hypot(matrix.a, matrix.b) : 1
    };
  }
  function smooth(t) { t = Math.max(0, Math.min(1, t)); return t*t*(3-2*t); }
  function clearLight() {
    for (const el of lit) { el.classList.remove("is-lit"); el.style.removeProperty("--bloom-scale"); }
    lit.clear();
    field.style.setProperty("--spot-opacity", "0");
  }
  function paint(time) {
    frame = 0;
    if (measureDirty) { measure(); measureDirty = false; scrollDirty = true; }
    if (!geometry) return;
    if (scrollDirty) {
      const progress = (scrollY - geometry.heroTop) / geometry.heroHeight;
      const fade = reduce.matches ? 1 : 1 - smooth((progress - .04) / .84);
      field.style.setProperty("--scroll-opacity", fade.toFixed(3));
      scrollDirty = false;
    }
    if (!pointer || !fine.matches || reduce.matches || !geometry.inverse) { clearLight(); return; }
    if (time - lastPaint < 32) { schedule(); return; }
    lastPaint = time;
    const top = geometry.top - scrollY;
    if (pointer.x < geometry.left || pointer.x > geometry.right ||
        pointer.y < top || pointer.y > top + geometry.height) { clearLight(); return; }
    const point = new DOMPoint(pointer.x, pointer.y + scrollY - geometry.scroll).matrixTransform(geometry.inverse);
    const nearby = [];
    for (const flower of flowers) {
      const distance = Math.hypot(flower.x - point.x, flower.y - point.y) * geometry.scale;
      if (distance < 90) nearby.push({ ...flower, distance });
    }
    nearby.sort((a,b) => a.distance - b.distance);
    const next = new Set();
    for (const flower of nearby.slice(0, 6)) {
      next.add(flower.element);
      flower.element.classList.add("is-lit");
      flower.element.style.setProperty("--bloom-scale", (1 + .28 * (1 - smooth(flower.distance / 90))).toFixed(2));
    }
    for (const el of lit) if (!next.has(el)) { el.classList.remove("is-lit"); el.style.removeProperty("--bloom-scale"); }
    lit = next;
    field.style.setProperty("--pointer-x", (pointer.x - geometry.left) + "px");
    field.style.setProperty("--pointer-y", (pointer.y - top) + "px");
    field.style.setProperty("--spot-opacity", ".65");
  }
  function schedule() { if (!frame) frame = requestAnimationFrame(paint); }
  if (fine.matches) document.addEventListener("pointermove", e => {
    if (e.pointerType !== "mouse") return;
    pointer = {x:e.clientX, y:e.clientY}; schedule();
  }, {passive:true});
  function leave() { pointer = null; schedule(); }
  document.documentElement.addEventListener("pointerleave", leave);
  window.addEventListener("blur", leave);
  window.addEventListener("scroll", () => { pointer = null; scrollDirty = true; schedule(); }, {passive:true});
  window.addEventListener("resize", () => { measureDirty = true; schedule(); }, {passive:true});
  reduce.addEventListener("change", () => { pointer = null; scrollDirty = true; schedule(); });
  schedule();
})();
