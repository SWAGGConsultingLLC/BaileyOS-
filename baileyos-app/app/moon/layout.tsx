import './moon.css';
import { Crimson_Pro, Inter, Orbitron } from 'next/font/google';

const orbitron = Orbitron({
  subsets: ['latin'],
  variable: '--font-orbitron',
  display: 'swap',
});

const inter = Inter({
  subsets: ['latin'],
  variable: '--font-inter',
  display: 'swap',
});

const crimson = Crimson_Pro({
  subsets: ['latin'],
  style: ['normal', 'italic'],
  variable: '--font-crimson',
  display: 'swap',
});

export default function MoonLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className={`moon-root ${orbitron.variable} ${inter.variable} ${crimson.variable} ${inter.className}`}>
      {children}
    </div>
  );
}
