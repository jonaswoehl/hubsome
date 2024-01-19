import { initialize } from "../../linkage/client.js";
import { rebuild } from "../../core/cache/session.js";
const core = {
    cache: {
        session: {
            rebuild
        }
    }
}
export default async function() {
    await initialize();
    await core.cache.session.rebuild();
    return true
}