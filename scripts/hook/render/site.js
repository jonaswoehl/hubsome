import * as core from "../../core/index.js";
import { getIssuer } from "../../session/registry.js";

/**
 * renders a site if it is available for the provided session id
 * @param {import("@hubsome/types").SessionId} sessionId
 * @param {import("@hubsome/types").ResourceIdentifier} resource
 * @param {import("@hubsome/types").Slug} slug
 * @param {object} [context]
 * @param {object} [options]
 * @param {import("@hubsome/types").Environment} [target]
 * @returns {Promise<{html:string,css:string|null,js:string|null,url:string}>}
 */
export default async function (
    sessionId,
    resource,
    slug,
    context,
    options,
    target
) {
    try {
        if (!target) {
            target = "frontend";
        }
        const issuer = getIssuer(sessionId, target);
        const sessionCache = core.cache.session.get(sessionId, target, false);
        const sessionCacheSource =
            issuer?.resource && issuer?.resource !== "guest"
                ? sessionCache.session[issuer.resource][resource]
                : sessionCache[resource];
        if (!sessionCacheSource) {
            throw "no pages available";
        }
        const indexResource = sessionCacheSource.findIndex(function (item) {
            return item.slug === slug;
        });
        if (indexResource === -1) {
            throw "page not found in session cache";
        }
        const themeActive = core.cache.theme.get("data");
        const resourceData = structuredClone(sessionCacheSource[indexResource]);
        if (!options || typeof options !== "object") {
            options = {};
        }
        if (!context || typeof context !== "object") {
            context = {};
        }
        const contextRender = Object.assign(context, {
            themePath: themeActive.file.path_absolute,
            context: resource
        });
        const html = await core.engine.frontend.renderString(
            resourceData.html ?? "",
            contextRender,
            options
        );
        return {
            html,
            css: resourceData.css,
            js: resourceData.js,
            url: resourceData.url
        };
    } catch (error) {
        throw error;
    }
}
