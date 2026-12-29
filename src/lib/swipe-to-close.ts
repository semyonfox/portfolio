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
    time: number;
    speed: number;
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
      time: event.timeStamp,
      speed: 0,
    };
    sheet.setPointerCapture(event.pointerId);
  };

  const move = (event: PointerEvent) => {
    if (event.pointerId !== drag?.id) return;
    const moved = Math.max(0, event.clientY - drag.from);
    const elapsed = event.timeStamp - drag.time;
    if (elapsed > 0) drag.speed = (moved - drag.moved) / elapsed;
    drag.moved = moved;
    drag.time = event.timeStamp;
    sheet.style.transform = `translateY(${moved}px)`;
  };

  const end = (event: PointerEvent) => {
    if (event.pointerId !== drag?.id) return;
    const { moved, speed, time } = drag;
    drag = null;
    sheet.style.transform = '';
    if (!moved) return;
    const flicked = moved > 24 && speed > 0.5 && event.timeStamp - time < 80;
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

  sheet.addEventListener('pointerdown', start);
  sheet.addEventListener('pointermove', move);
  sheet.addEventListener('pointerup', end);
  sheet.addEventListener('pointercancel', end);
  return () => {
    sheet.removeEventListener('pointerdown', start);
    sheet.removeEventListener('pointermove', move);
    sheet.removeEventListener('pointerup', end);
    sheet.removeEventListener('pointercancel', end);
  };
}
