import { Sidebar, SidebarInset } from '@movies/ui/components/sidebar';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vite-plus/test';

import { PersistedSidebarProvider } from '@/components/persisted-sidebar-provider';

const { cookies } = vi.hoisted(() => ({ cookies: vi.fn() }));

vi.mock('next/headers', () => ({ cookies }));

describe('persisted sidebar server rendering', () => {
  it.each([
    ['false', 'collapsed', 'icon'],
    ['true', 'expanded', ''],
    [undefined, 'expanded', ''],
    ['invalid', 'expanded', ''],
  ])('renders cookie %s in the initial markup', async (value, state, collapsible) => {
    cookies.mockResolvedValue({
      get(name: string) {
        expect(name).toBe('sidebar_state');
        return value === undefined ? undefined : { value };
      },
    });

    const provider = await PersistedSidebarProvider({
      children: (
        <>
          <Sidebar collapsible="icon">Navigation</Sidebar>
          <SidebarInset>Content</SidebarInset>
        </>
      ),
    });
    const markup = renderToStaticMarkup(provider);

    expect(markup).toContain(`data-state="${state}" data-collapsible="${collapsible}"`);
    expect(markup).toContain('Navigation');
    expect(markup).toContain('Content');
  });
});
