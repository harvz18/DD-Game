import { useRef } from 'react';
import type { PointerEvent } from 'react';
import type { JSX } from 'react';
import type { JoystickValue } from './store.js';

interface JoystickProps {
  readonly ariaLabel: string;
  readonly value: JoystickValue | null;
  readonly onChange: (value: JoystickValue | null) => void;
  readonly verticalAxis: 'forward' | 'screen';
}

function clamp(value: number): number {
  return Math.min(1, Math.max(-1, value));
}

export function Joystick({ ariaLabel, value, onChange, verticalAxis }: JoystickProps): JSX.Element {
  const pointerId = useRef<number | null>(null);
  const getValue = (event: PointerEvent<HTMLDivElement>): JoystickValue => {
    const bounds = event.currentTarget.getBoundingClientRect();
    const rawX = clamp((event.clientX - (bounds.left + bounds.width / 2)) / (bounds.width / 2));
    const rawY = clamp((event.clientY - (bounds.top + bounds.height / 2)) / (bounds.height / 2));
    return { x: rawX, y: verticalAxis === 'forward' ? -rawY : rawY };
  };
  const release = (event: PointerEvent<HTMLDivElement>): void => {
    if (pointerId.current !== event.pointerId) return;
    pointerId.current = null;
    onChange(null);
  };
  const displayY = value === null ? 0 : verticalAxis === 'forward' ? -value.y : value.y;

  return (
    <div
      className="joystick"
      aria-label={ariaLabel}
      onPointerDown={(event) => {
        pointerId.current = event.pointerId;
        event.currentTarget.setPointerCapture(event.pointerId);
        onChange(getValue(event));
      }}
      onPointerMove={(event) => {
        if (pointerId.current === event.pointerId) onChange(getValue(event));
      }}
      onPointerUp={release}
      onPointerCancel={release}
      onLostPointerCapture={(event) => release(event)}
      role="application"
    >
      <span className="joystick__ring" aria-hidden="true" />
      <span className="joystick__dead-zone" aria-hidden="true" />
      <span className="joystick__knob" aria-hidden="true" style={{ transform: `translate(${(value?.x ?? 0) * 38}px, ${displayY * 38}px)` }} />
    </div>
  );
}
