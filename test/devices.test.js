import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import {
  buildDiscoveredDevices,
  findThermostat,
  pollController,
  refreshSnapshot,
  resetPoll,
  resetState,
  setAwayMode,
  setTargetTemperature,
} from '../src/devices/index.js';
import { normalizeConfig } from '../src/config.js';
import { makeVariables, mockController } from './fixtures.js';

const config = normalizeConfig({ host: '192.168.1.50' });

beforeEach(() => {
  resetState();
  resetPoll();
});

test('Gladys accepts the discovery payload, one device per thermostat', async (t) => {
  mockController(t, makeVariables());
  const gladys = createFakeGladys();
  await gladys.publishDiscoveredDevices(await buildDiscoveredDevices(gladys, config));
  assert.equal(gladys.fake.discoveredDevices.length, 2);
  const [living, bedroom] = gladys.fake.discoveredDevices;
  assert.equal(living.name, 'Living room');
  assert.equal(living.features.length, 4, 'with the humidity sensor');
  assert.equal(bedroom.features.length, 3, 'without it');
});

test('every feature carries the columns Gladys needs to create it', async (t) => {
  mockController(t, makeVariables());
  const gladys = createFakeGladys();
  for (const device of await buildDiscoveredDevices(gladys, config)) {
    for (const feature of device.features) {
      const where = `${device.name} / ${feature.name}`;
      assert.ok(feature.name, `${where}: name`);
      assert.ok(Number.isFinite(feature.min), `${where}: min`);
      assert.ok(Number.isFinite(feature.max), `${where}: max`);
      assert.ok(feature.min <= feature.max, `${where}: min <= max`);
      assert.equal(typeof feature.read_only, 'boolean', `${where}: read_only`);
      assert.equal(typeof feature.has_feedback, 'boolean', `${where}: has_feedback`);
    }
  }
});

test('the external id comes from the controller id, not from the room name', async (t) => {
  const vars = makeVariables();
  mockController(t, vars);
  const gladys = createFakeGladys();
  const before = (await buildDiscoveredDevices(gladys, config))[0].external_id;
  vars.cust_C1_T1_name = 'Salon';
  const after = (await buildDiscoveredDevices(gladys, config))[0].external_id;
  assert.equal(before, after);
});

test('polling publishes every state, once per interval, from one read', async (t) => {
  t.mock.timers.enable({ apis: ['Date'] });
  const { requests } = mockController(t, makeVariables());
  const gladys = createFakeGladys();
  assert.equal(await pollController(gladys, config), true);
  assert.equal(await pollController(gladys, config), false, 'the second device skips');
  assert.equal(requests.length, 1);
  const [{ external_id }] = await buildDiscoveredDevices(gladys, config);
  assert.equal(gladys.fake.lastState(`${external_id}:temperature`), 21);
  assert.equal(gladys.fake.lastState(`${external_id}:setpoint`), 22);
  assert.equal(gladys.fake.lastState(`${external_id}:heating`), 0);
  t.mock.timers.tick(60_000);
  assert.equal(await pollController(gladys, config), true, 'due again after the interval');
});

test('a slower refresh interval skips polls', async (t) => {
  t.mock.timers.enable({ apis: ['Date'] });
  mockController(t, makeVariables());
  const gladys = createFakeGladys();
  const slow = normalizeConfig({ host: 'h', poll_frequency: 300 });
  assert.equal(await pollController(gladys, slow), true);
  for (let minute = 1; minute < 5; minute += 1) {
    t.mock.timers.tick(60_000);
    assert.equal(await pollController(gladys, slow), false);
  }
  t.mock.timers.tick(60_000);
  assert.equal(await pollController(gladys, slow), true);
});

test('an unreachable controller makes the poll fail and is retried', async (t) => {
  mockController(t, makeVariables(), { fail: true });
  await assert.rejects(pollController(createFakeGladys(), config), /HTTP 500/);
});

test('setTargetTemperature writes the raw setpoint and publishes the state', async (t) => {
  const vars = makeVariables();
  const { requests } = mockController(t, vars);
  const gladys = createFakeGladys();
  const [{ external_id }] = await buildDiscoveredDevices(gladys, config);
  const applied = await setTargetTemperature(gladys, config, external_id, 23.5);
  assert.equal(applied, 23.5);
  assert.equal(vars.C1_T1_setpoint, String(Math.trunc(23.5 * 18 + 320)));
  assert.equal(requests.at(-1).action, 'SetAttributes');
  assert.equal(gladys.fake.lastState(`${external_id}:setpoint`), 23.5);
});

test('setTargetTemperature clamps to the range of the thermostat', async (t) => {
  mockController(t, makeVariables());
  const gladys = createFakeGladys();
  const [{ external_id }] = await buildDiscoveredDevices(gladys, config);
  assert.equal(await setTargetTemperature(gladys, config, external_id, 80), 35);
  await assert.rejects(setTargetTemperature(gladys, config, 'ext:other:unknown', 20), /Unknown/);
});

test('setAwayMode writes the system variable', async (t) => {
  const vars = makeVariables();
  mockController(t, vars);
  await refreshSnapshot(config);
  await setAwayMode(config, true);
  assert.equal(vars.sys_forced_eco_mode, '1');
});

test('findThermostat matches a device by external id', async (t) => {
  mockController(t, makeVariables());
  const gladys = createFakeGladys();
  const [, bedroom] = await buildDiscoveredDevices(gladys, config);
  const snapshot = await refreshSnapshot(config);
  assert.equal(findThermostat(gladys, snapshot, bedroom).code, 'C1_T2');
});
