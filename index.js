// -----------------------------------------------------------------------------
// Entry point of the Gladys external integration.
//
// SDK wiring only: the controller logic lives in src/ (src/uponor.js is the
// local protocol, src/devices/ the thermostats). This file:
//   1. instantiates the SDK (connection, auth, reconnection: handled for you);
//   2. registers the event handlers BEFORE connect();
//   3. connects and publishes the discovered devices.
//
// The Gladys supervisor provides GLADYS_HOST_API_URL, GLADYS_INTEGRATION_TOKEN
// and GLADYS_INTEGRATION_SELECTOR: `new GladysIntegration()` reads them.
// -----------------------------------------------------------------------------

import { GladysIntegration, logger } from '@gladysassistant/integration-sdk';
import { normalizeConfig } from './src/config.js';
import {
  buildDiscoveredDevices,
  pollController,
  publishSnapshot,
  refreshSnapshot,
  resetPoll,
  resetState,
  setTargetTemperature,
} from './src/devices/index.js';
import { FEATURE, buildDevice } from './src/devices/thermostat.js';
import { SCENE_ACTIONS } from './src/scenes.js';
import { WIDGETS, refreshWidgets } from './src/widgets.js';

const gladys = new GladysIntegration();

// Current configuration (hot-reloaded via onConfigUpdated).
let config = normalizeConfig();

// --- Discovery: Gladys asks for the list of devices --------------------------
gladys.onScanRequest(async () => {
  logger.info('onScanRequest -> publishing the thermostats of the controller');
  await gladys.publishDiscoveredDevices(await buildDiscoveredDevices(gladys, config));
});

// --- Command: the user changes a target temperature --------------------------
gladys.onSetValue(async (device, feature, value) => {
  logger.info(`onSetValue <- ${feature.external_id} = ${value}`);
  if (!feature.external_id.endsWith(`:${FEATURE.SETPOINT}`)) {
    // Throw: the SDK sends a success:false acknowledgement to Gladys.
    throw new Error(`${feature.external_id} cannot be changed`);
  }
  await setTargetTemperature(gladys, config, device.external_id, value);
});

// --- Polling: Gladys asks to refresh a device --------------------------------
// One read of the controller serves every thermostat, at the interval the user
// chose in the configuration.
gladys.onPoll(async (device) => {
  if (!(await pollController(gladys, config))) {
    logger.debug(`onPoll skipped (not due) for ${device.external_id}`);
  }
});

// --- Manifest actions: buttons in the Configuration screen -------------------
gladys.onAction('test_connection', async () => {
  logger.info('Action test_connection');
  const { thermostats, system } = await refreshSnapshot(config);
  const model = system.model ?? '?';
  return {
    en: `Connected (${model}): ${thermostats.length} thermostat(s) found.`,
    fr: `Connecté (${model}) : ${thermostats.length} thermostat(s) trouvé(s).`,
    de: `Verbunden (${model}): ${thermostats.length} Thermostat(e) gefunden.`,
    es: `Conectado (${model}): ${thermostats.length} termostato(s) encontrado(s).`,
  };
});

// --- Scene actions -----------------------------------------------------------
for (const [actionKey, handler] of Object.entries(SCENE_ACTIONS)) {
  gladys.onSceneAction(actionKey, (fields) => handler(gladys, { fields, config }));
}

// --- Dashboard widgets -------------------------------------------------------
for (const [widgetKey, widget] of Object.entries(WIDGETS)) {
  gladys.onWidgetGet(widgetKey, (request) => widget.get(gladys, { ...request, config }));
  if (typeof widget.action === 'function') {
    gladys.onWidgetAction(widgetKey, (actionKey, params, { settings }) =>
      widget.action(gladys, { actionKey, params, settings, config }),
    );
  }
}

// --- Configuration updated by the user ---------------------------------------
gladys.onConfigUpdated(async (newConfig) => {
  logger.info('onConfigUpdated -> new configuration received');
  config = normalizeConfig(newConfig);
  // A new address means another installation: forget what was observed.
  resetState();
  resetPoll();
  await initialize();
});

// --- Connection lifecycle ----------------------------------------------------
// The SDK logs the WebSocket lifecycle itself.
gladys.on('connected', async () => {
  config = normalizeConfig(await gladys.getConfig().catch(() => ({})));
  await initialize();
});

// Publish the thermostats and their states, then report the application-level
// status shown in the Configuration screen. An unreachable controller is not
// fatal: the status says so, and the next poll retries.
async function initialize() {
  if (!config.host) {
    await gladys.setConnectionStatus(false, {
      en: 'Enter the address of the Uponor controller in the configuration.',
      fr: "Saisissez l'adresse du contrôleur Uponor dans la configuration.",
      de: 'Geben Sie die Adresse des Uponor-Reglers in der Konfiguration ein.',
      es: 'Introduzca la dirección del controlador Uponor en la configuración.',
    });
    return;
  }
  try {
    const current = await refreshSnapshot(config);
    await gladys.publishDiscoveredDevices(
      current.thermostats.map((info) => buildDevice(gladys, info)),
    );
    // The first reading of a session is not a change: no scene event.
    await publishSnapshot(gladys, current, { events: false });
    refreshWidgets(gladys);
    await gladys.setConnectionStatus(true);
  } catch (err) {
    logger.error('Initialization failed', err);
    await gladys
      .setConnectionStatus(false, {
        en: 'The Uponor controller does not answer, check its address.',
        fr: 'Le contrôleur Uponor ne répond pas, vérifiez son adresse.',
        de: 'Der Uponor-Regler antwortet nicht, prüfen Sie die Adresse.',
        es: 'El controlador Uponor no responde, compruebe su dirección.',
      })
      .catch(() => {});
  }
}

// --- Graceful shutdown -------------------------------------------------------
gladys.handleShutdown((signal) => {
  logger.info(`Received ${signal} -> graceful shutdown`);
});

// --- Startup -----------------------------------------------------------------
logger.info('Starting the Uponor Smatrix integration...');
gladys.connect().catch((err) => {
  logger.error('Initial connection failed', err);
  process.exit(1);
});
