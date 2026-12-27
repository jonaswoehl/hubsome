import theme from "@src/scripts/theme/index.js";
import { setEditorCardStyle } from "@src/scripts/editor/editor-card.js";
import type { ListenerFrontend, Theme } from "@types";

type CacheKeys = "data" | "view" | "layout" | "helper" | "listener";

export const cache: Map<CacheKeys, object> = new Map();

export let active: Theme;

export function get(key: "layout" | "view"): string[] | null;
export function get(key: "data"): Theme | null;
export function get(key: "listener"): Record<string, ListenerFrontend> | null;
export function get(
    key: "helper"
): Record<string, (...args: any) => void> | null;
export function get(
    key: CacheKeys
): Theme | Record<string, any> | Record<string, any>[] | string[] | null {
    const cacheTheme = cache.get(key);
    if (!cacheTheme) {
        return null;
    }
    return cacheTheme;
}

/**
 * clears the theme cache
 */
export function clear() {
    cache.clear();
}

/**
 * rebuilds the theme cache
 */
export async function initialize(): Promise<void> {
    try {
        cache.clear();
        // get the theme data
        const themeActive = await theme.active.get();
        themeActive.config = await theme.active.readConfig(themeActive);
        setEditorCardStyle({ theme: themeActive.config?.setting?.editor?.default_styles !== false });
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
    } catch (error) {
        throw `[core/cache] initializeTheme() error: ${error}`;
    }
}
