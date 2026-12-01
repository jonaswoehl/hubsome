import type { HelperOptions, HTTPRequest, HTTPResponse, Page } from "@types";
import type { NextFunction } from "express";

import core from "@src/scripts/core/index.js";
import shared from "@src/scripts/shared/index.js";
import route from "@src/scripts/route/index.js";
import theme from "@src/scripts/theme/index.js";
import { getRenderingSiteLayout } from "@src/scripts/theme/active.js";
import { getDefault } from "@src/scripts/locale/shared.js";
import { withoutUnpublishedTag } from "@src/scripts/shared/tag.js";

/**
 * the page a default page slug resolves to for the locale of the request
 */
function getDefaultPage(slug: "share" | "status", locale: string | null): Page {
    if (locale && locale !== getDefault()) {
        const localized = core.cache.core.get<Page>("page", locale)?.find(item => item.slug === slug);
        if (localized) {
            return localized;
        }
    }
    return core.cache.core.getResourceByKey<Page>("page", "slug", slug);
}

/**
 * renders a page of the instance the way the site route renders it
 */
function renderPage(
    req: HTTPRequest,
    res: HTTPResponse,
    siteData: Page,
    context: Record<string, any>
): void {
    res.locals.connection.request.resource = siteData._resource;
    res.locals.connection.request.resource_uuid = siteData.uuid;
    res.locals.connection.request.resource_slug = siteData.slug;
    res.locals.connection.request.site = withoutUnpublishedTag(siteData);
    res.locals.inject = {
        header: route.inject.getSiteHeader(siteData, null),
        footer: route.inject.getSiteFooter(siteData, req.sessionID)
    };
    // the share context goes into the cached session as well, so a listener refreshing the page
    // renders it with the same data the first request had
    Object.assign(res.locals, context);
    core.cache.session.set(req.sessionID, res.locals, "frontend");
    res.render(theme.active.getRenderingSiteView(siteData), {
        layout: getRenderingSiteLayout(siteData),
        slug: siteData.slug,
        compile: {
            content: siteData.html ?? ""
        },
        data: {
            context: siteData
        },
        ...context
    });
}

/**
 * renders a share link resolved by the functional share route (routes/functional/share.ts) - a step
 * of the frontend pipeline, as the page needs the session and the context the pipeline sets up.
 * requests without a resolved share pass on to the site route.
 *
 * the content is the `share` page of the instance, created by the setup
 */
export function renderShare(req: HTTPRequest, res: HTTPResponse, next: NextFunction): void {
    const request = req.share;
    if (!request) {
        return next();
    }
    const locale = res.locals.connection?.request?.locale ?? null;
    try {
        if (request.error) {
            throw request.error;
        }
        const sharePage = getDefaultPage("share", locale);
        if (!sharePage.published) {
            throw new shared.status.Status(404, null, "share page not published");
        }
        const { 
            share, 
            data, 
            file_tree: fileTree, 
            path: pathRequest 
        } = request;
        const context: Record<string, any> = {
            share,
            share_resource: data
        };
        if (share.resource === "file") {
            context.helpers = {
                file: function (options: HelperOptions) {
                    let frame;
                    if (options.data) {
                        frame = core.engine.frontend.handlebars.createFrame(options.data);
                    }
                    frame.request = {
                        path: pathRequest,
                        token: share.token
                    };
                    return options.fn(fileTree, {
                        data: frame
                    });
                }
            };
        }
        return renderPage(req, res, sharePage, context);
    } catch (error) {
        try {
            const status = error instanceof shared.status.Status
                ? error
                : new shared.status.Status(404, null, typeof error === "string" ? error : null);
            res.status(status.code);
            return renderPage(req, res, getDefaultPage("status", locale), { status });
        } catch (statusError) {
            console.trace(statusError);
            res.sendStatus(404);
        }
    }
}
