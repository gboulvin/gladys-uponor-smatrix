// -----------------------------------------------------------------------------
// Integration configuration, filled in by the user in Gladys from the
// `config_schema` of the manifest. This module only provides defaults and
// normalizes the received object, so the rest of the code never meets
// `undefined`.
// -----------------------------------------------------------------------------

// Defaults: they MUST stay consistent with the `default` values declared in the
// `config_schema` of the manifest.
export const DEFAULT_CONFIG = {
  // Address of the Uponor Smatrix controller (R-208 / R-167 / X-265 interface)
  // on the home network. Empty until the user fills it in.
  host: '',
  // Seconds between two reads of the controller. Gladys polls at most once a
  // minute: slower intervals are applied by skipping polls.
  poll_frequency: 60,
};

/**
 * Keep only the host name or IP address of what the user typed: they may paste
 * "http://192.168.1.20/" instead of "192.168.1.20".
 * @param {unknown} value raw `host` field
 */
export function normalizeHost(value) {
  return String(value ?? '')
    .trim()
    .replace(/^https?:\/\//i, '')
    .replace(/\/.*$/, '');
}

/**
 * Merge the user config with the defaults.
 * @param {Record<string, unknown>} raw config returned by the SDK
 */
export function normalizeConfig(raw = {}) {
  const frequency = Number(raw.poll_frequency ?? DEFAULT_CONFIG.poll_frequency);
  return {
    ...DEFAULT_CONFIG,
    ...raw,
    host: normalizeHost(raw.host),
    poll_frequency: Number.isFinite(frequency) ? frequency : DEFAULT_CONFIG.poll_frequency,
  };
}
