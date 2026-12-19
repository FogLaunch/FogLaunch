import Lenis from 'lenis';
import { isReducedMotion } from './protocol.js';

let lenisInstance = null;

export function initCinemaScroll() {
  if (typeof window === 'undefined' || lenisInstance || isReducedMotion()) return () => {};
  const lenis = new Lenis({
    lerp: 0.085,
    smoothWheel: true,
    wheelMultiplier: 0.95,
    autoRaf: false,
  });
  lenisInstance = lenis;

  let rafId = 0;
  let idleFrames = 0;

  const tick = (time) => {
    rafId = 0;
    lenis.raf(time);
    const moving = Math.abs(lenis.velocity) > 0.02 || lenis.isScrolling;
    if (moving) {
      idleFrames = 0;
      rafId = window.requestAnimationFrame(tick);
    } else if (idleFrames < 6) {
      idleFrames += 1;
      rafId = window.requestAnimationFrame(tick);
    }
  };

  const wake = () => {
    idleFrames = 0;
    if (!rafId) rafId = window.requestAnimationFrame(tick);
  };

  window.addEventListener('wheel', wake, { passive: true });
  window.addEventListener('touchmove', wake, { passive: true });
  window.addEventListener('keydown', wake, { passive: true });

  return () => {
    window.removeEventListener('wheel', wake);
    window.removeEventListener('touchmove', wake);
    window.removeEventListener('keydown', wake);
    if (rafId) window.cancelAnimationFrame(rafId);
    lenis.destroy();
    lenisInstance = null;
  };
}
