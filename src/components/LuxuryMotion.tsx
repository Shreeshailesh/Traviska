import React, { useEffect, useRef, useState } from "react";
import "../styles/luxury-motion.css";

interface PageTransitionProps {
  routeKey: string;
  enabled: boolean;
  children: React.ReactNode;
}

/**
 * Wraps public pages in a 3D dual-shutter opening curtain on every route navigation,
 * a 3D perspective stage entrance, and a GPU-composited top reading progress hairline
 * (never applied to Admin/Staff portals).
 */
export const PageTransition: React.FC<PageTransitionProps> = ({
  routeKey,
  enabled,
  children,
}) => {
  const progressRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!enabled) return;
    let rafId: number | null = null;

    const updateBar = () => {
      rafId = null;
      const bar = progressRef.current;
      if (!bar) return;
      const maxScroll = document.documentElement.scrollHeight - window.innerHeight;
      const ratio = maxScroll > 0 ? Math.min(1, Math.max(0, window.scrollY / maxScroll)) : 0;
      bar.style.transform = `scaleX(${ratio})`;
    };

    const onScroll = () => {
      if (rafId === null) rafId = requestAnimationFrame(updateBar);
    };

    updateBar();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll, { passive: true });
    return () => {
      if (rafId !== null) cancelAnimationFrame(rafId);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, [enabled, routeKey]);

  const [showCurtain, setShowCurtain] = useState(true);

  useEffect(() => {
    if (!enabled) return;
    const t = setTimeout(() => setShowCurtain(false), 1450);
    return () => clearTimeout(t);
  }, [enabled]);

  if (!enabled) {
    return <>{children}</>;
  }

  return (
    <>
      {showCurtain && (
        <div className="lx-intro-curtain" aria-hidden="true">
          <div className="lx-intro-curtain-brand">TRAVISKA</div>
          <div className="lx-intro-curtain-sub">Travel • Explore • Experience</div>
        </div>
      )}
      <div ref={progressRef} className="lx-scroll-progress" aria-hidden="true" />
      <div key={routeKey} className="lx-page-enter">
        {children}
      </div>
    </>
  );
};

interface ScrollRevealProps {
  children: React.ReactNode;
  className?: string;
  delayMs?: number;
  style?: React.CSSProperties;
}

/**
 * Reveals content once on viewport entry using IntersectionObserver
 * with the weighted luxury deceleration curve (cubic-bezier(0.22, 1, 0.36, 1)).
 */
export const ScrollReveal: React.FC<ScrollRevealProps> = ({
  children,
  className = "",
  delayMs = 0,
  style,
}) => {
  const ref = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (prefersReduced) {
      setVisible(true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setVisible(true);
            observer.unobserve(entry.target);
          }
        }
      },
      { threshold: 0.08, rootMargin: "0px 0px -20px 0px" }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={ref}
      className={`lx-reveal ${visible ? "is-visible" : ""} ${className}`.trim()}
      style={{
        transitionDelay: delayMs > 0 ? `${delayMs}ms` : undefined,
        ...style,
      }}
    >
      {children}
    </div>
  );
};

interface TiltCardProps extends React.HTMLAttributes<HTMLDivElement> {
  children: React.ReactNode;
  maxTiltDeg?: number;
}

/**
 * Pointer-tracked 3D perspective tilt card with dynamic specular glare spotlight;
 * automatically disabled on touch screens and reduced-motion preferences.
 */
export const TiltCard: React.FC<TiltCardProps> = ({
  children,
  className = "",
  maxTiltDeg = 4.5,
  style,
  ...rest
}) => {
  const cardRef = useRef<HTMLDivElement>(null);

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    rest.onMouseMove?.(e);
    const el = cardRef.current;
    if (!el) return;
    if (window.matchMedia?.("(pointer: coarse), (prefers-reduced-motion: reduce)").matches) return;
    const rect = el.getBoundingClientRect();
    const px = (e.clientX - rect.left) / Math.max(1, rect.width);
    const py = (e.clientY - rect.top) / Math.max(1, rect.height);
    const x = px - 0.5;
    const y = py - 0.5;
    const rotateX = (-y * maxTiltDeg * 2).toFixed(2);
    const rotateY = (x * maxTiltDeg * 2).toFixed(2);
    el.style.transform = `perspective(1100px) rotateX(${rotateX}deg) rotateY(${rotateY}deg) translate3d(0, -6px, 10px)`;
    el.style.setProperty("--lx-glare-x", `${(px * 100).toFixed(1)}%`);
    el.style.setProperty("--lx-glare-y", `${(py * 100).toFixed(1)}%`);
    el.style.setProperty("--lx-glare-opacity", "1");
  };

  const handleMouseLeave = (e: React.MouseEvent<HTMLDivElement>) => {
    rest.onMouseLeave?.(e);
    const el = cardRef.current;
    if (!el) return;
    el.style.transform = "";
    el.style.setProperty("--lx-glare-opacity", "0");
  };

  return (
    <div
      ref={cardRef}
      className={`lx-tilt-card ${className}`.trim()}
      style={style}
      {...rest}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
    >
      {children}
    </div>
  );
};

interface MagneticButtonProps {
  children: React.ReactNode;
  className?: string;
  strength?: number;
}

/**
 * 3D magnetic wrapper for primary CTAs — subtly pulls toward the cursor in 3D space.
 */
export const MagneticButton: React.FC<MagneticButtonProps> = ({
  children,
  className = "",
  strength = 10,
}) => {
  const wrapRef = useRef<HTMLDivElement>(null);

  const handleMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const el = wrapRef.current;
    if (!el) return;
    if (window.matchMedia?.("(pointer: coarse), (prefers-reduced-motion: reduce)").matches) return;
    const rect = el.getBoundingClientRect();
    const dx = ((e.clientX - rect.left) / rect.width - 0.5) * strength;
    const dy = ((e.clientY - rect.top) / rect.height - 0.5) * strength;
    el.style.transform = `perspective(700px) translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 6px)`;
  };

  const handleLeave = () => {
    const el = wrapRef.current;
    if (el) el.style.transform = "";
  };

  return (
    <div
      ref={wrapRef}
      className={`lx-magnetic-wrap ${className}`.trim()}
      onMouseMove={handleMove}
      onMouseLeave={handleLeave}
    >
      {children}
    </div>
  );
};

interface TaglineRevealProps {
  eyebrow?: string;
  text: string;
  accentWords?: string[];
}

/**
 * B11 Tagline Reveal Section:
 * Words start at muted 26% opacity and light up sequentially in reading order
 * as the section scrolls through the viewport (throttled via requestAnimationFrame).
 */
export const TaglineReveal: React.FC<TaglineRevealProps> = ({
  eyebrow = "Our Philosophy",
  text,
  accentWords = [],
}) => {
  const sectionRef = useRef<HTMLElement>(null);
  const words = text.trim().split(/\s+/);
  const [litCount, setLitCount] = useState<number>(0);

  useEffect(() => {
    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (prefersReduced) {
      setLitCount(words.length);
      return;
    }

    let rafId: number | null = null;

    const updateProgress = () => {
      rafId = null;
      const el = sectionRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const vh = window.innerHeight || 800;
      const start = vh * 0.88;
      const end = vh * 0.25;
      const raw = (start - rect.top) / Math.max(1, start - end);
      const clamped = Math.max(0, Math.min(1, raw));
      setLitCount(Math.round(clamped * words.length));
    };

    const onScroll = () => {
      if (rafId === null) {
        rafId = requestAnimationFrame(updateProgress);
      }
    };

    updateProgress();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll, { passive: true });

    return () => {
      if (rafId !== null) cancelAnimationFrame(rafId);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, [words.length]);

  const accentSet = new Set(accentWords.map((w) => w.toLowerCase()));

  return (
    <section
      ref={sectionRef}
      className="lx-tagline-band"
      aria-label={eyebrow}
    >
      <div className="lx-tagline-inner">
        <p className="lx-tagline-eyebrow">{eyebrow}</p>
        <h2 className="lx-tagline-copy">
          {words.map((word, idx) => {
            const clean = word.replace(/[^a-zA-Z]/g, "").toLowerCase();
            const isLit = idx < litCount;
            const isAccent = accentSet.has(clean);
            return (
              <span
                key={`${word}-${idx}`}
                className={`lx-tagline-word ${isLit ? "lit" : ""} ${
                  isAccent ? "accent" : ""
                }`.trim()}
              >
                {word}
              </span>
            );
          })}
        </h2>
      </div>
    </section>
  );
};
