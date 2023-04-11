const cache = new Map();
import * as theme from "../../theme/index.js";

function get(key) {
    try {
        const cacheTheme = cache.get(key);
        if (cacheTheme === undefined) {
            return null
        } else {
            return cacheTheme
        }
    } catch(error) {
        throw error
    }
}

function clear() {
    try {
            cache.clear();
            return true
        } catch(error) {
            throw error
        }
}

function initialize() {
    return new Promise(async function(resolve, reject) {
        try {
            // get the theme data
            const themeActive = await theme.active.get();
            cache.set("data", themeActive);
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
            resolve()
        } catch(error) {
            reject(`[core/cache] initializeTheme() error: ${error}`)
        }
    })
}

export {cache, get, clear, initialize}