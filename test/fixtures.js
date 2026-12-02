// A fake Uponor controller for the tests: `globalThis.fetch` is replaced, so
// nothing touches the network.

const raw = (celsius) => Math.round(celsius * 18 + 320);

export function makeVariables() {
  return {
    sys_controller_1_presence: '1',
    sys_heat_cool_mode: '0',
    sys_cooling_available: '0',
    sys_forced_eco_mode: '0',
    cust_SW_version_update: 'Smatrix Wave_1.2',
    C1_stat_general_system_alarm: '0',
    C1_thermostat_1_presence: '1',
    C1_thermostat_1_id: '1001',
    cust_C1_T1_name: 'Living room',
    C1_T1_room_temperature: String(raw(21)),
    C1_T1_setpoint: String(raw(22)),
    C1_T1_minimum_setpoint: String(raw(5)),
    C1_T1_maximum_setpoint: String(raw(35)),
    C1_T1_rh: '45',
    C1_T1_eco_offset: '36',
    C1_T1_stat_cb_actuator: '0',
    C1_thermostat_2_presence: '1',
    C1_thermostat_2_id: '1002',
    cust_C1_T2_name: 'Bedroom',
    C1_T2_room_temperature: String(raw(19.5)),
    C1_T2_setpoint: String(raw(18)),
    C1_T2_minimum_setpoint: String(raw(5)),
    C1_T2_maximum_setpoint: String(raw(35)),
    C1_T2_eco_offset: '36',
    C1_T2_stat_cb_actuator: '1',
    C1_thermostat_3_presence: '0',
  };
}

/**
 * Replace `fetch` with a controller serving `vars`; writes update `vars`.
 * @returns {{ requests: { action: string, body: any }[] }}
 */
export function mockController(t, vars, { fail = false } = {}) {
  const requests = [];
  t.mock.method(globalThis, 'fetch', async (url, init) => {
    const action = init.headers['x-jnap-action'].split('/').pop();
    const body = JSON.parse(init.body);
    requests.push({ url, action, body });
    if (fail) {
      return { ok: false, status: 500, json: async () => ({}) };
    }
    if (action === 'SetAttributes') {
      for (const { waspVarName, waspVarValue } of body.vars) {
        vars[waspVarName] = waspVarValue;
      }
      return { ok: true, status: 200, json: async () => ({ result: 'OK' }) };
    }
    const list = Object.entries(vars).map(([waspVarName, waspVarValue]) => ({
      waspVarName,
      waspVarValue,
    }));
    return { ok: true, status: 200, json: async () => ({ output: { vars: list } }) };
  });
  return { requests };
}
