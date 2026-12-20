import './globals.css';
import type { Metadata, Viewport } from 'next';
import { rootMetadata } from '@/lib/seo/metadata';

export const metadata: Metadata = rootMetadata();
export const viewport: Viewport = { width: 'device-width', initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (<html lang="en"><body className="min-h-screen antialiased">{children}</body></html>);
}
