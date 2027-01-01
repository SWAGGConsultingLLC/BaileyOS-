import assert from 'node:assert/strict';
import test from 'node:test';
import { readAgeGateToken, signAgeGateToken } from './token.ts';

process.env.PLACEMENT_SECRET = '0123456789abcdef0123456789abcdef';

test('signed visitor and steward tokens verify, and expired tokens fail', async () => {
  const visitor = await signAgeGateToken({ kind: 'visitor', now: 1_800_000_000_000, ttlSec: 60 });
  assert.ok(visitor);
  const parsed = await readAgeGateToken(visitor, 1_800_000_000_000);
  assert.equal(parsed?.kind, 'visitor');
  assert.equal(parsed?.subject, '-');
  assert.equal(await readAgeGateToken(visitor, 1_800_000_061_000), null);

  const steward = await signAgeGateToken({
    kind: 'steward',
    subject: '11111111-1111-4111-8111-111111111111',
  });
  assert.equal((await readAgeGateToken(steward))?.kind, 'steward');
  assert.equal(await readAgeGateToken('open'), null);
});
