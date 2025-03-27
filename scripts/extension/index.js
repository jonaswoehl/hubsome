import * as core from "../core/index.js";

/**
 *
 * @param {string} extensionId
 * @returns {Promise<import("@hubsome/types").Extension>}
 */
function get(extensionId) {
    return new Promise(async function (resolve, reject) {
        try {
            const themeActive = core.cache.theme.get("data");
            if (themeActive === null) {
                throw "no active theme found";
            }
            const extensionAll = await import(
                `../../content/themes/${themeActive.file.name}/extensions/index.js`
            );
            if (extensionId in extensionAll === false) {
                throw "extension not found";
            }
            resolve(extensionAll[extensionId]);
        } catch (error) {
            reject(error);
        }
    });
}

export { get };
