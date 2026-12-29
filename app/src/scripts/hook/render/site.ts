import type {
    Environment,
    SessionId,
    SessionIssuer,
    Site,
    Slug
} from "@src/types/index.js";

import path from "path";

import core from "@src/scripts/core/index.js";
import route from "@src/scripts/route/index.js";
import session from "@src/scripts/session/index.js";
import { getRenderingSiteLayout, getRenderingSiteView } from "@src/scripts/theme/active.js";
import * as config from "@src/config.js";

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
    const resourceAliasRequested = (context.connection ?? sessionCache.connection)?.request?.resource_alias ?? null;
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
                await route.inject.getSiteFooter(site, sessionId, context.connection?.client_uuid)
        }
    });
    // the view of the theme with the content of the page in it, inside the layout - as the http route renders it, so a
    // refresh by a listener gives the page a load gives. without an explicit layout it is resolved from the site data
    const html = await core.engine.frontend.renderViewFromFile(
        path.join(config.app.theme.path_absolute, themeActive.file.name, "views", `${getRenderingSiteView(site)}.hbs`),
        {
            ...contextRender,
            slug,
            layout: options.layout ?? getRenderingSiteLayout(site),
            compile: {
                content: site.html ?? ""
            },
            data: options.data ?? {},
            // the compiled view and layout, as the http route keeps them in production - a hot reload of a view starts a
            // new engine, which compiles them anew
            cache: core.engine.frontend.config.cache
        }
    );
    return {
        html,
        css: site.css,
        js: site.js,
        url: site.url
    };
}
