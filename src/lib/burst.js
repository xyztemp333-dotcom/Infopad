const COLORS = ['#0a66e8', '#f5a623', '#e8467c', '#34a853', '#a259e6', '#fff27a'];

/** A small confetti pop at a point on screen. */
export function burst(x, y, n) {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  for (let i = 0; i < n; i++) {
    const bit = document.createElement('i');
    const angle = Math.random() * Math.PI * 2;
    const dist = 30 + Math.random() * 60;
    bit.className = 'bit';
    bit.style.cssText = `left:${x}px;top:${y}px;background:${COLORS[i % COLORS.length]};--x:${Math.cos(angle) * dist}px;--y:${Math.sin(angle) * dist - 20}px;--r:${Math.random() * 360}deg`;
    document.body.appendChild(bit);
    setTimeout(() => bit.remove(), 900);
  }
}

export function burstAt(el, n) {
  if (!el) return;
  const r = el.getBoundingClientRect();
  burst(r.left + r.width / 2, r.top + r.height / 2, n);
}
