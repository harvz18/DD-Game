import { useRef } from 'react';
import type { PointerEvent } from 'react';
import type { JSX } from 'react';

interface HoldButtonProps {
  readonly children: string;
  readonly held: boolean;
  readonly onHeldChange: (held: boolean) => void;
}

export function HoldButton({ children, held, onHeldChange }: HoldButtonProps): JSX.Element {
  const pointerId = useRef<number | null>(null);
  const release = (event: PointerEvent<HTMLButtonElement>): void => {
    if (pointerId.current !== event.pointerId) return;
    pointerId.current = null;
    onHeldChange(false);
  };
  return (
    <button
      className={held ? 'hold-button hold-button--held' : 'hold-button'}
      type="button"
      onPointerDown={(event) => {
        pointerId.current = event.pointerId;
        event.currentTarget.setPointerCapture(event.pointerId);
        onHeldChange(true);
      }}
      onPointerUp={release}
      onPointerCancel={release}
      onLostPointerCapture={release}
    >
      {children}
    </button>
  );
}
