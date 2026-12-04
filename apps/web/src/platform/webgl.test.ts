import { describe, expect, it, vi } from 'vitest';
import { supportsWebGL2 } from './webgl.js';

describe('WebGL 2 capability gate', () => {
  it('accepts a browser that creates a WebGL 2 context', () => {
    const getContext = vi.fn(() => ({}));
    const documentRef = { createElement: vi.fn(() => ({ getContext })) } as unknown as Document;
    expect(supportsWebGL2(documentRef)).toBe(true);
  });

  it('rejects a browser without a WebGL 2 context', () => {
    const documentRef = { createElement: vi.fn(() => ({ getContext: () => null })) } as unknown as Document;
    expect(supportsWebGL2(documentRef)).toBe(false);
  });
});

