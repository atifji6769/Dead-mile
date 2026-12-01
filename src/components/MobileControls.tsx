import React, { useRef, useState } from 'react';
import { Camera, Crosshair, RotateCw, ShieldAlert } from 'lucide-react';
import type { VirtualInputState } from '../game/engine/DeadMileEngine';

interface MobileControlsProps {
  inVehicle: boolean;
  hasInteraction: boolean;
  onVirtualInput: (patch: Partial<VirtualInputState>) => void;
  onInteract: () => void;
  onReload: () => void;
  onToggleCamera: () => void;
}

export const MobileControls: React.FC<MobileControlsProps> = ({
  inVehicle,
  hasInteraction,
  onVirtualInput,
  onInteract,
  onReload,
  onToggleCamera,
}) => {
  const padRef = useRef<HTMLDivElement>(null);
  const [knob, setKnob] = useState({ x: 0, y: 0 });

  const updateStick = (clientX: number, clientY: number) => {
    const el = padRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const maxR = rect.width * 0.4;
    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > maxR) {
      dx = (dx / dist) * maxR;
      dy = (dy / dist) * maxR;
    }
    setKnob({ x: dx, y: dy });
    onVirtualInput({
      moveX: dx / maxR,
      moveY: -dy / maxR,
      sprinting: dist > maxR * 0.85,
    });
  };

  const resetStick = () => {
    setKnob({ x: 0, y: 0 });
    onVirtualInput({ moveX: 0, moveY: 0, sprinting: false });
  };

  return (
    <div className="fixed inset-x-0 bottom-0 z-10 pointer-events-none flex items-end justify-between p-4 pb-6">
      {/* Left Virtual Movement / Steering Stick */}
      <div
        ref={padRef}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          updateStick(e.clientX, e.clientY);
        }}
        onPointerMove={(e) => {
          if (e.buttons > 0) updateStick(e.clientX, e.clientY);
        }}
        onPointerUp={resetStick}
        onPointerCancel={resetStick}
        className="pointer-events-auto relative w-28 h-28 rounded-full bg-[#0f1216]/75 border-2 border-[#3b424e] flex items-center justify-center touch-none"
      >
        <div
          className="w-12 h-12 rounded-full bg-[#d97706]/85 border border-[#fbbf24]"
          style={{ transform: `translate(${knob.x}px, ${knob.y}px)` }}
        />
      </div>

      {/* Right Action Cluster */}
      <div className="pointer-events-auto grid grid-cols-2 gap-2">
        <button
          type="button"
          onPointerDown={() => onVirtualInput({ firing: true })}
          onPointerUp={() => onVirtualInput({ firing: false })}
          onPointerCancel={() => onVirtualInput({ firing: false })}
          aria-label="Fire Weapon"
          className="w-13 h-13 rounded-full bg-[#b91c1c]/90 border border-[#f87171] text-white flex items-center justify-center active:scale-95"
        >
          <Crosshair className="w-5 h-5" />
        </button>

        {inVehicle ? (
          <button
            type="button"
            onPointerDown={() => onVirtualInput({ braking: true })}
            onPointerUp={() => onVirtualInput({ braking: false })}
            onPointerCancel={() => onVirtualInput({ braking: false })}
            aria-label="Brake Vehicle"
            className="w-13 h-13 rounded-full bg-[#1b2028]/90 border border-[#4b5563] text-[#e8e6e1] flex items-center justify-center text-xs font-bold"
          >
            BRK
          </button>
        ) : (
          <button
            type="button"
            onPointerDown={() => onVirtualInput({ aiming: true })}
            onPointerUp={() => onVirtualInput({ aiming: false })}
            onPointerCancel={() => onVirtualInput({ aiming: false })}
            aria-label="Aim"
            className="w-13 h-13 rounded-full bg-[#1b2028]/90 border border-[#4b5563] text-[#e8e6e1] flex items-center justify-center text-xs font-bold"
          >
            AIM
          </button>
        )}

        <button
          type="button"
          onClick={onReload}
          aria-label="Reload"
          className="w-12 h-12 rounded-full bg-[#14181e]/90 border border-[#374151] text-[#e8e6e1] flex items-center justify-center justify-self-center"
        >
          <RotateCw className="w-4 h-4" />
        </button>

        <button
          type="button"
          onClick={onInteract}
          aria-label="Interact"
          className={`w-12 h-12 rounded-full border flex items-center justify-center text-xs font-bold justify-self-center ${
            hasInteraction
              ? 'bg-[#d97706] border-[#fbbf24] text-[#0d0f12]'
              : 'bg-[#14181e]/90 border-[#374151] text-[#e8e6e1]'
          }`}
        >
          {hasInteraction ? <ShieldAlert className="w-4 h-4" /> : 'USE'}
        </button>
      </div>
    </div>
  );
};
