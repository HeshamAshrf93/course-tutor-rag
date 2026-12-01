import { useEffect, useRef } from "react";
import { voice } from "../lib/voice.js";

/**
 * The tutor (placeholder photo until Hesham's own photos/video arrive).
 * A soft ring pulses with the loudness of the fixed phrases recorded in Hesham's cloned voice.
 */
export default function Avatar() {
  const ring = useRef(null);
  useEffect(() => {
    let raf, smooth = 0;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const tick = () => {
      smooth += (voice.level() - smooth) * 0.35;
      if (ring.current) {
        ring.current.style.transform = reduced ? "none" : `scale(${1 + smooth * 0.12})`;
        ring.current.style.opacity = String(0.25 + smooth * 0.75);
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);
  return (
    <div className="avatar">
      <span ref={ring} className="avatar-ring" aria-hidden="true" />
      <img src="/img/tutor.webp" alt="Mo3ed" width="160" height="160" />
    </div>
  );
}
