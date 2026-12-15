import type { ReactNode } from 'react';
import LandingPage from '@/components/LandingPage';

// Keep RTC ownership and the in-memory recap mounted across view routes.
export default function CoachLayout({ children }: { children: ReactNode }) {
  return <><LandingPage />{children}</>;
}
