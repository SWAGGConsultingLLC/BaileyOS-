import { handleFishGameStart } from '@/lib/rooms/fishProgressApi';
import { fishMemberOf } from '@/lib/rooms/fishMember';
import { supabaseFishStore } from '@/lib/rooms/fishProgressStore';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST() {
  return handleFishGameStart(await fishMemberOf(), supabaseFishStore());
}
