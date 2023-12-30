import * as database from "../database/index.js";
import * as config from "../../config.js";
import { get } from "../core/cache/session.js";
const core = {
    cache: {
        session: {
            get
        }
    }
}

async function getHeader(options) {
    try {
        let result = "";
        if (typeof options !== "undefined") {
            if ("meta" in options) {
                if ("seo" in options.meta && options.meta.set == true) {
                    result += getMetaSeo()
                }
            }
        } else {
            // compile all available meta tags
            result += await getMetaSeo();
            result += await getMetaDescription();
            result += await getMetaAuthor();
        }
        return result
    } catch(error) {
        throw error
    }
}

async function getMetaSeo() {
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

async function getMetaAuthor() {
    try {
        let metaTag = "";
        const settingCoreBrand = await database.setting.core.brand.get();
        if (settingCoreBrand.business.uuid !== null) {
            const businessData = await database.business.data.get(settingCoreBrand.business.uuid);
            if (businessData !== null) {
                metaTag = `
                    <meta name="author" content="${businessData.name ? businessData.name : ""}">
                `
            }
        }
        return metaTag
    } catch(error) {
        throw error
    }
}

async function getMetaDescription() {
    try {
        const settingCoreLink = await database.setting.core.link.get();
        let metaTag = `
            <meta name="description" content="${settingCoreLink.root.name}">
        `
        return metaTag
    } catch(error) {
        throw error
    }
}

function getSiteHeader(siteData, type) {
    let injectStyle = null;
    const head = [];
    if (siteData) {
        if (siteData.css_minified) {
            injectStyle = siteData.css_minified
        } else if (siteData.css) {
            injectStyle = siteData.css
        }
        head.push(`<meta property="og:title" content="${siteData.title}"/>`);
        head.push(`<meta property="og:description" content="${"excerpt" in siteData ? siteData.excerpt : ""}">`)
    }
    head.push(`<meta property="og:type" content="${typeof type !== "undefined" && type == "post" ? "article": "website"}">`)
    if (injectStyle) {
        head.push(`<style data-core-type="inject">${injectStyle}</style>`)
    }
    return head.join("\r\n")
}

function getFooter(options) {
    try {
        let result = "";
        if (typeof options !== "undefined") {

        } else {

        }
        return result
    } catch(error) {
        throw error
    }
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
    const script = [];
    script.push(`<script type="text/javascript" src="/${config.app.client.alias}/socket${config.performance.minify ? ".min" : ""}.js"></script>`);
    script.push(`<script type="text/javascript">const socket = new SocketClient("/");</script>`);
    script.push(`<script defer type="text/javascript" src="/${config.app.client.alias}/main${config.performance.minify ? ".min" : ""}.js"></script>`);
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
    getHeader, 
    getSiteHeader, 
    getFooter, 
    getSiteFooter
}