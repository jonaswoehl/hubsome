import * as core from "../../core/index.js";

export default async function (sessionId, resource, slug, context, options) {
    try {
        const sessionCache = core.cache.session.get(sessionId);
        if (sessionCache[resource] === null) {
            throw "no pages available"
        }
        const indexResource = sessionCache[resource].findIndex(function (item) {
            return item.slug === slug
        })
        if (indexResource === -1) {
            throw "page not found in session cache"
        }
        const themeActive = core.cache.theme.get("data");
        const resourceData = sessionCache[resource][indexResource];
        if (!options || typeof options !== "object") {
            options = {};
        }
        if (!context || typeof context !== "object") {
            context = {};
        }
        const html = await core.engine.frontend.renderString(
            resourceData.html !== null ? resourceData.html : "", Object.assign(sessionCache, {
                ...context,
                ...{
                    themePath: themeActive.file.path_absolute,
                    context: resource
                }
            }),
            options
        )
        return {
            html: html,
            css: resourceData.css,
            js: resourceData.js,
            url: resourceData.url
        }
    } catch(error) {
        throw error
    }
}