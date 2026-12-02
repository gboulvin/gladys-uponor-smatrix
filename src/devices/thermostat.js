// -----------------------------------------------------------------------------
// Device type: THERMOSTAT (one per room of the underfloor heating).
//
// Features: room temperature, humidity (when the thermostat has the sensor),
// target temperature (the one writable feature) and heating demand (is the
// valve open). The controller is read as a whole by src/devices/index.js: this
// file only describes a thermostat and publishes its states.
// -----------------------------------------------------------------------------

import {
  DEVICE_FEATURE_CATEGORIES,
  DEVICE_FEATURE_TYPES,
  DEVICE_FEATURE_UNITS,
  DEVICE_POLL_FREQUENCIES,
} from '@gladysassistant/integration-sdk';

export const DEVICE_TYPE = 'thermostat';

// Fallback range of the target temperature when the controller gives none.
const DEFAULT_MIN = 5;
const DEFAULT_MAX = 35;

// Feature keys, kept in one place so discovery and polling always agree.
export const FEATURE = {
  TEMPERATURE: 'temperature',
  HUMIDITY: 'humidity',
  SETPOINT: 'setpoint',
  HEATING: 'heating',
};

// Scene trigger keys, as declared in the manifest `scene_triggers` field.
// Keys are forever: scenes store them.
export const HEATING_CHANGED_TRIGGER = 'heating_changed';
export const THERMOSTAT_ALARM_TRIGGER = 'thermostat_alarm';

export const thermostat = {
  key: DEVICE_TYPE,
  // Scene triggers fired for the thermostats (checked against the manifest).
  sceneTriggers: [HEATING_CHANGED_TRIGGER, THERMOSTAT_ALARM_TRIGGER],
};

export function deviceExternalId(gladys, info) {
  return gladys.externalIds(DEVICE_TYPE, info.platformId).device;
}

/**
 * Discovery payload of one thermostat (see `parseThermostat`).
 */
export function buildDevice(gladys, info) {
  const ids = gladys.externalIds(DEVICE_TYPE, info.platformId);
  const features = [
    {
      name: 'Temperature',
      external_id: ids.feature(FEATURE.TEMPERATURE),
      category: DEVICE_FEATURE_CATEGORIES.TEMPERATURE_SENSOR,
      type: DEVICE_FEATURE_TYPES.SENSOR.DECIMAL,
      unit: DEVICE_FEATURE_UNITS.CELSIUS,
      min: -20,
      max: 60,
      read_only: true,
      has_feedback: false,
      keep_history: true,
    },
  ];
  if (info.humidity !== null) {
    features.push({
      name: 'Humidity',
      external_id: ids.feature(FEATURE.HUMIDITY),
      category: DEVICE_FEATURE_CATEGORIES.HUMIDITY_SENSOR,
      type: DEVICE_FEATURE_TYPES.SENSOR.INTEGER,
      unit: DEVICE_FEATURE_UNITS.PERCENT,
      min: 0,
      max: 100,
      read_only: true,
      has_feedback: false,
      keep_history: true,
    });
  }
  features.push(
    {
      name: 'Target temperature',
      external_id: ids.feature(FEATURE.SETPOINT),
      category: DEVICE_FEATURE_CATEGORIES.THERMOSTAT,
      type: DEVICE_FEATURE_TYPES.THERMOSTAT.TARGET_TEMPERATURE,
      unit: DEVICE_FEATURE_UNITS.CELSIUS,
      min: info.min ?? DEFAULT_MIN,
      max: info.max ?? DEFAULT_MAX,
      read_only: false,
      has_feedback: true,
      keep_history: true,
    },
    {
      name: 'Heating',
      external_id: ids.feature(FEATURE.HEATING),
      category: DEVICE_FEATURE_CATEGORIES.SWITCH,
      type: DEVICE_FEATURE_TYPES.SWITCH.BINARY,
      min: 0,
      max: 1,
      read_only: true,
      has_feedback: false,
      keep_history: true,
    },
  );
  return {
    name: info.name,
    external_id: ids.device,
    // Gladys polls once a minute at most; the user's refresh interval is
    // applied by skipping polls (see pollController in ./index.js).
    should_poll: true,
    poll_frequency: DEVICE_POLL_FREQUENCIES.EVERY_MINUTES,
    features,
  };
}

/**
 * The states to publish for one thermostat, skipping what the controller does
 * not report (a sensor in error gives no temperature).
 */
export function buildStates(gladys, info) {
  const ids = gladys.externalIds(DEVICE_TYPE, info.platformId);
  const candidates = [
    [FEATURE.TEMPERATURE, info.temperature],
    [FEATURE.HUMIDITY, info.humidity],
    [FEATURE.SETPOINT, info.setpoint],
    [FEATURE.HEATING, info.heating === null ? null : Number(info.heating)],
  ];
  return candidates
    .filter(([, state]) => state !== null)
    .map(([feature, state]) => ({ device_feature_external_id: ids.feature(feature), state }));
}
