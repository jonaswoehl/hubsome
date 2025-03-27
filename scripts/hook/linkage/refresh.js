import { initialize } from "../../linkage/client.js";
import { rebuild } from "../../core/cache/session.js";
const core = {
    cache: {
        session: {
            rebuild
        }
    }
};

/**
 * reinitializes all connected linkages
 * @returns {Promise<void>}
 */
export default async function () {
    await initialize();
    await core.cache.session.rebuild();
}
