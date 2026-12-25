import { useEffect, useRef } from 'react';

/**
 * Instant, zero-lag glossy mouse sheen effect (1:1 with pointer, no dot/ring/stars):
 * - Moves a silky glass specular reflection instantly under the mouse cursor.
 * - Dynamically lights up hovered .gloss-card & .gloss-card-gold surfaces at exact pointer coordinates.
 */
export default function MouseGlow() {
  const sheenRef = useRef(null);

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)');
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    if (!finePointer.matches || reducedMotion.matches) return undefined;

    let activeCard = null;
    let visible = false;

    const onMouseMove = (e) => {
      const sheen = sheenRef.current;
      if (sheen) {
        sheen.style.transform = `translate3d(${e.clientX - 220}px, ${e.clientY - 220}px, 0)`;
        if (!visible) {
          visible = true;
          sheen.style.opacity = '1';
        }
      }

      const card = e.target?.closest?.('.gloss-card, .gloss-card-gold');
      if (activeCard && activeCard !== card) {
        activeCard.removeAttribute('data-glow-active');
      }
      if (card) {
        const rect = card.getBoundingClientRect();
        card.style.setProperty('--mx', `${e.clientX - rect.left}px`);
        card.style.setProperty('--my', `${e.clientY - rect.top}px`);
        card.setAttribute('data-glow-active', 'true');
        activeCard = card;
      } else {
        activeCard = null;
      }
    };

    const onMouseLeave = () => {
      visible = false;
      if (sheenRef.current) sheenRef.current.style.opacity = '0';
      if (activeCard) {
        activeCard.removeAttribute('data-glow-active');
        activeCard = null;
      }
    };

    document.addEventListener('mousemove', onMouseMove, { passive: true });
    document.addEventListener('mouseleave', onMouseLeave);

    return () => {
      document.removeEventListener('mousemove', onMouseMove);
      document.removeEventListener('mouseleave', onMouseLeave);
      if (activeCard) activeCard.removeAttribute('data-glow-active');
    };
  }, []);

  return <div ref={sheenRef} aria-hidden="true" className="mouse-gloss-sheen" style={{ opacity: 0 }} />;
}
