// -----------------------------------------------------------------------------
// Scene actions: operations a scene author places in a scene. Each one is
// declared in the manifest `scene_actions` field and handled here, keyed by
// that same `key`; index.js registers every entry with `gladys.onSceneAction`.
//
// Rules: `fields` arrive resolved; resolve the declared `outputs` (scalars);
// throwing fails this action only; never fire a scene event as a consequence of
// an action (a scene bound to that event would loop).
// -----------------------------------------------------------------------------

import { createLogger } from '@gladysassistant/integration-sdk';
import {
  refreshSnapshot,
  publishSnapshot,
  setAwayMode,
  setTargetTemperature,
} from './devices/index.js';

const logger = createLogger({ name: 'scenes' });

export const SCENE_ACTIONS = {
  // Switch the away mode (forced eco: every room drops to its eco setback).
  async set_away_mode(gladys, { fields, config }) {
    logger.info(`Scene action set_away_mode <- ${fields.enabled}`);
    const enabled = await setAwayMode(config, fields.enabled === true);
    return { enabled };
  },

  // Set the target temperature of one room.
  async set_target_temperature(gladys, { fields, config }) {
    logger.info(`Scene action set_target_temperature <- ${fields.device} = ${fields.temperature}`);
    const temperature = await setTargetTemperature(
      gladys,
      config,
      fields.device,
      fields.temperature,
    );
    return { temperature };
  },

  // Read the controller now instead of waiting for the next poll.
  async refresh_thermostats(gladys, { config }) {
    logger.info('Scene action refresh_thermostats');
    const current = await refreshSnapshot(config);
    // No scene event from an action: a change found here is published as a
    // state only, and the next poll compares against it.
    await publishSnapshot(gladys, current, { events: false });
    return { thermostats: current.thermostats.length };
  },
};
