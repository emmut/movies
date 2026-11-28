import 'server-only';
import { SidebarProvider } from '@movies/ui/components/sidebar';
import { cookies } from 'next/headers';
import { ReactNode } from 'react';

export async function PersistedSidebarProvider({ children }: { children: ReactNode }) {
  const cookieStore = await cookies();
  const defaultOpen = cookieStore.get('sidebar_state')?.value !== 'false';

  // Use the same state for server markup and hydration to avoid a width flash.
  return <SidebarProvider defaultOpen={defaultOpen}>{children}</SidebarProvider>;
}
