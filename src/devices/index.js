// -----------------------------------------------------------------------------
// The Uponor controller as a whole.
//
// One HTTP read gives the variables of ALL the thermostats, so the controller
// is read once per refresh and shared: discovery, polling, scene actions and
// the widget all go through the snapshot kept here.
// -----------------------------------------------------------------------------

import { DEVICE_POLL_FREQUENCIES, createLogger } from '@gladysassistant/integration-sdk';
import {
  celsiusToRawSetpoint,
  getVariables,
  listThermostatCodes,
  parseSystem,
  parseThermostat,
  setVariables,
  STATUS_OK,
} from '../uponor.js';
import {
  HEATING_CHANGED_TRIGGER,
  THERMOSTAT_ALARM_TRIGGER,
  DEVICE_TYPE,
  FEATURE,
  buildDevice,
  buildStates,
  deviceExternalId,
  thermostat,
} from './thermostat.js';

const logger = createLogger({ name: 'controller' });

export const DEVICE_BLUEPRINTS = [thermostat];

// Every scene trigger key the integration fires: each one must be declared in
// the manifest `scene_triggers` field, or the core answers 404 (see the tests).
export const SCENE_TRIGGER_KEYS = DEVICE_BLUEPRINTS.flatMap((bp) => bp.sceneTriggers ?? []);

// A poll due within the next half-minute runs now, so a 300 s interval does not
// slip to 360 s (Gladys' poll ticks drift by a few milliseconds).
const POLL_TOLERANCE_MS = DEVICE_POLL_FREQUENCIES.EVERY_MINUTES / 2;

// Last reading of the controller, and what the scene events were last fired for.
let snapshot = null;
let lastObserved = new Map();

/** Forget everything (tests, and a change of controller address). */
export function resetState() {
  snapshot = null;
  lastObserved = new Map();
}

/**
 * Read the controller and keep the result as the current snapshot.
 */
export async function refreshSnapshot(config) {
  const vars = await getVariables(config.host);
  snapshot = {
    vars,
    at: Date.now(),
    system: parseSystem(vars),
    thermostats: listThermostatCodes(vars).map((code) => parseThermostat(vars, code)),
  };
  return snapshot;
}

/**
 * The current snapshot, read again when older than `maxAgeMs`.
 */
export async function getSnapshot(config, maxAgeMs = 30_000) {
  if (snapshot && Date.now() - snapshot.at <= maxAgeMs) {
    return snapshot;
  }
  return refreshSnapshot(config);
}

/** The last snapshot without any network access (null before the first read). */
export function peekSnapshot() {
  return snapshot;
}

/**
 * Build the discovery payload for Gladys: one device per thermostat.
 */
export async function buildDiscoveredDevices(gladys, config) {
  const { thermostats } = await refreshSnapshot(config);
  return thermostats.map((info) => buildDevice(gladys, info));
}

/**
 * Find the thermostat of a Gladys device (from its external_id) in a snapshot.
 */
export function findThermostat(gladys, current, device) {
  return current?.thermostats.find((info) => deviceExternalId(gladys, info) === device.external_id);
}

// Scene events: one per TRANSITION, never on the first reading (a restart is
// not a change), and never as a consequence of an action received from Gladys.
async function fireEvents(gladys, info) {
  const before = lastObserved.get(info.code);
  lastObserved.set(info.code, { heating: info.heating, status: info.status });
  if (!before) {
    return;
  }
  const device = deviceExternalId(gladys, info);
  if (info.heating !== null && before.heating !== null && info.heating !== before.heating) {
    await gladys.publishSceneEvent(HEATING_CHANGED_TRIGGER, {
      device,
      heating: info.heating,
      temperature: info.temperature,
      setpoint: info.setpoint,
    });
  }
  if (info.status !== before.status && info.status !== STATUS_OK) {
    await gladys.publishSceneEvent(THERMOSTAT_ALARM_TRIGGER, {
      device,
      status: info.status,
      temperature: info.temperature,
    });
  }
}

/**
 * Publish the states of every thermostat of a snapshot, then the scene events.
 */
export async function publishSnapshot(gladys, current, { events = true } = {}) {
  const states = current.thermostats.flatMap((info) => buildStates(gladys, info));
  if (states.length > 0) {
    await gladys.publishStates(states);
  }
  for (const info of current.thermostats) {
    if (events) {
      try {
        await fireEvents(gladys, info);
      } catch (err) {
        logger.error(`Scene event failed for ${info.code}`, err);
      }
    } else {
      lastObserved.set(info.code, { heating: info.heating, status: info.status });
    }
  }
}

let lastPoll = null;

/**
 * Handler of `onPoll`: Gladys polls every thermostat, but one read serves all.
 * Resolves `true` when the controller was read, `false` when the poll was
 * skipped (the user's refresh interval is not elapsed yet). A read that throws
 * is retried at the next poll.
 */
export async function pollController(gladys, config) {
  const now = Date.now();
  if (lastPoll !== null && now - lastPoll < config.poll_frequency * 1000 - POLL_TOLERANCE_MS) {
    return false;
  }
  const current = await refreshSnapshot(config);
  lastPoll = now;
  await publishSnapshot(gladys, current);
  return true;
}

/** Make the next poll read the controller (after a configuration change). */
export function resetPoll() {
  lastPoll = null;
}

/**
 * Handler of `onSetValue`: the only writable feature is the target temperature.
 * Resolves the temperature the controller was asked for.
 */
export async function setTargetTemperature(gladys, config, externalId, temperature) {
  // A fresh read: the setback to add depends on the current modes.
  const current = await refreshSnapshot(config);
  const info = findThermostat(gladys, current, { external_id: externalId });
  if (!info) {
    throw new Error(`Unknown thermostat ${externalId}`);
  }
  const target = Math.min(Math.max(Number(temperature), info.min ?? 5), info.max ?? 35);
  if (!Number.isFinite(target)) {
    throw new Error(`Invalid temperature: ${temperature}`);
  }
  await setVariables(config.host, {
    [`${info.code}_setpoint`]: celsiusToRawSetpoint(current.vars, info.code, target),
  });
  await gladys.publishState(
    gladys.externalIds(DEVICE_TYPE, info.platformId).feature(FEATURE.SETPOINT),
    target,
  );
  return target;
}

/**
 * Switch the away (forced eco) mode of the whole installation.
 */
export async function setAwayMode(config, enabled) {
  await setVariables(config.host, { sys_forced_eco_mode: enabled ? '1' : '0' });
  if (snapshot) {
    snapshot.vars.sys_forced_eco_mode = enabled ? '1' : '0';
    snapshot.system = parseSystem(snapshot.vars);
  }
  return enabled;
}
