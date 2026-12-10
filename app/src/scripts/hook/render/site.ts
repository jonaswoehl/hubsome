import type {
    Environment,
    SessionId,
    SessionIssuer,
    Site,
    Slug
} from "@src/types/index.js";

import core from "@src/scripts/core/index.js";
import route from "@src/scripts/route/index.js";
import session from "@src/scripts/session/index.js";
import { getRenderingSiteLayout } from "@src/scripts/theme/active.js";

/**
 * renders a site if it is available for the provided session id
 */
export default async function (
    sessionId: SessionId,
    resource: "page" | "post",
    slug: Slug,
    context?: Record<string, any>,
    options?: Record<string, any>,
    target?: Environment
): Promise<{
    html: string;
    css: string | null;
    js: string | null;
    url: string;
}> {
    if (!target) {
        target = "frontend";
    }
    const issuer = session.registry.getIssuer(sessionId, target);
    const sessionCache = core.cache.session.get(sessionId, target, false);
    if (!sessionCache) {
        throw `session with id ${sessionId} not found`;
    }
    const sessionCacheSource: Site[] =
        issuer?.resource && issuer?.resource !== "guest"
            ? sessionCache.session[session.memberTemplate.getSessionSlot(issuer.resource)]?.[resource as SessionIssuer]
            : sessionCache[resource as SessionIssuer];
    if (!sessionCacheSource) {
        throw "no pages available";
    }
    const site = sessionCacheSource.find(function (item) {
        return item.slug === slug;
    });
    if (!site) {
        throw `${resource} with slug ${slug} not found in session cache`;
    }
    const themeActive = core.cache.theme.get("data");
    if (!themeActive) {
        throw `no active theme found`;
    }
    if (!options || typeof options !== "object") {
        options = {};
    }
    if (!context || typeof context !== "object") {
        context = {};
    }
    const resourceAliasRequested = sessionCache.connection?.request?.resource_alias ?? null;
    const resourceAlias =
        resourceAliasRequested?.page_uuid === site.uuid
            ? resourceAliasRequested
            : null;
    const contextRender = Object.assign(context, {
        themePath: themeActive.file.path_absolute,
        context: resource,
        inject: {
            header: route.inject.getSiteHeader(site, resourceAlias, sessionId),
            footer:
                context.inject?.footer ??
                route.inject.getSiteFooter(site, sessionId)
        }
    });
    const html = await core.engine.frontend.renderString(
        site.html ?? "",
        contextRender,
        {
            ...options,
            // if no layout was requested explicitly, resolve it from the site data just like the http route does
            layout: options.layout ?? getRenderingSiteLayout(site)
        }
    );
    return {
        html: route.inject.getSiteHtml(html),
        css: site.css,
        js: site.js,
        url: site.url
    };
}
