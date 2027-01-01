import type { Metadata } from 'next';
import { JsonLd } from '@/components/JsonLd';
import { LivingArchiveFishGame } from '@/components/rooms/LivingArchiveFishGame';
import { fishGameJsonLd } from '@/lib/seo/jsonld';
import { fishShareMetadata } from '@/lib/seo/share';
import { siteUrl } from '@/lib/seo/site';

export const metadata: Metadata = fishShareMetadata();

export default function FishGamePage() {
  return (
    <main className="mx-auto max-w-3xl px-4 py-10">
      <JsonLd data={fishGameJsonLd(siteUrl())} />
      <p className="text-sm font-bold tracking-widest text-[#C9943A]">BAILEYOS · SIGNAL FISH</p>
      <h1 className="mt-2 text-3xl font-bold">Signal Fish</h1>
      <p className="mt-4 text-lg text-gray-200">
        Free memory game. No login and no age check. Watch the orbiting fish, then tap the colors back in order.
        BaileyOS is in Grand Junction, CO.
      </p>
      <LivingArchiveFishGame />
      <p className="mt-8">
        <a className="inline-flex min-h-12 items-center font-semibold text-cyan-300 underline" href="/">Back to BaileyOS</a>
      </p>
    </main>
  );
}
