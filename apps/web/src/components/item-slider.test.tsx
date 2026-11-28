// @vitest-environment happy-dom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vite-plus/test';

import { ItemSlider } from './item-slider';

describe('ItemSlider', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('starts without arrows or edge fades until overflow is measured', () => {
    const html = renderToStaticMarkup(
      <ItemSlider>
        <div>Item</div>
      </ItemSlider>,
    );
    expect(html).toContain('Item');
    expect(html).not.toContain('Previous slide');
    expect(html).not.toContain('Next slide');
    expect(html).not.toContain('slider-fade-');
  });

  it.each([0, 10])(
    'shows working arrows with %i reported touch points and no fine pointer',
    async (touchPoints) => {
      vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
      vi.stubGlobal('navigator', { maxTouchPoints: touchPoints });
      vi.stubGlobal(
        'matchMedia',
        vi.fn(() => Object.assign(new EventTarget(), { matches: false })),
      );
      vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(400);
      vi.spyOn(HTMLElement.prototype, 'scrollWidth', 'get').mockReturnValue(700);
      const host = document.createElement('div');
      const root = createRoot(host);

      function button(label: string) {
        return Array.from(host.querySelectorAll('button')).find(
          (element) => element.textContent === label,
        );
      }

      try {
        await act(async () =>
          root.render(
            <ItemSlider>
              <div>Item</div>
            </ItemSlider>,
          ),
        );
        const track = host.querySelector<HTMLElement>('[role="application"]')!;
        const scrollBy = vi
          .spyOn(track, 'scrollBy')
          .mockImplementation((options: number | ScrollToOptions) => {
            if (typeof options === 'object') {
              track.scrollLeft += options.left ?? 0;
              track.dispatchEvent(new Event('scroll'));
            }
          });

        expect(button('Previous slide')).toBeUndefined();
        expect(button('Next slide')).toBeDefined();
        await act(async () => button('Next slide')!.click());
        expect(scrollBy).toHaveBeenLastCalledWith({ left: 300, behavior: 'smooth' });
        expect(button('Next slide')).toBeUndefined();
        expect(button('Previous slide')).toBeDefined();
        await act(async () => button('Previous slide')!.click());
        expect(scrollBy).toHaveBeenLastCalledWith({ left: -300, behavior: 'smooth' });
        expect(track.scrollLeft).toBe(0);
        expect(button('Previous slide')).toBeUndefined();
        expect(button('Next slide')).toBeDefined();
      } finally {
        await act(async () => root.unmount());
      }
    },
  );

  it('omits arrows when all items fit in the track', async () => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(400);
    vi.spyOn(HTMLElement.prototype, 'scrollWidth', 'get').mockReturnValue(400);
    const host = document.createElement('div');
    const root = createRoot(host);
    try {
      await act(async () =>
        root.render(
          <ItemSlider>
            <div>Item</div>
          </ItemSlider>,
        ),
      );
      expect(host.querySelector('button')).toBeNull();
      expect(host.querySelector('[data-slot^="slider-fade-"]')).toBeNull();
    } finally {
      await act(async () => root.unmount());
    }
  });
});
