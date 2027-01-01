// Касания кнопок. Safari на айфоне не присылает click, если второй палец держит джойстик или палец чуть сдвинулся,
// поэтому нажатие определяем сами. Мышь и клавиатура работают как обычно.
const SLOP = 16; let held = 0, after = null;
// Перерисовку окна откладываем, пока палец на кнопке: иначе кнопка исчезнет прямо под ним.
export const whenFree = (f) => { if (held) after = f; else f(); };
export function initTap(doc = document) {
  doc.addEventListener('touchstart', (e) => {
    const b = e.target.closest?.('button'); if (!b || b.classList.contains('sk')) return; // умения срабатывают сами по pointerdown
    if (b.closest('#menuBtns')) { e.preventDefault(); b.click(); return; }
    const t = e.changedTouches[0], el = e.target, box = b.closest('#body,#screen'), top = box?.scrollTop; let ok = true; held++; b.classList.add('press');
    const mine = (ev) => [...ev.changedTouches].find((q) => q.identifier === t.identifier), far = (q) => Math.hypot(q.clientX - t.clientX, q.clientY - t.clientY) > SLOP || box && box.scrollTop !== top;
    const move = (ev) => { const q = mine(ev); if (q && ok && far(q)) { ok = false; b.classList.remove('press'); } };
    const end = (ev) => {
      const q = mine(ev); if (!q) return; for (const [n, f] of [['touchmove', move], ['touchend', end], ['touchcancel', end]]) el.removeEventListener(n, f);
      held--; b.classList.remove('press'); const tap = ev.type === 'touchend' && ok && !far(q);
      if (ev.cancelable && ev.type === 'touchend') ev.preventDefault(); // без второго, родного click
      if (tap) b.click(); if (!held && after) { const f = after; after = null; f(); }
    };
    el.addEventListener('touchmove', move, { passive: true }); el.addEventListener('touchend', end, { passive: false }); el.addEventListener('touchcancel', end);
  }, { passive: false });
}
