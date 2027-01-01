import {
  handleFishProgressGet,
  handleFishProgressPost,
} from '@/lib/rooms/fishProgressApi';
import { fishMemberOf } from '@/lib/rooms/fishMember';
import { supabaseFishStore } from '@/lib/rooms/fishProgressStore';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET() {
  return handleFishProgressGet(await fishMemberOf(), supabaseFishStore());
}

export async function POST(req: Request) {
  let body: unknown = null;
  try {
    body = await req.json();
  } catch {
    body = null;
  }
  return handleFishProgressPost(await fishMemberOf(), body, supabaseFishStore());
}
