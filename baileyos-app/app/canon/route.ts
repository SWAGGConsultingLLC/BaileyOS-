import { NextResponse } from 'next/server';

const PUBLIC_CANON = 'https://os.swaggconsulting.com/canon/';

export function GET() {
  return NextResponse.redirect(PUBLIC_CANON, 308);
}
