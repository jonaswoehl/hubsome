import core from "@src/scripts/core/index.js";

/**
 * reinitializes all connected linkages
 */
export default async function (): Promise<void> {
    await core.cache.core.initialize();
    await core.cache.session.rebuild();
}
