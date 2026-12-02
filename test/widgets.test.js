import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { validateWidgetContent } from '@gladysassistant/integration-sdk';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import { buildDiscoveredDevices, resetState } from '../src/devices/index.js';
import { HEATING_OVERVIEW_WIDGET, WIDGETS, refreshWidgets } from '../src/widgets.js';
import { normalizeConfig } from '../src/config.js';
import { makeVariables, mockController } from './fixtures.js';

const config = normalizeConfig({ host: '192.168.1.50' });
const widget = WIDGETS[HEATING_OVERVIEW_WIDGET];
const getContent = (gladys) =>
  widget.get(gladys, { settings: {}, language: 'en', units: 'metric', config });

beforeEach(() => resetState());

test('the content is rendered exactly as sent', async (t) => {
  mockController(t, makeVariables());
  assert.deepEqual(validateWidgetContent(await getContent(createFakeGladys())), []);
});

test('the live tiles reference features the integration publishes', async (t) => {
  mockController(t, makeVariables());
  const gladys = createFakeGladys();
  const featureIds = new Set(
    (await buildDiscoveredDevices(gladys, config)).flatMap((d) =>
      d.features.map((f) => f.external_id),
    ),
  );
  const tiles = (await getContent(gladys)).components.filter((c) => c.device_feature);
  assert.equal(tiles.length, 2);
  for (const tile of tiles) {
    assert.ok(featureIds.has(tile.device_feature), `unknown feature ${tile.device_feature}`);
  }
});

test('the away button toggles the mode through a handled action', async (t) => {
  const vars = makeVariables();
  mockController(t, vars);
  const gladys = createFakeGladys();
  const button = (await getContent(gladys)).components.find((c) => c.type === 'button');
  assert.equal(button.action.params.enabled, true);
  const message = await widget.action(gladys, {
    actionKey: button.action.key,
    params: button.action.params,
    settings: {},
    config,
  });
  assert.ok(message.en && message.en.length <= 200);
  assert.equal(vars.sys_forced_eco_mode, '1');
});

test('an unreachable controller shows an error row, still valid content', async (t) => {
  mockController(t, makeVariables(), { fail: true });
  const content = await getContent(createFakeGladys());
  assert.deepEqual(validateWidgetContent(content), []);
  assert.equal(content.components[0].items[0].color, 'danger');
});

test('an unknown widget action fails, so the user sees the error', async () => {
  await assert.rejects(
    widget.action(createFakeGladys(), { actionKey: 'unknown', params: {}, settings: {}, config }),
    /Unknown widget action/,
  );
});

test('refreshWidgets nudges every widget', () => {
  const fresh = createFakeGladys();
  refreshWidgets(fresh);
  assert.deepEqual(fresh.fake.widgetRefreshes, Object.keys(WIDGETS));
});
