import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normalizeConfig, normalizeHost, DEFAULT_CONFIG } from '../src/config.js';

test('normalizeConfig returns the defaults when called with no argument', () => {
  assert.deepEqual(normalizeConfig(), DEFAULT_CONFIG);
});

test('normalizeConfig coerces numeric strings coming from a form', () => {
  const config = normalizeConfig({ poll_frequency: '600' });
  assert.equal(config.poll_frequency, 600);
});

test('normalizeConfig falls back to the default for an invalid interval', () => {
  assert.equal(normalizeConfig({ poll_frequency: 'abc' }).poll_frequency, 60);
});

test('normalizeHost keeps the bare address', () => {
  assert.equal(normalizeHost(' http://192.168.1.50/ '), '192.168.1.50');
  assert.equal(normalizeHost('uponor.local/JNAP/'), 'uponor.local');
  assert.equal(normalizeHost(undefined), '');
});
