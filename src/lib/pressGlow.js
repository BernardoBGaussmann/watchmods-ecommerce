// Golden press glow shared by the buy buttons.
// Triggered by JS so a quick tap keeps the glow for a fixed time,
// no matter how long the button is held.
const GLOW_DURATION = 300;
const timers = new WeakMap();

function prefersReducedMotion() {
  return typeof window !== 'undefined'
    && typeof window.matchMedia === 'function'
    && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/**
 * Shows the golden glow for a fixed time after a click/tap.
 * Repeated clicks restart the timer instead of stacking it.
 * Does nothing (and never waits) with prefers-reduced-motion.
 * @param {HTMLElement|null} element
 */
export function triggerPressGlow(element) {
  if (!element || prefersReducedMotion()) return;
  const previous = timers.get(element);
  if (previous) clearTimeout(previous);
  element.classList.add('press-glow');
  timers.set(element, setTimeout(() => {
    element.classList.remove('press-glow');
    timers.delete(element);
  }, GLOW_DURATION));
}
