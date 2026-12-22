import React, { useRef, useState } from 'react';

interface InteractiveCardProps {
  children: React.ReactNode;
  onClick?: () => void;
  onMouseEnter?: () => void;
  onMouseLeave?: () => void;
  className?: string;
  style?: React.CSSProperties;
  accentBorder?: string;
  tiltMax?: number;
}

/**
 * Tactile glass card with:
 * - Mouse-tracking warm champagne-brass spotlight (surface + border sheen)
 * - Subtle 3D magnetic tilt on desktop pointers
 * - Emits 'vt:pulse' ripple to the living <AmbientCanvas /> on press
 * - Clean spring press on touch phones (zero hover glitches)
 */
export const InteractiveCard: React.FC<InteractiveCardProps> = ({
  children,
  onClick,
  onMouseEnter,
  onMouseLeave,
  className = '',
  style,
  accentBorder,
  tiltMax = 5,
}) => {
  const ref = useRef<HTMLButtonElement | null>(null);
  const [hovered, setHovered] = useState(false);

  const handlePointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (e.pointerType !== 'mouse' || !ref.current) return;
    const rect = ref.current.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width;
    const py = (e.clientY - rect.top) / rect.height;
    const rx = (0.5 - py) * tiltMax * 2;
    const ry = (px - 0.5) * tiltMax * 2;

    ref.current.style.setProperty('--mx', `${(px * 100).toFixed(1)}%`);
    ref.current.style.setProperty('--my', `${(py * 100).toFixed(1)}%`);
    ref.current.style.transform = `perspective(720px) rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg) translateY(-2px)`;
  };

  const handleEnter = () => {
    setHovered(true);
    onMouseEnter?.();
  };

  const handleLeave = () => {
    setHovered(false);
    if (ref.current) {
      ref.current.style.transform = '';
      ref.current.style.setProperty('--mx', '50%');
      ref.current.style.setProperty('--my', '0%');
    }
    onMouseLeave?.();
  };

  const handleClick = (e: React.MouseEvent<HTMLButtonElement>) => {
    if (typeof window !== 'undefined') {
      const rect = ref.current?.getBoundingClientRect();
      const x = e.clientX || (rect ? rect.left + rect.width / 2 : window.innerWidth / 2);
      const y = e.clientY || (rect ? rect.top + rect.height / 2 : window.innerHeight / 2);
      window.dispatchEvent(new CustomEvent('vt:pulse', { detail: { x, y, strong: true } }));
    }
    onClick?.();
  };

  return (
    <button
      ref={ref}
      type="button"
      onClick={handleClick}
      onPointerMove={handlePointerMove}
      onMouseEnter={handleEnter}
      onMouseLeave={handleLeave}
      className={`vt-interactive-card group relative overflow-hidden cursor-pointer ${className}`}
      style={{
        ...style,
        borderColor: hovered && accentBorder ? accentBorder : style?.borderColor,
      }}
    >
      {/* Dynamic brass radial spotlight following the pointer */}
      <span
        aria-hidden="true"
        className="vt-card-spotlight pointer-events-none absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-300"
      />
      {/* Whisper-thin top brass sheen line on hover */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-4 top-0 h-px opacity-0 group-hover:opacity-100 transition-opacity duration-300"
        style={{
          background:
            'linear-gradient(90deg, transparent, var(--vt-brass), transparent)',
        }}
      />
      <div className="relative z-10 w-full h-full flex flex-col justify-between">
        {children}
      </div>
    </button>
  );
};
