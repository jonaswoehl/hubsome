import * as config from "../../config.js";
import * as core from "../core/index.js";
import { getUrl } from "./site.js";

import { media } from "../helper/index.js";
const helper = {
    media
}

function getMetaSeo() {
    try {
        const metaTag = `
            <meta name="robots" content="noindex">
            <meta name="revisit-after" content="10 days">
        `
        return metaTag
    } catch(error) {
        throw error
    }
}

function getMetaAuthor() {
    try {
        let metaTag = "";
        const setting = core.cache.core.get("setting");
        if (setting.core.brand.business) {
            metaTag = `<meta name="author" content="${setting.core.brand.business.alias ?? (setting.core.band.business.name ?? "")}">`
        }
        return metaTag
    } catch(error) {
        throw error
    }
}

function getSiteHeader(siteData, type) {
    let injectStyle = null;
    const head = [];
    head.push(getMetaAuthor());
    if (siteData) {
        const setting = core.cache.core.get("setting");
        head.push(`<meta name="description" content="${siteData.meta_description ?? ""}">`);
        for (const item of setting.core.language.available) {
            head.push(`<link rel="alternate" href="${getUrl(siteData, item.locale, siteData._resource)}" hrefLang="${item.locale}-${item.iso_code_a2}">`)
        }
        if (siteData.css_minified) {
            injectStyle = siteData.css_minified
        } else if (siteData.css) {
            injectStyle = siteData.css
        }
        const coverSite = helper.media({
            hash: {
                context: siteData,
                type: "cover"
            }
        })
        if (coverSite) {
            head.push(`<meta property="og:image" content="${coverSite}">`)
        } else {
            const bannerImage = helper.media({
                hash: {
                    type: "banner"
                }
            });
            if (bannerImage) {
                head.push(`<meta property="og:image" content="${bannerImage}">`)
            }
        }
        head.push(`<meta property="og:title" content="${siteData.meta_title ?? siteData.title}"/>`);
        head.push(`<meta property="og:description" content="${siteData.meta_description ?? (siteData.excerpt ?? "")}">`);
    }
    head.push(`<meta property="og:type" content="${typeof type !== "undefined" && type == "post" ? "article": "website"}">`);
    if (injectStyle) {
        head.push(`<style data-core-type="inject">${injectStyle}</style>`)
    }
    return head.join("\r\n")
}

function getSiteFooter(siteData, sessionId) {
    let injectScript = null;
    if (siteData) {
        if (siteData.js_minified) {
            injectScript = siteData.js_minified
        } else if (siteData.js) {
            injectScript = siteData.js
        }
    }
    const setting = core.cache.core.get("setting");
    const script = [];
    script.push(`<script type="text/javascript" src="${setting.core.link.root.url}/${config.app.client.alias}/socket${config.performance.minify ? ".min" : ""}.js"></script>`);
    script.push(`<script type="text/javascript">const socket = new SocketClient("/");</script>`);
    script.push(`<script defer type="text/javascript" src="${setting.core.link.root.url}/${config.app.client.alias}/main${config.performance.minify ? ".min" : ""}.js"></script>`);
    if (sessionId) {
        const sessionCache = core.cache.session.get(sessionId, "frontend");
        if (sessionCache.session?.script) {
            for (const item of sessionCache.session.script) {
                if (!item.js) {
                    continue
                }
                script.push(`<script type="text/javascript">${item.js}</script>`)
            }
        }
    }
    if (injectScript) {
        script.push(`<script type="text/javascript" data-core-type="inject">${injectScript}</script>`)
    }
    return script.join("\r\n")
}

export {
    getSiteHeader, 
    getSiteFooter
}