import * as core from "../../core/index.js";

export default async function (sessionId, resource, slug, context, options, target) {
    try {
        if (!target) {
            target = "frontend"
        }
        const sessionCache = core.cache.session.get(sessionId, target, false);
        if (!sessionCache[resource]) {
            throw "no pages available"
        }
        const indexResource = sessionCache[resource].findIndex(function (item) {
            return item.slug === slug
        })
        if (indexResource === -1) {
            throw "page not found in session cache"
        }
        const themeActive = core.cache.theme.get("data");
        const resourceData = structuredClone(sessionCache[resource][indexResource]);
        if (!options || typeof options !== "object") {
            options = {};
        }
        if (!context || typeof context !== "object") {
            context = {};
        }
        const contextRender = Object.assign(context, {
            themePath: themeActive.file.path_absolute,
            context: resource
        })
        const html = await core.engine.frontend.renderString(
            resourceData.html ?? "", 
            contextRender,
            options
        )
        return {
            html,
            css: resourceData.css,
            js: resourceData.js,
            url: resourceData.url
        }
    } catch(error) {
        throw error
    }
}