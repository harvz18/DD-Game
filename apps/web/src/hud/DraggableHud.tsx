import { useRef } from 'react';
import type { CSSProperties, JSX, PointerEvent, ReactNode } from 'react';

interface DraggableHudProps {
  readonly editing: boolean;
  readonly position: { readonly x: number; readonly y: number };
  readonly onPositionChange: (position: { x: number; y: number }) => void;
  readonly children: ReactNode;
}

export function DraggableHud({ editing, position, onPositionChange, children }: DraggableHudProps): JSX.Element {
  const pointerId = useRef<number | null>(null);
  const update = (event: PointerEvent<HTMLDivElement>): void => onPositionChange({ x: Math.min(98, Math.max(2, event.clientX / window.innerWidth * 100)), y: Math.min(98, Math.max(2, (window.innerHeight - event.clientY) / window.innerHeight * 100)) });
  const style = { left: `${position.x}%`, bottom: `${position.y}%` } as CSSProperties;
  return <div className={editing ? 'hud-anchor hud-anchor--editing' : 'hud-anchor'} style={style} onPointerDown={(event) => { if (!editing) return; pointerId.current = event.pointerId; event.currentTarget.setPointerCapture(event.pointerId); update(event); }} onPointerMove={(event) => { if (editing && pointerId.current === event.pointerId) update(event); }} onPointerUp={() => { pointerId.current = null; }} onPointerCancel={() => { pointerId.current = null; }}>{children}</div>;
}
