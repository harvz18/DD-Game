import { useEffect } from 'react';
import { useControlStore, type JoystickValue } from './store.js';

function keyboardVector(pressed: ReadonlySet<string>, left: string, right: string, up: string, down: string): JoystickValue | null {
  const x = Number(pressed.has(right)) - Number(pressed.has(left));
  const y = Number(pressed.has(up)) - Number(pressed.has(down));
  if (x === 0 && y === 0) return null;
  const magnitude = Math.hypot(x, y);
  return { x: x / magnitude, y: y / magnitude };
}

export function KeyboardInput(): null {
  useEffect(() => {
    const pressed = new Set<string>();
    const sync = (): void => {
      const store = useControlStore.getState();
      const movement = keyboardVector(pressed, 'KeyA', 'KeyD', 'KeyW', 'KeyS');
      const turnOnly = pressed.has('AltLeft') || pressed.has('AltRight');
      store.setLeftKeyboard(movement === null ? null : turnOnly ? { x: movement.x * 0.2, y: movement.y * 0.2 } : movement);

      const arrows = keyboardVector(pressed, 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown');
      store.setRightKeyboard(arrows === null ? (pressed.has('KeyF') ? { x: 0, y: 0 } : null) : { x: arrows.x, y: -arrows.y });
      store.setRunKeyboardHeld(pressed.has('ShiftLeft') || pressed.has('ShiftRight'));
      store.setCrouchKeyboardHeld(pressed.has('KeyC'));
    };
    const handleKeyDown = (event: KeyboardEvent): void => {
      if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(event.code)) event.preventDefault();
      if (event.code === 'Space' && !event.repeat) useControlStore.getState().requestJump();
      pressed.add(event.code);
      sync();
    };
    const handleKeyUp = (event: KeyboardEvent): void => {
      pressed.delete(event.code);
      sync();
    };
    const handleBlur = (): void => {
      pressed.clear();
      sync();
      useControlStore.getState().clearPointerInputs();
    };
    const handleVisibilityChange = (): void => {
      if (document.hidden) handleBlur();
    };
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    window.addEventListener('blur', handleBlur);
    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      window.removeEventListener('blur', handleBlur);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, []);
  return null;
}
