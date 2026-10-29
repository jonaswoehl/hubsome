/**
 * reads the content/themes directory and initializes all valid themes to the database that are not initialized yet
 */

import { registerThemes } from "@src/scripts/theme/initialize.js";

await registerThemes({ 
    log: true 
});
process.exit(0);