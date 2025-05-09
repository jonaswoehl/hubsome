import * as core from "../core/index.js";

/**
 *
 * @param {string} extensionId
 * @returns {Promise<import("@hubsome/types").Extension>}
 */
async function get(extensionId) {
    const themeActive = core.cache.theme.get("data");
    if (!themeActive) {
        throw "no active theme found";
    }
    const extensionAll = await import(
        `../../content/themes/${themeActive.file.name}/extensions/index.js`
    );
    if (extensionId in extensionAll === false) {
        throw "extension not found";
    }
    return extensionAll[extensionId];
}

export { get };
