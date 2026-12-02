import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import {
  buildDiscoveredDevices,
  pollController,
  resetPoll,
  resetState,
} from '../src/devices/index.js';
import { HEATING_CHANGED_TRIGGER, THERMOSTAT_ALARM_TRIGGER } from '../src/devices/thermostat.js';
import { SCENE_ACTIONS } from '../src/scenes.js';
import { normalizeConfig } from '../src/config.js';
import { makeVariables, mockController } from './fixtures.js';

const manifest = JSON.parse(
  await readFile(new URL('../gladys-assistant-integration.json', import.meta.url), 'utf8'),
);
const config = normalizeConfig({ host: '192.168.1.50', poll_frequency: 60 });

const declarationOf = (list, key) => manifest[list].find((entry) => entry.key === key);
const keysOf = (list) => (list ?? []).map((entry) => entry.key);

beforeEach(() => {
  resetState();
  resetPoll();
});

// Poll twice, the controller having changed in between.
async function pollWithChange(t, vars, change) {
  t.mock.timers.enable({ apis: ['Date'] });
  mockController(t, vars);
  const gladys = createFakeGladys();
  await pollController(gladys, config);
  change(vars);
  t.mock.timers.tick(60_000);
  await pollController(gladys, config);
  return gladys;
}

test('the first reading fires no scene event', async (t) => {
  mockController(t, makeVariables());
  const gladys = createFakeGladys();
  await pollController(gladys, config);
  assert.deepEqual(gladys.fake.sceneEvents, []);
});

test('heating_changed fires once per transition with only declared keys', async (t) => {
  const gladys = await pollWithChange(t, makeVariables(), (vars) => {
    vars.C1_T1_stat_cb_actuator = '1';
  });
  assert.equal(gladys.fake.sceneEvents.length, 1);
  const [{ key, data }] = gladys.fake.sceneEvents;
  assert.equal(key, HEATING_CHANGED_TRIGGER);
  assert.equal(data.heating, true);
  const [{ external_id }] = await buildDiscoveredDevices(gladys, config);
  assert.equal(data.device, external_id);
  const trigger = declarationOf('scene_triggers', key);
  const declared = [...keysOf(trigger.fields), ...keysOf(trigger.variables)];
  for (const name of Object.keys(data)) {
    assert.ok(declared.includes(name), `data.${name} is not declared, the core would drop it`);
  }
});

test('thermostat_alarm fires when an error appears, not when it clears', async (t) => {
  const gladys = await pollWithChange(t, makeVariables(), (vars) => {
    vars.C1_T2_stat_battery_error = '1';
  });
  assert.equal(gladys.fake.sceneEvents.length, 1);
  const [{ key, data }] = gladys.fake.sceneEvents;
  assert.equal(key, THERMOSTAT_ALARM_TRIGGER);
  assert.equal(data.status, 'battery');
  const options = declarationOf('scene_triggers', key).fields.find(
    (f) => f.key === 'status',
  ).options;
  assert.ok(options.some((option) => option.value === data.status));
});

test('thermostat_alarm does not fire when an error clears', async (t) => {
  const vars = makeVariables();
  vars.C1_T2_stat_battery_error = '1';
  const cleared = await pollWithChange(t, vars, (v) => {
    v.C1_T2_stat_battery_error = '0';
  });
  assert.deepEqual(cleared.fake.sceneEvents, []);
});

test('set_away_mode switches the mode and returns the declared outputs', async (t) => {
  const vars = makeVariables();
  mockController(t, vars);
  const outputs = await SCENE_ACTIONS.set_away_mode(createFakeGladys(), {
    fields: { enabled: true },
    config,
  });
  assert.deepEqual(outputs, { enabled: true });
  assert.equal(vars.sys_forced_eco_mode, '1');
  await SCENE_ACTIONS.set_away_mode(createFakeGladys(), { fields: { enabled: false }, config });
  assert.equal(vars.sys_forced_eco_mode, '0');
  assert.ok(keysOf(declarationOf('scene_actions', 'set_away_mode').outputs).includes('enabled'));
});

test('set_target_temperature sets the room and returns the applied value', async (t) => {
  const vars = makeVariables();
  mockController(t, vars);
  const gladys = createFakeGladys();
  const [, bedroom] = await buildDiscoveredDevices(gladys, config);
  const outputs = await SCENE_ACTIONS.set_target_temperature(gladys, {
    fields: { device: bedroom.external_id, temperature: 21 },
    config,
  });
  assert.deepEqual(outputs, { temperature: 21 });
  assert.equal(vars.C1_T2_setpoint, String(21 * 18 + 320));
});

test('refresh_thermostats publishes the states, and never fires an event', async (t) => {
  const vars = makeVariables();
  mockController(t, vars);
  const gladys = createFakeGladys();
  await SCENE_ACTIONS.refresh_thermostats(gladys, { config });
  vars.C1_T1_stat_cb_actuator = '1';
  const outputs = await SCENE_ACTIONS.refresh_thermostats(gladys, { config });
  assert.deepEqual(outputs, { thermostats: 2 });
  assert.deepEqual(gladys.fake.sceneEvents, []);
  const declared = keysOf(declarationOf('scene_actions', 'refresh_thermostats').outputs);
  for (const key of Object.keys(outputs)) {
    assert.ok(declared.includes(key));
  }
});

test('a scene action fails when the controller does not answer', async (t) => {
  mockController(t, makeVariables(), { fail: true });
  await assert.rejects(
    SCENE_ACTIONS.set_away_mode(createFakeGladys(), { fields: { enabled: true }, config }),
    /HTTP 500/,
  );
});
