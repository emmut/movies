// @vitest-environment happy-dom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test';

import { useHasPointer } from './use-has-pointer';

function PointerControls() {
  return <span>{useHasPointer() ? 'visible' : 'hidden'}</span>;
}

describe('useHasPointer', () => {
  beforeEach(() => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it.each([
    { device: 'mouse', fine: true, touchPoints: 0, visible: true },
    { device: 'hybrid', fine: true, touchPoints: 5, visible: true },
    { device: 'touch only', fine: false, touchPoints: 5, visible: false },
    { device: 'TV remote without a fine pointer', fine: false, touchPoints: 0, visible: true },
    {
      device: 'legacy TV without touch reporting',
      fine: false,
      touchPoints: undefined,
      visible: true,
    },
  ])('keeps controls appropriate for $device', async ({ fine, touchPoints, visible }) => {
    const media = new EventTarget();
    const removeListener = vi.spyOn(media, 'removeEventListener');
    const matchMedia = vi.fn(() => Object.assign(media, { matches: fine }));
    vi.stubGlobal('matchMedia', matchMedia);
    vi.stubGlobal('navigator', { maxTouchPoints: touchPoints });
    const container = document.createElement('div');
    const root = createRoot(container);

    try {
      await act(async () => root.render(<PointerControls />));
      expect(container.textContent).toBe(visible ? 'visible' : 'hidden');
      expect(matchMedia).toHaveBeenCalledWith('(any-pointer: fine)');

      // Attaching/removing a mouse must still update controls on touch devices.
      await act(async () => {
        matchMedia.mockImplementation(() => Object.assign(media, { matches: !fine }));
        media.dispatchEvent(new Event('change'));
      });
      expect(container.textContent).toBe(!fine || !(touchPoints! > 0) ? 'visible' : 'hidden');
    } finally {
      await act(async () => root.unmount());
    }
    expect(removeListener).toHaveBeenCalledWith('change', expect.any(Function));
  });
});
