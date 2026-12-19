import assert from 'node:assert/strict';
import test from 'node:test';
import { detectOperatingMode, modeRules, resolveDisplayedMode } from './mode.ts';
import { continuityRules } from '../drone/continuity.ts';

test('Age Gate reuses the Drone continuity rules', () => {
  assert.equal(detectOperatingMode({ online: false }), 'dark');
  assert.equal(resolveDisplayedMode('online', 'dark'), 'dark');
  assert.deepEqual(modeRules('degraded'), continuityRules('degraded'));
});
