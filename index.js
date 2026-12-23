// -----------------------------------------------------------------------------
// Entry point of the Gladys external integration.
//
// SDK bootstrap only: the controller logic lives in src/ (src/uponor.js is the
// local protocol, src/devices/ the thermostats). This file:
//   1. instantiates the SDK (connection, auth, reconnection: handled for you);
//   2. registers the event handlers (src/app.js) BEFORE connect();
//   3. connects.
//
// The Gladys supervisor provides GLADYS_HOST_API_URL, GLADYS_INTEGRATION_TOKEN
// and GLADYS_INTEGRATION_SELECTOR: `new GladysIntegration()` reads them.
// -----------------------------------------------------------------------------

import { GladysIntegration, logger } from '@gladysassistant/integration-sdk';
import { registerHandlers } from './src/app.js';

const gladys = new GladysIntegration();
registerHandlers(gladys);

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
