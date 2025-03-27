import * as core from "../core/index.js";

/**
 *
 * @param {string} token
 * @returns {URL}
 */
function create(token) {
    const setting = core.cache.core.get("setting");
    return new URL(`/signin/${token}`, setting.core.link.root.url);
}

export { create };
