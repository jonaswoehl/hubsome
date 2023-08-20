import * as database from "../database/index.js";
import * as config from "../../config.js";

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
    if (siteData.css_minified) {
        injectStyle = siteData.css_minified
    } else if (siteData.css) {
        injectStyle = siteData.css
    }
    return `
        <meta property="og:title" content="${siteData.title}"/>
        <meta property="og:description" content="${"excerpt" in siteData ? siteData.excerpt : ""}">
        <meta property="og:type" content="${typeof type !== "undefined" && type == "post" ? "article": "website"}">
        ${injectStyle ? `<style data-core-type="inject">${injectStyle}</style>`: ""}
    `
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

function getSiteFooter(siteData, type) {
    let injectScript = null;
    if (siteData.js_minified) {
        injectScript = siteData.js_minified
    } else if (siteData.js) {
        injectScript = siteData.js
    }
    return `
        <script type="text/javascript" src="/${config.app.client.alias}/socket${config.performance.minify ? ".min" : ""}.js"></script>
        <script type="text/javascript">const socket = new SocketClient("/");</script>
        <script defer type="text/javascript" src="/${config.app.client.alias}/main${config.performance.minify ? ".min" : ""}.js"></script>
        ${injectScript ? `<script type="text/javascript" data-core-type="inject">${injectScript}</script>` : ""}
        
    `
}

export {getHeader, getSiteHeader, getFooter, getSiteFooter}