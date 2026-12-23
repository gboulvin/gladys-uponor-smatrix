import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import { registerHandlers } from '../src/app.js';
import { resetPoll, resetState } from '../src/devices/index.js';
import { makeVariables, mockController } from './fixtures.js';

beforeEach(() => {
  resetState();
  resetPoll();
});

test('a refused configuration read keeps the configuration the SDK read', async (t) => {
  mockController(t, makeVariables());
  const gladys = createFakeGladys({ config: { host: '192.168.1.50' } });
  registerHandlers(gladys);
  const read = gladys.getConfig.bind(gladys);
  let reads = 0;
  gladys.getConfig = async () => {
    reads += 1;
    if (reads > 1) throw new Error('GET /config failed (503)');
    return read();
  };
  await gladys.connect();
  assert.equal(reads, 2);
  assert.equal(gladys.fake.discoveredDevices.length, 2);
});

test('a Gladys error right after the connection does not escape the listener', async () => {
  const gladys = createFakeGladys(); // no address: the status reports it
  registerHandlers(gladys);
  let calls = 0;
  gladys.setConnectionStatus = async () => {
    calls += 1;
    throw new Error('POST /status failed (503)');
  };
  await gladys.connect();
  assert.equal(calls, 1);
});
