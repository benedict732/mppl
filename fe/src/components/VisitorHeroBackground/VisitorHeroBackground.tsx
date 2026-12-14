import React, { useEffect, useRef, useState } from 'react';

export type HeroGlowColor = 'gold' | 'cyan' | 'white';

interface VisitorHeroBackgroundProps {
  children: React.ReactNode;
  imageUrl?: string;
  glowColor?: HeroGlowColor;
  className?: string;
}

const GLOW_PALETTES: Record<
  HeroGlowColor,
  { trail3: string; trail2: string; trail1: string; main: string }
> = {
  gold: {
    trail3: 'radial-gradient(circle, rgba(253, 224, 71, 0.55) 0%, transparent 75%)',
    trail2: 'radial-gradient(circle, rgba(253, 224, 71, 0.68) 0%, transparent 75%)',
    trail1:
      'radial-gradient(circle, rgba(254, 240, 138, 0.80) 0%, rgba(250, 204, 21, 0.35) 55%, transparent 75%)',
    main:
      'radial-gradient(circle, rgba(254, 249, 195, 0.95) 0%, rgba(253, 224, 71, 0.55) 45%, transparent 75%)',
  },
  cyan: {
    trail3: 'radial-gradient(circle, rgba(56, 189, 248, 0.30) 0%, transparent 75%)',
    trail2: 'radial-gradient(circle, rgba(56, 189, 248, 0.38) 0%, transparent 75%)',
    trail1:
      'radial-gradient(circle, rgba(56, 189, 248, 0.45) 0%, rgba(14, 165, 233, 0.14) 55%, transparent 75%)',
    main:
      'radial-gradient(circle, rgba(125, 211, 252, 0.55) 0%, rgba(56, 189, 248, 0.18) 50%, transparent 75%)',
  },
  white: {
    trail3: 'radial-gradient(circle, rgba(255, 255, 255, 0.28) 0%, transparent 75%)',
    trail2: 'radial-gradient(circle, rgba(255, 255, 255, 0.34) 0%, transparent 75%)',
    trail1:
      'radial-gradient(circle, rgba(255, 255, 255, 0.4) 0%, rgba(255, 255, 255, 0.1) 55%, transparent 75%)',
    main:
      'radial-gradient(circle, rgba(255, 255, 255, 0.5) 0%, rgba(255, 255, 255, 0.15) 50%, transparent 75%)',
  },
};

export const VisitorHeroBackground: React.FC<VisitorHeroBackgroundProps> = ({
  children,
  imageUrl = '/images/gedung-ukdlsm.jpeg',
  glowColor = 'gold',
  className = 'pt-24 lg:pt-16',
}) => {
  const [isCursorInside, setIsCursorInside] = useState(false);

  const glowMainRef = useRef<HTMLDivElement | null>(null);
  const glowTrail1Ref = useRef<HTMLDivElement | null>(null);
  const glowTrail2Ref = useRef<HTMLDivElement | null>(null);
  const glowTrail3Ref = useRef<HTMLDivElement | null>(null);

  const targetPos = useRef({ x: 0, y: 0 });
  const posMain = useRef({ x: 0, y: 0 });
  const posTrail1 = useRef({ x: 0, y: 0 });
  const posTrail2 = useRef({ x: 0, y: 0 });
  const posTrail3 = useRef({ x: 0, y: 0 });

  useEffect(() => {
    let animationFrameId: number;

    const animateGlow = () => {
      posMain.current.x += (targetPos.current.x - posMain.current.x) * 0.14;
      posMain.current.y += (targetPos.current.y - posMain.current.y) * 0.14;

      posTrail1.current.x += (posMain.current.x - posTrail1.current.x) * 0.16;
      posTrail1.current.y += (posMain.current.y - posTrail1.current.y) * 0.16;

      posTrail2.current.x += (posTrail1.current.x - posTrail2.current.x) * 0.16;
      posTrail2.current.y += (posTrail1.current.y - posTrail2.current.y) * 0.16;

      posTrail3.current.x += (posTrail2.current.x - posTrail3.current.x) * 0.16;
      posTrail3.current.y += (posTrail2.current.y - posTrail3.current.y) * 0.16;

      if (glowMainRef.current) {
        glowMainRef.current.style.transform = `translate3d(${posMain.current.x - 40}px, ${posMain.current.y - 40}px, 0)`;
      }
      if (glowTrail1Ref.current) {
        glowTrail1Ref.current.style.transform = `translate3d(${posTrail1.current.x - 30}px, ${posTrail1.current.y - 30}px, 0)`;
      }
      if (glowTrail2Ref.current) {
        glowTrail2Ref.current.style.transform = `translate3d(${posTrail2.current.x - 22}px, ${posTrail2.current.y - 22}px, 0)`;
      }
      if (glowTrail3Ref.current) {
        glowTrail3Ref.current.style.transform = `translate3d(${posTrail3.current.x - 14}px, ${posTrail3.current.y - 14}px, 0)`;
      }

      animationFrameId = requestAnimationFrame(animateGlow);
    };

    animationFrameId = requestAnimationFrame(animateGlow);
    return () => cancelAnimationFrame(animationFrameId);
  }, []);

  const handleHeroMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    if (!isCursorInside) {
      posMain.current = { x, y };
      posTrail1.current = { x, y };
      posTrail2.current = { x, y };
      posTrail3.current = { x, y };
      setIsCursorInside(true);
    }
    targetPos.current = { x, y };
  };

  const handleHeroMouseLeave = () => {
    setIsCursorInside(false);
  };

  const palette = GLOW_PALETTES[glowColor];

  return (
    <div
      onMouseMove={handleHeroMouseMove}
      onMouseLeave={handleHeroMouseLeave}
      className={`relative overflow-hidden bg-neutral-900 text-white ${className}`}
    >
      <style>{`
        @keyframes heroCampusFloat {
          0% {
            transform: scale(1.03) translate3d(0%, 0%, 0);
          }
          50% {
            transform: scale(1.11) translate3d(-1.6%, -1%, 0);
          }
          100% {
            transform: scale(1.03) translate3d(0%, 0%, 0);
          }
        }
        .animate-hero-campus {
          animation: heroCampusFloat 22s ease-in-out infinite;
          will-change: transform;
        }
        @media (prefers-reduced-motion: reduce) {
          .animate-hero-campus {
            animation: none;
          }
        }
      `}</style>

      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <div
          className="absolute inset-0 bg-cover bg-center bg-no-repeat animate-hero-campus"
          style={{ backgroundImage: `url('${imageUrl}')` }}
        />

        <div
          ref={glowTrail3Ref}
          className="absolute top-0 left-0 z-[1] w-[28px] h-[28px] rounded-full blur-sm mix-blend-screen transition-opacity duration-500 will-change-transform"
          style={{
            opacity: isCursorInside ? 1 : 0,
            background: palette.trail3,
          }}
        />
        <div
          ref={glowTrail2Ref}
          className="absolute top-0 left-0 z-[1] w-[44px] h-[44px] rounded-full blur-sm mix-blend-screen transition-opacity duration-500 will-change-transform"
          style={{
            opacity: isCursorInside ? 1 : 0,
            background: palette.trail2,
          }}
        />
        <div
          ref={glowTrail1Ref}
          className="absolute top-0 left-0 z-[1] w-[60px] h-[60px] rounded-full blur-md mix-blend-screen transition-opacity duration-500 will-change-transform"
          style={{
            opacity: isCursorInside ? 1 : 0,
            background: palette.trail1,
          }}
        />
        <div
          ref={glowMainRef}
          className="absolute top-0 left-0 z-[1] w-[80px] h-[80px] rounded-full blur-md mix-blend-screen transition-opacity duration-500 will-change-transform"
          style={{
            opacity: isCursorInside ? 1 : 0,
            background: palette.main,
          }}
        />
      </div>

      {children}
    </div>
  );
};

export default VisitorHeroBackground;