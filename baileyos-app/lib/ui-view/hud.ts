/**
 * Cardinal seats and continuity labels for the 3D compass HUD.
 * Seat status comes from the live slot list. A missing key stays not configured.
 */

export const HUD_SEATS = [
  { cardinal: 'N', id: 'B', name: 'GEMINI', slotName: 'Gemini' },
  { cardinal: 'E', id: 'A', name: 'GROK', slotName: 'Grok' },
  { cardinal: 'W', id: 'steward', name: 'STEWARD', slotName: 'Steward' },
  { cardinal: 'S', id: 'D', name: 'KIMI', slotName: 'Kimi' },
] as const;

export type SlotStatus = { id: string; name: string; status: string };

export type HudSeat = {
  cardinal: 'N' | 'E' | 'W' | 'S';
  name: string;
  status: string;
};

export function hudSeats(
  slots: SlotStatus[],
  steward: { signedIn: boolean; steward: boolean },
): HudSeat[] {
  return HUD_SEATS.map((seat) => {
    if (seat.id === 'steward') {
      const status = steward.steward ? 'steward signed in' : steward.signedIn ? 'signed in' : 'sign-in required';
      return { cardinal: seat.cardinal, name: seat.name, status };
    }
    const slot = slots.find((row) => row.id === seat.id || row.name === seat.slotName);
    return {
      cardinal: seat.cardinal,
      name: seat.name,
      status: slot?.status || 'not configured',
    };
  });
}

export function continuityBadge(mode: string): 'Online' | 'Degraded' | 'Dark' {
  if (mode === 'degraded') return 'Degraded';
  if (mode === 'dark') return 'Dark';
  return 'Online';
}

export function lightLamp(state: string | undefined, fallback: string): string {
  const value = (state || '').trim();
  return value || fallback;
}
