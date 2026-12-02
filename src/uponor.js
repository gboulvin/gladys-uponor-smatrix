// -----------------------------------------------------------------------------
// Local client of the Uponor Smatrix controller (the "JNAP" interface of the
// Smatrix Wave / Base / Move Pulse family): everything goes through
// `POST http://<host>/JNAP/`, the action being named in an HTTP header and the
// controller answering with its "wasp variables" (name -> string value).
//
// This module holds the protocol and the unit conversions only; no Gladys code.
// Tests never reach the network: they replace `globalThis.fetch`.
// -----------------------------------------------------------------------------

const ACTION_BASE = 'http://phyn.com/jnap/uponorsky/';
const REQUEST_TIMEOUT_MS = 8000;

// The thermostat sends a value above this raw reading when its air sensor
// fails (a temperature of about 250 degrees).
export const TOO_HIGH_TEMP_LIMIT = 4508;

// Error codes of a thermostat, in the order they are checked. Each maps a
// variable (suffix after `C1_T1_`, `C1_` for the controller-wide one) to the
// status key exposed to scenes.
const STATUS_VARIABLES = [
  ['battery', '_stat_battery_error'],
  ['valve', '_stat_valve_position_err'],
  ['general', null], // controller-wide: C1_stat_general_system_alarm
  ['air_sensor', '_stat_air_sensor_error'],
  ['external_sensor', '_stat_external_sensor_err'],
  ['humidity_sensor', '_stat_rh_sensor_error'],
  ['rf', '_stat_rf_error'],
  ['tamper', '_stat_tamper_alarm'],
];

export const STATUS_OK = 'ok';
export const STATUS_KEYS = [STATUS_OK, ...STATUS_VARIABLES.map(([key]) => key), 'api'];

async function jnap(host, action, body) {
  if (!host) {
    throw new Error('The controller address is not configured.');
  }
  const response = await fetch(`http://${host}/JNAP/`, {
    method: 'POST',
    headers: { 'x-jnap-action': `${ACTION_BASE}${action}` },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });
  if (!response.ok) {
    throw new Error(`The controller answered HTTP ${response.status}.`);
  }
  return response.json();
}

/**
 * Read every variable of the controller.
 * @returns {Promise<Record<string, string>>} name -> raw string value
 */
export async function getVariables(host) {
  const data = await jnap(host, 'GetAttributes', {});
  const vars = data?.output?.vars;
  if (!Array.isArray(vars)) {
    throw new Error('Unexpected answer: this does not look like an Uponor Smatrix controller.');
  }
  return Object.fromEntries(vars.map((entry) => [entry.waspVarName, entry.waspVarValue]));
}

/**
 * Write variables (name -> value) on the controller.
 */
export async function setVariables(host, values) {
  const vars = Object.entries(values).map(([name, value]) => ({
    waspVarName: name,
    waspVarValue: String(value),
  }));
  const answer = await jnap(host, 'SetAttributes', { vars });
  if (answer?.result !== undefined && answer.result !== 'OK') {
    throw new Error(`The controller refused the change: ${JSON.stringify(answer)}`);
  }
}

// --- Unit conversions -------------------------------------------------------
// The controller speaks tenths of Fahrenheit above 32: raw = 18 * C + 320.

export const rawToCelsius = (raw) => Math.round(((Number(raw) - 320) / 18) * 10) / 10;

const has = (vars, name) => vars[name] !== undefined && vars[name] !== '';

// --- System-wide state ------------------------------------------------------

/**
 * State shared by all the thermostats.
 */
export function parseSystem(vars) {
  return {
    cooling: vars.sys_heat_cool_mode === '1',
    coolingAvailable: vars.sys_cooling_available === '1',
    away: vars.sys_forced_eco_mode === '1',
    model: has(vars, 'cust_SW_version_update') ? vars.cust_SW_version_update.split('_')[0] : null,
  };
}

// --- Thermostats ------------------------------------------------------------

/**
 * Codes of the thermostats present on the installation ("C1_T1" = controller
 * 1, thermostat 1), up to 4 controllers of 12 thermostats.
 */
export function listThermostatCodes(vars) {
  const codes = [];
  for (let c = 1; c <= 4; c += 1) {
    if (has(vars, `sys_controller_${c}_presence`) && vars[`sys_controller_${c}_presence`] !== '1') {
      continue;
    }
    for (let t = 1; t <= 12; t += 1) {
      if (vars[`C${c}_thermostat_${t}_presence`] === '1') {
        codes.push(`C${c}_T${t}`);
      }
    }
  }
  return codes;
}

// Setback currently applied on top of the thermostat setpoint (eco mode, away
// mode, cooling offset), in raw units: the controller stores setpoint + setback.
function activeSetback(vars, code, temperature) {
  const system = parseSystem(vars);
  const min = limit(vars, code, 'minimum');
  const max = limit(vars, code, 'maximum');
  if (temperature === min || temperature === max) {
    return 0;
  }
  let setback = 0;
  if (system.cooling && has(vars, 'sys_heat_cool_offset')) {
    setback -= Number(vars.sys_heat_cool_offset);
  }
  const eco = Number(vars[`${code}_eco_offset`] ?? 0);
  if (isEco(vars, code) || system.away) {
    setback += system.cooling ? -eco : eco;
  }
  return setback;
}

function isEco(vars, code) {
  const ecoOffset = Number(vars[`${code}_eco_offset`] ?? 0);
  if (ecoOffset === 0) {
    return false;
  }
  return (
    vars[`${code}_stat_cb_comfort_eco_mode`] === '1' || vars.cust_Temporary_ECO_Activation === '1'
  );
}

function limit(vars, code, which) {
  const name = `${code}_${which}_setpoint`;
  return has(vars, name) ? rawToCelsius(vars[name]) : null;
}

function statusOf(vars, code) {
  const controller = code.slice(0, 3); // "C1_"
  for (const [key, suffix] of STATUS_VARIABLES) {
    const name = suffix === null ? `${controller}stat_general_system_alarm` : `${code}${suffix}`;
    if (vars[name] === '1') {
      return key;
    }
  }
  if (
    has(vars, `${code}_room_temperature`) &&
    Number(vars[`${code}_room_temperature`]) > TOO_HIGH_TEMP_LIMIT
  ) {
    return 'api';
  }
  return STATUS_OK;
}

/**
 * Read one thermostat from the variables.
 * @param {Record<string, string>} vars
 * @param {string} code e.g. "C1_T1"
 */
export function parseThermostat(vars, code) {
  // The id variable is `C1_thermostat_1_id` on the installations seen so far;
  // the Home Assistant integration builds `C1_thermostat1_id`: accept both.
  const [, controller, index] = code.match(/^(C\d+)_T(\d+)$/);
  const hardwareId = [`${controller}_thermostat_${index}_id`, `${controller}_thermostat${index}_id`]
    .map((name) => vars[name])
    .find((value) => value !== undefined && value !== '');
  const rawTemperature = vars[`${code}_room_temperature`];
  const temperature =
    has(vars, `${code}_room_temperature`) && Number(rawTemperature) <= TOO_HIGH_TEMP_LIMIT
      ? rawToCelsius(rawTemperature)
      : null;
  const humidity =
    has(vars, `${code}_rh`) && Number(vars[`${code}_rh`]) > 0 ? Number(vars[`${code}_rh`]) : null;

  let setpoint = null;
  if (has(vars, `${code}_setpoint`)) {
    const nominal = Math.floor((Number(vars[`${code}_setpoint`]) - 320) / 1.8) / 10;
    const setback = activeSetback(vars, code, nominal);
    setpoint = Math.floor((Number(vars[`${code}_setpoint`]) - setback - 320) / 1.8) / 10;
  }

  return {
    code,
    // The id the controller gives the thermostat is stable: it becomes the
    // external id. The position code is the fallback for old firmwares.
    platformId: hardwareId ?? code,
    name: has(vars, `cust_${code}_name`) ? vars[`cust_${code}_name`] : code,
    temperature,
    humidity,
    setpoint,
    min: limit(vars, code, 'minimum'),
    max: limit(vars, code, 'maximum'),
    heating: has(vars, `${code}_stat_cb_actuator`)
      ? vars[`${code}_stat_cb_actuator`] === '1'
      : null,
    eco: isEco(vars, code),
    status: statusOf(vars, code),
  };
}

/**
 * Raw value to write so that the thermostat aims for `temperature` degrees.
 */
export function celsiusToRawSetpoint(vars, code, temperature) {
  return Math.trunc(temperature * 18 + activeSetback(vars, code, temperature) + 320);
}
