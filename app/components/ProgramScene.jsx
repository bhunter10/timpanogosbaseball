'use client';

import { useEffect } from 'react';

const DESCRIPTIONS = [
  'Showing up early, staying late, and choosing the harder rep before anyone else is watching.',
  'Every inning is built on trust, energy, and doing the small things for the guy beside you.',
  'We stay steady under pressure, compete pitch to pitch, and keep pushing when the game gets uncomfortable.',
  'When the work comes all the way home, the standard is to finish strong and represent the program the right way.'
];

export default function ProgramScene() {
  useEffect(() => {
    const host = document.getElementById('program-scene');
    if (!host) return;
    const section = host.closest('section');
    const play = section.querySelector('#program-play');
    const replay = section.querySelector('#program-replay');
    const status = section.querySelector('#program-scene-status');
    const description = section.querySelector('#program-value-description');
    const buttons = [...section.querySelectorAll('[data-program-base]')];
    let disposed = false;
    let loading = false;
    let ready = false;
    let cleanup;
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    section.dataset.scrollDriven = String(!motion.matches);
    replay.disabled = true;
    const selectValue = buttons.map((button, index) => {
      const handler = () => {
        description.textContent = DESCRIPTIONS[index];
        buttons.forEach((item, i) => item.setAttribute('aria-pressed', String(i === index)));
      };
      button.addEventListener('click', handler);
      return () => button.removeEventListener('click', handler);
    });
    // Reserve the longest description so switching tabs never moves the scene or tabs.
    let measuredWidth = 0;
    function reserveDescriptionSpace() {
      const width = description.getBoundingClientRect().width;
      if (!width || width === measuredWidth) return;
      measuredWidth = width;
      const measure = description.cloneNode(false);
      measure.removeAttribute('id');
      measure.removeAttribute('aria-live');
      measure.setAttribute('aria-hidden', 'true');
      Object.assign(measure.style, {
        position: 'absolute', visibility: 'hidden', pointerEvents: 'none',
        width: width + 'px', maxWidth: 'none', minHeight: '0', height: 'auto', margin: '0'
      });
      description.parentElement.appendChild(measure);
      let height = 0;
      DESCRIPTIONS.forEach(text => {
        measure.textContent = text;
        height = Math.max(height, measure.getBoundingClientRect().height);
      });
      measure.remove();
      description.style.minHeight = Math.ceil(height) + 'px';
    }
    const textResize = new ResizeObserver(reserveDescriptionSpace);
    textResize.observe(description);
    reserveDescriptionSpace();
    document.fonts?.ready.then(() => {
      if (disposed) return;
      measuredWidth = 0;
      reserveDescriptionSpace();
    });
    async function start() {
      if (ready || loading) return;
      loading = true;
      play.disabled = true;
      play.textContent = 'Loading 3D…';
      status.hidden = false;
      status.textContent = 'Preparing the diamond…';
      try {
        const { createProgramScene } = await import('../lib/program-scene');
        if (disposed) return;
        cleanup = createProgramScene(host, { scrollDriven: !motion.matches });
        ready = true;
        play.removeEventListener('click', start);
        // Scene setup disables controls itself if WebGL is unsupported.
        if (host.querySelector('canvas')) play.disabled = replay.disabled = false;
        else section.dataset.scrollDriven = 'false';
      } catch (error) {
        console.error('Program scene:', error);
        if (!disposed) {
          section.dataset.scrollDriven = 'false';
          status.textContent = 'The 3D view could not load. You can retry, or explore our four values below.';
          play.textContent = 'Retry 3D view';
          play.disabled = false;
        }
      } finally {
        loading = false;
      }
    }
    // Load near the section, without downloading Three.js during initial page load.
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      observer.disconnect();
      start();
    }, { rootMargin: '300px' });
    observer.observe(section);
    play.addEventListener('click', start);
    return () => {
      disposed = true;
      observer.disconnect();
      textResize.disconnect();
      play.removeEventListener('click', start);
      selectValue.forEach(remove => remove());
      cleanup?.();
    };
  }, []);
  return null;
}
