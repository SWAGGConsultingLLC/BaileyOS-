import type { Metadata } from 'next';
import { DroneApp } from '@/components/drone/DroneApp';

export const metadata: Metadata = {
  title: 'Drone continuity · BaileyOS',
  description: 'Online, Degraded, and Dark continuity with the three-axis assurance readout. Dark-mode revocation status is Unknown. Flight telemetry is not configured.',
  robots: { index: false, follow: false },
};

export default function DronePage() {
  return <DroneApp />;
}
