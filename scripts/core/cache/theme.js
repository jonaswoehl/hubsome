const cache = new Map();
import * as theme from "../../theme/index.js";
let active;

/**
 * 
 * @param {"data" | "view" | "layout" | "helper" | "listener"} key the requested data identifier
 * @returns {object | any[]}
 */
function get(key) {
    try {
        const cacheTheme = cache.get(key);
        if (!cacheTheme) {
            return null
        }
        return cacheTheme
    } catch(error) {
        throw error
    }
}

/**
 * clears the theme cache
 */
function clear() {
    try {
            cache.clear();
        } catch(error) {
            throw error
        }
}

/**
 * rebuilds the theme cache
 * @returns {Promise<void>}
 */
async function initialize() {
    try {
        cache.clear();
        // get the theme data
        const themeActive = await theme.active.get();
        cache.set("data", themeActive);
        active = themeActive;
        // get all view files in the theme
        const view = await theme.active.getView(themeActive);
        cache.set("view", view);
        // get all layout files in the theme
        const layout = await theme.active.getLayout(themeActive);
        cache.set("layout", layout);
        // get all helper functions
        const helper = await theme.active.getHelper(themeActive);
        cache.set("helper", helper);
        // get all listener functions
        const listener = await theme.active.getListener(themeActive);
        cache.set("listener", listener);
    } catch(error) {
        throw `[core/cache] initializeTheme() error: ${error}`
    }
}

export {
    cache, 
    get, 
    clear, 
    initialize,
    active
}