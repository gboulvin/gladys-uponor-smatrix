import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  celsiusToRawSetpoint,
  getVariables,
  listThermostatCodes,
  parseSystem,
  parseThermostat,
  rawToCelsius,
  setVariables,
} from '../src/uponor.js';
import { makeVariables, mockController } from './fixtures.js';

test('rawToCelsius converts the controller units', () => {
  assert.equal(rawToCelsius(698), 21);
  assert.equal(rawToCelsius(320), 0);
});

test('only the present thermostats are listed', () => {
  assert.deepEqual(listThermostatCodes(makeVariables()), ['C1_T1', 'C1_T2']);
});

test('a controller that is absent hides its thermostats', () => {
  const vars = { ...makeVariables(), sys_controller_1_presence: '0' };
  assert.deepEqual(listThermostatCodes(vars), []);
});

test('parseThermostat reads the room', () => {
  const info = parseThermostat(makeVariables(), 'C1_T1');
  assert.equal(info.platformId, '1001');
  assert.equal(info.name, 'Living room');
  assert.equal(info.temperature, 21);
  assert.equal(info.humidity, 45);
  assert.equal(info.setpoint, 22);
  assert.equal(info.min, 5);
  assert.equal(info.max, 35);
  assert.equal(info.heating, false);
  assert.equal(info.status, 'ok');
  assert.equal(parseThermostat(makeVariables(), 'C1_T2').humidity, null);
  assert.equal(parseThermostat(makeVariables(), 'C1_T2').heating, true);
});

test('a thermostat without id falls back to its position', () => {
  const vars = makeVariables();
  delete vars.C1_thermostat_1_id;
  assert.equal(parseThermostat(vars, 'C1_T1').platformId, 'C1_T1');
});

test('errors are reported, an impossible temperature is dropped', () => {
  const vars = makeVariables();
  vars.C1_T1_stat_battery_error = '1';
  assert.equal(parseThermostat(vars, 'C1_T1').status, 'battery');
  vars.C1_T1_stat_battery_error = '0';
  vars.C1_T1_room_temperature = '5000';
  const info = parseThermostat(vars, 'C1_T1');
  assert.equal(info.temperature, null);
  assert.equal(info.status, 'api');
  vars.C1_stat_general_system_alarm = '1';
  assert.equal(parseThermostat(vars, 'C1_T1').status, 'general');
});

test('the away mode setback is hidden from the setpoint and added back on write', () => {
  const vars = makeVariables();
  vars.sys_forced_eco_mode = '1';
  // The controller stores the setpoint plus the 2 degree eco offset.
  vars.C1_T1_setpoint = String(22 * 18 + 320 + 36);
  assert.equal(parseSystem(vars).away, true);
  assert.equal(parseThermostat(vars, 'C1_T1').setpoint, 22);
  // Asking for 22 degrees writes the setpoint minus the setback again.
  assert.equal(celsiusToRawSetpoint(vars, 'C1_T1', 22), 22 * 18 + 320 + 36);
});

test('the limits of the range are written without setback', () => {
  const vars = { ...makeVariables(), sys_forced_eco_mode: '1' };
  assert.equal(celsiusToRawSetpoint(vars, 'C1_T1', 5), 5 * 18 + 320);
});

test('getVariables posts to the JNAP endpoint and returns name -> value', async (t) => {
  const { requests } = mockController(t, makeVariables());
  const vars = await getVariables('192.168.1.50');
  assert.equal(vars.C1_T1_rh, '45');
  assert.equal(requests[0].url, 'http://192.168.1.50/JNAP/');
  assert.equal(requests[0].action, 'GetAttributes');
});

test('setVariables sends the values as strings', async (t) => {
  const vars = makeVariables();
  const { requests } = mockController(t, vars);
  await setVariables('h', { sys_forced_eco_mode: 1 });
  assert.deepEqual(requests[0].body, {
    vars: [{ waspVarName: 'sys_forced_eco_mode', waspVarValue: '1' }],
  });
});

test('errors are explicit: no host, HTTP failure, wrong device', async (t) => {
  await assert.rejects(getVariables(''), /not configured/);
  mockController(t, {}, { fail: true });
  await assert.rejects(getVariables('h'), /HTTP 500/);
  t.mock.restoreAll();
  t.mock.method(globalThis, 'fetch', async () => ({ ok: true, json: async () => ({}) }));
  await assert.rejects(getVariables('h'), /Smatrix/);
});
