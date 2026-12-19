import type { Metadata } from 'next';
import { DroneApp } from '@/components/drone/DroneApp';

export const metadata: Metadata = {
  title: 'Drone continuity · BaileyOS',
  description: 'Online, Degraded, and Dark continuity for field and drone operations. Flight telemetry is not configured.',
  robots: { index: false, follow: false },
};

export default function DronePage() {
  return <DroneApp />;
}
