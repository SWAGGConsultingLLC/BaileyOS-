import assert from 'node:assert/strict';
import { test } from 'node:test';
import { SUITE_FLOW_KEY, exchangeTappedSuiteCode, registerSuiteFlow, rememberTappedSuiteFlow, settleSessions, takeTappedSuiteFlow } from './flow.ts';

function memory() {
  const data = new Map<string, string>();
  return {
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => { data.set(k, v); },
    removeItem: (k: string) => { data.delete(k); },
    has: (k: string) => data.has(k),
  };
}

test('the tapped link, not the newest prepared link, decides which saved check is used', async () => {
  const store = memory();
  registerSuiteFlow('https://x/authorize?a', 'flowAAAAAAAA');
  registerSuiteFlow('https://x/authorize?b', 'flowBBBBBBBB');
  rememberTappedSuiteFlow('https://x/authorize?a', store, 1000);
  const seen: Array<string | undefined> = [];
  const result = await exchangeTappedSuiteCode(async (_code, options) => { seen.push(options?.flowId); return { error: null }; }, 'code', store, 2000);
  assert.deepEqual(seen, ['flowAAAAAAAA']);
  assert.equal(result.error, null);
  assert.equal(store.has(SUITE_FLOW_KEY), false, 'a tapped flow is used once');
});

test('with nothing recorded the newest saved check is used, as before', async () => {
  const seen: Array<string | undefined> = [];
  await exchangeTappedSuiteCode(async (_code, options) => { seen.push(options?.flowId); return { error: null }; }, 'code', memory(), 1000);
  assert.deepEqual(seen, [undefined]);
});

test('an old, malformed or future record is ignored', () => {
  const store = memory();
  store.setItem(SUITE_FLOW_KEY, JSON.stringify({ flowId: 'flowAAAAAAAA', at: 0 }));
  assert.equal(takeTappedSuiteFlow(store, 31 * 60 * 1000), null);
  store.setItem(SUITE_FLOW_KEY, JSON.stringify({ flowId: 'bad id!', at: 1000 }));
  assert.equal(takeTappedSuiteFlow(store, 2000), null);
  store.setItem(SUITE_FLOW_KEY, 'not json');
  assert.equal(takeTappedSuiteFlow(store, 2000), null);
  store.setItem(SUITE_FLOW_KEY, JSON.stringify({ flowId: 'flowAAAAAAAA', at: 10 * 60 * 1000 }));
  assert.equal(takeTappedSuiteFlow(store, 1000), null);
});

test('an unregistered link clears any stale record', () => {
  const store = memory();
  store.setItem(SUITE_FLOW_KEY, JSON.stringify({ flowId: 'flowAAAAAAAA', at: 1000 }));
  rememberTappedSuiteFlow('https://x/never-prepared', store, 1500);
  assert.equal(store.has(SUITE_FLOW_KEY), false);
});

test('when the tapped flow check is missing the code was not sent, so the newest check is tried once', async () => {
  const store = memory();
  registerSuiteFlow('https://x/authorize?c', 'flowCCCCCCCC');
  rememberTappedSuiteFlow('https://x/authorize?c', store, 1000);
  const seen: Array<string | undefined> = [];
  const result = await exchangeTappedSuiteCode(async (_code, options) => {
    seen.push(options?.flowId);
    return options?.flowId ? { error: { name: 'AuthPKCECodeVerifierMissingError' } } : { error: null };
  }, 'code', store, 2000);
  assert.deepEqual(seen, ['flowCCCCCCCC', undefined]);
  assert.equal(result.error, null);
});

test('any other error is returned without a second try', async () => {
  const store = memory();
  registerSuiteFlow('https://x/authorize?d', 'flowDDDDDDDD');
  rememberTappedSuiteFlow('https://x/authorize?d', store, 1000);
  let calls = 0;
  const result = await exchangeTappedSuiteCode(async () => { calls += 1; return { error: { name: 'AuthApiError' } }; }, 'code', store, 2000);
  assert.equal(calls, 1);
  assert.equal(result.error?.name, 'AuthApiError');
});

test('link preparation waits for every existing auth client to finish starting up, even if one fails', async () => {
  const order: string[] = [];
  const slow = { auth: { getSession: () => new Promise(resolve => setTimeout(() => { order.push('slow'); resolve(null); }, 20)) } };
  const failing = { auth: { getSession: async () => { order.push('failing'); throw new Error('boom'); } } };
  await settleSessions([slow, null, undefined, failing]);
  order.push('prepare');
  assert.deepEqual(order, ['failing', 'slow', 'prepare']);
});
