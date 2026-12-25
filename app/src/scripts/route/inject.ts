import escapeHtml from "escape-html";
import * as config from "@src/config.js";
import core from "@src/scripts/core/index.js";
import { getUrl, getResourceUrl } from "./site.js";
import locale from "@src/scripts/locale/index.js";
import { getSessionLocale } from "@src/scripts/locale/session.js";

import { media } from "../helper/index.js";
import { excludeFromSitemap } from "../../routes/frontend/sitemap.js";
import { getEditorCardStyleLink } from "../editor/style.js";
import { removeUnusedEditorCardStyle } from "../editor/editor-card.js";
import { getNonceAttribute } from "@src/scripts/shared/csp.js";
import { getConsentBanner } from "../theme/consent.js";
import type {
    Business,
    ScriptPosition,
    SessionId,
    Setting,
    SharedTemplate,
    Site
} from "@src/types/index.js";
const helper = {
    media
};

function getMetaAuthor(): string {
    let metaTag = "";
    const setting = core.cache.core.get<Setting>("setting");
    if (setting.core.brand.business.uuid) {
        metaTag = `<meta name="author" content="${(setting.core.brand.business as Business).alias ?? (setting.core.brand.business as Business).name ?? ""}">`;
    }
    return metaTag;
}

/**
 * the excerpt of a post as text - it is the html of the editor (`excerpt_html`), a meta tag takes no markup. null without
 * one (or for a page, which has none)
 */
function getExcerptText(siteData: Site): string | null {
    const html = "excerpt_html" in siteData ? siteData.excerpt_html : null;
    if (!html) {
        return null;
    }
    const text = html
        .replace(/<[^>]*>/g, " ")
        .replace(/&nbsp;/g, " ")
        .replace(/\s+/g, " ")
        .trim()
        .replace(/"/g, "&quot;");
    return text || null;
}

/**
 * the tags of the scripts (Settings → Scripts) at a position of the page, in the order of the scripts: those the
 * visitor consented to (see `session.script` of the context) and that run on the page - on every page without pages
 */
function getScriptTag(siteData: Site | null, sessionId: SessionId | null | undefined, position: ScriptPosition): string[] {
    const tag: string[] = [];
    if (!sessionId) {
        return tag;
    }
    const sessionCache = core.cache.session.get(sessionId, "frontend");
    for (const item of sessionCache?.session?.script ?? []) {
        if ((item.position ?? "body") !== position) {
            continue;
        }
        if (
            item.page &&
            !item.page.some(function (pageItem) {
                return pageItem.uuid === siteData?.uuid;
            })
        ) {
            continue;
        }
        switch (item.type) {
            case "source":
                if (item.source) {
                    tag.push(
                        `<script${getNonceAttribute()} type="text/javascript" src="${item.source}"${item.async ? " async" : ""}${item.defer ? " defer" : ""}></script>`
                    );
                }
                break;
            case "js":
                if (item.js) {
                    tag.push(`<script${getNonceAttribute()} type="text/javascript">${item.js}</script>`);
                }
                break;
            case "html":
                if (item.html) {
                    // written in the backend under Settings → Scripts (setting_script or an administrator role)
                    tag.push(item.html.replace(/<script(?=[\s>])(?![^>]*\snonce=)/gi, `<script${getNonceAttribute()}`));
                }
                break;
        }
    }
    return tag;
}

/**
 * compiles a string consisting of various \<meta\> and \<style\> tags - and the \<script\> tags of the scripts placed
 * in the head
 */
function getSiteHeader(siteData?: Site, resourceData?: SharedTemplate | null, sessionId?: SessionId | null) {
    let injectStyle = null;
    const head = [];
    head.push(getMetaAuthor());
    if (siteData) {
        if (excludeFromSitemap(siteData, resourceData)) {
            head.push(`<meta name="robots" content="noindex">`);
            head.push(`<meta name="revisit-after" content="10 days">`);
        }
        const setting = core.cache.core.get("setting");
        head.push(
            `<meta name="description" content="${siteData.meta_description ?? ""}">`
        );
        // the address of the page in every language it is offered in
        const languageAvailable = setting.core.language.available;
        const getAlternate = function (localeAlternate: string): string {
            const url = resourceData?.slug && resourceData?.page_uuid
                ? getResourceUrl({ slug: resourceData.slug, page_uuid: resourceData.page_uuid }, localeAlternate)
                : getUrl(siteData, localeAlternate, siteData._resource);
            return locale.request.getMethod() === "parameter"
                ? `${setting.core.link.root.url}${url}`
                : `${setting.core.link.root.url}${url}?${locale.request.localeQueryName}=${encodeURIComponent(localeAlternate)}`;
        };
        if (languageAvailable.length > 1) {
            for (const item of languageAvailable) {
                head.push(`<link rel="alternate" href="${getAlternate(item.locale)}" hreflang="${item.locale}-${item.iso_code_a2}">`);
            }
            head.push(`<link rel="alternate" href="${getAlternate(locale.request.getDefault())}" hreflang="x-default">`);
        }
        // the index of the website for language models - https://llmstxt.org
        if (setting.core.seo.ai?.llms?.active !== false) {
            head.push(`<link rel="describedby" type="text/plain" href="${setting.core.link.root.url}/llms.txt" title="llms.txt">`);
        }
        // the feeds of the posts, once there is one
        if (setting.core.seo.feed?.active !== false && core.cache.core.get("post")?.length) {
            const current = getSessionLocale(sessionId ?? null, "frontend");
            const query = current !== locale.request.getDefault() ? `?locale=${encodeURIComponent(current)}` : "";
            const name = escapeHtml(String(setting.core.link.root.name ?? ""));
            head.push(`<link rel="alternate" type="application/atom+xml" title="${name}" href="${setting.core.link.root.url}/feed.xml${query}">`);
            head.push(`<link rel="alternate" type="application/rss+xml" title="${name}" href="${setting.core.link.root.url}/rss.xml${query}">`);
        }
        if (siteData.css_minified) {
            injectStyle = siteData.css_minified;
        } else if (siteData.css) {
            injectStyle = siteData.css;
        }
        const coverSite = helper.media({
            hash: {
                context: siteData,
                type: "cover"
            }
        });
        if (coverSite) {
            head.push(`<meta property="og:image" content="${coverSite}">`);
        } else {
            const bannerImage = helper.media({
                hash: {
                    type: "banner"
                }
            });
            if (bannerImage) {
                head.push(
                    `<meta property="og:image" content="${bannerImage}">`
                );
            }
        }
        head.push(
            `<meta property="og:title" content="${siteData.meta_title ?? siteData.title}"/>`
        );
        head.push(
            `<meta property="og:description" content="${siteData.meta_description ?? getExcerptText(siteData) ?? ""}">`
        );
    }
    head.push(
        `<meta property="og:type" content="${siteData?._resource === "post" ? "article" : "website"}">`
    );
    // the basic styles of the cards of the editor, unless the settings or the theme leave them out - taken out again
    // once the rendered page shows no card (see `getSiteHtml`)
    const editorCardStyle = getEditorCardStyleLink();
    if (editorCardStyle) {
        head.push(editorCardStyle);
    }
    if (injectStyle) {
        head.push(`<style data-core-type="inject">${injectStyle}</style>`);
    }
    head.push(...getScriptTag(siteData ?? null, sessionId, "head"));
    return head.join("\r\n");
}

/**
 * compiles a string consisting of various \<script\> tags
 */
function getSiteFooter(siteData: Site | null, sessionId: SessionId) {
    const injectScript = siteData
        ? (siteData.js_minified ?? siteData.js ?? null)
        : null;
    const setting = core.cache.core.get("setting");
    const script = [];
    // minified under the same url while MINIFY is on - so a theme that imports
    // /@hubsome/socket.js itself shares the one module (and its connection)
    const socketUrl = `${setting.core.link.root.url}/${config.app.runtime.alias}/socket.js`;
    script.push(
        `<script${getNonceAttribute()} type="module" src="${socketUrl}"></script>`
    );
    script.push(
        `<script${getNonceAttribute()} type="module">
            import { SocketClient } from "${socketUrl}";
            window.socket = new SocketClient("/");
        </script>`
    );
    script.push(
        `<script${getNonceAttribute()} defer type="module" src="${setting.core.link.root.url}/${config.app.runtime.alias}/main.js"></script>`
    );
    script.push(...getScriptTag(siteData ?? null, sessionId, "body"));
    if (injectScript) {
        script.push(
            `<script${getNonceAttribute()} type="module" data-core-type="inject">${injectScript}</script>`
        );
    }
    const consentBanner = getConsentBanner(sessionId);
    if (consentBanner) {
        script.push(consentBanner);
    }
    return script.join("\r\n");
}

/**
 * the rendered page as it is sent - the head (`getSiteHeader`) is made before the page is rendered, so what it holds
 * for the page alone leaves here once the page does not need it: the stylesheet of the cards on a page without cards
 */
function getSiteHtml(html: string): string {
    return removeUnusedEditorCardStyle(html);
}

export { getSiteHeader, getSiteFooter, getSiteHtml };
