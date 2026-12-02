// -----------------------------------------------------------------------------
// Dashboard widget: the heating overview.
//
// Live tiles bound to the room temperatures (they follow the published states
// without any nudge), computed rows for what no feature carries (mode, away,
// thermostats in error) and a button to switch the away mode.
// -----------------------------------------------------------------------------

import { createLogger, WIDGET_COLORS } from '@gladysassistant/integration-sdk';
import { getSnapshot, setAwayMode } from './devices/index.js';
import { DEVICE_TYPE, FEATURE } from './devices/thermostat.js';
import { STATUS_OK } from './uponor.js';

const logger = createLogger({ name: 'widgets' });

// Widget key, as declared in the manifest `widgets` field.
export const HEATING_OVERVIEW_WIDGET = 'heating_overview';

// Keys of the `button` actions the content declares.
const ACTIONS = { SET_AWAY: 'set_away' };

// The content budget allows 6 tiles.
const MAX_TILES = 6;

const text = (en, fr, de, es) => ({ en, fr, de, es });

export const WIDGETS = {
  [HEATING_OVERVIEW_WIDGET]: {
    async get(gladys, { config }) {
      logger.debug(`onWidgetGet <- ${HEATING_OVERVIEW_WIDGET}`);
      let current;
      try {
        current = await getSnapshot(config, 30_000);
      } catch (err) {
        logger.warn(`Controller unreachable: ${err.message}`);
        return {
          ttl_seconds: 60,
          components: [
            {
              type: 'status',
              items: [
                {
                  label: text('Controller', 'Contrôleur', 'Regler', 'Controlador'),
                  icon: 'wifi-off',
                  value: text('Unreachable', 'Injoignable', 'Nicht erreichbar', 'Inaccesible'),
                  color: WIDGET_COLORS.DANGER,
                },
              ],
            },
          ],
        };
      }
      const { system, thermostats } = current;
      const inError = thermostats.filter((info) => info.status !== STATUS_OK).length;
      const mode = system.cooling
        ? text('Cooling', 'Rafraîchissement', 'Kühlen', 'Refrigeración')
        : text('Heating', 'Chauffage', 'Heizen', 'Calefacción');
      return {
        ttl_seconds: 60,
        components: [
          ...thermostats.slice(0, MAX_TILES).map((info) => ({
            type: 'value',
            label: info.name.slice(0, 24),
            icon: 'thermometer',
            device_feature: gladys
              .externalIds(DEVICE_TYPE, info.platformId)
              .feature(FEATURE.TEMPERATURE),
          })),
          {
            type: 'status',
            items: [
              {
                label: text('Mode', 'Mode', 'Modus', 'Modo'),
                icon: 'sun',
                value: mode,
                color: WIDGET_COLORS.NEUTRAL,
              },
              {
                label: text('Away mode', 'Mode absent', 'Abwesenheit', 'Modo ausente'),
                icon: 'home',
                value: system.away
                  ? text('On', 'Activé', 'An', 'Activado')
                  : text('Off', 'Désactivé', 'Aus', 'Desactivado'),
                color: system.away ? WIDGET_COLORS.INFO : WIDGET_COLORS.NEUTRAL,
              },
              {
                label: text(
                  'Thermostats in error',
                  'Thermostats en erreur',
                  'Thermostate mit Fehler',
                  'Termostatos con error',
                ),
                icon: 'alert-triangle',
                value: inError,
                color: inError > 0 ? WIDGET_COLORS.DANGER : WIDGET_COLORS.SUCCESS,
              },
            ],
          },
          // `params` are declared here and sent back as-is: the handler never
          // receives user input.
          {
            type: 'button',
            label: system.away
              ? text('Back home', 'Je suis rentré', 'Zurück', 'Volver')
              : text('Away mode', 'Mode absent', 'Abwesenheit', 'Modo ausente'),
            icon: 'home',
            style: 'secondary',
            action: { key: ACTIONS.SET_AWAY, params: { enabled: !system.away } },
          },
        ],
      };
    },

    async action(gladys, { actionKey, params, config }) {
      logger.info(`onWidgetAction <- ${HEATING_OVERVIEW_WIDGET}.${actionKey}`);
      if (actionKey === ACTIONS.SET_AWAY) {
        const enabled = await setAwayMode(config, params.enabled === true);
        return enabled
          ? text('Away mode on', 'Mode absent activé', 'Abwesenheit an', 'Modo ausente activado')
          : text(
              'Away mode off',
              'Mode absent désactivé',
              'Abwesenheit aus',
              'Modo ausente desactivado',
            );
      }
      // Throwing acks the action as failed: the message reaches the user.
      throw new Error(`Unknown widget action: ${actionKey}`);
    },
  },
};

/**
 * Freshness nudge: ask the core to re-pull every widget now instead of waiting
 * for the content TTL (fire-and-forget, rate-limited core-side).
 */
export function refreshWidgets(gladys) {
  for (const key of Object.keys(WIDGETS)) {
    gladys.requestWidgetRefresh(key);
  }
}
