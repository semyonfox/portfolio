// a bar only drags while the css gives it touch-action: none, so the css says where this is on
export function swipeToClose(
  sheet: HTMLElement,
  bar: string,
  close: () => void,
): () => void {
  let drag: {
    id: number;
    from: number;
    moved: number;
    trail: { moved: number; time: number }[];
  } | null = null;
  const reducedMotion = () =>
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const start = (event: PointerEvent) => {
    const target = event.target;
    if (drag || event.pointerType === 'mouse' || !(target instanceof Element))
      return;
    const held = target.closest(bar);
    if (!held || target.closest('button, a, input, select, textarea')) return;
    if (getComputedStyle(held).touchAction !== 'none') return;
    drag = {
      id: event.pointerId,
      from: event.clientY,
      moved: 0,
      trail: [{ moved: 0, time: event.timeStamp }],
    };
    sheet.setPointerCapture(event.pointerId);
  };

  const move = (event: PointerEvent) => {
    if (event.pointerId !== drag?.id) return;
    drag.moved = Math.max(0, event.clientY - drag.from);
    drag.trail.push({ moved: drag.moved, time: event.timeStamp });
    sheet.style.transform = `translateY(${drag.moved}px)`;
  };

  const end = (event: PointerEvent) => {
    if (event.pointerId !== drag?.id) return;
    const { moved, trail } = drag;
    drag = null;
    sheet.style.transform = '';
    if (!moved) return;
    const before =
      trail.filter((point) => event.timeStamp - point.time >= 100).at(-1) ??
      trail[0];
    const flicked =
      before !== undefined &&
      moved > 24 &&
      moved - before.moved > 0.3 * (event.timeStamp - before.time);
    const closing =
      event.type === 'pointerup' &&
      (flicked || moved > Math.min(120, sheet.offsetHeight * 0.3));
    const from = { transform: `translateY(${moved}px)` };
    if (reducedMotion()) {
      if (closing) close();
    } else if (closing) {
      const below = window.innerHeight - sheet.getBoundingClientRect().top;
      const leaving = sheet.animate(
        [from, { transform: `translateY(${below}px)` }],
        { duration: 160, easing: 'ease-in', fill: 'forwards' },
      );
      leaving.onfinish = () => {
        close();
        // a sheet that refused to close comes back
        requestAnimationFrame(() =>
          requestAnimationFrame(() => leaving.cancel()),
        );
      };
    } else {
      sheet.animate([from, { transform: 'none' }], {
        duration: 180,
        easing: 'ease-out',
      });
    }
  };

  // without this chrome sees a flick here as a scroll it wasn't allowed, and drops the next tap
  const hold = (event: TouchEvent) => {
    if (drag) event.preventDefault();
  };

  sheet.addEventListener('pointerdown', start);
  sheet.addEventListener('pointermove', move);
  sheet.addEventListener('pointerup', end);
  sheet.addEventListener('pointercancel', end);
  sheet.addEventListener('touchmove', hold, { passive: false });
  return () => {
    sheet.removeEventListener('pointerdown', start);
    sheet.removeEventListener('pointermove', move);
    sheet.removeEventListener('pointerup', end);
    sheet.removeEventListener('pointercancel', end);
    sheet.removeEventListener('touchmove', hold);
  };
}
