import * as database from "../database/index.js";

function getHeader(options) {
    return new Promise(async function(resolve, reject) {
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
            // resolve the compiled string
            resolve(result);
        } catch(error) {
            reject(error)
        }
    })
}

function getMetaSeo() {
    return new Promise(async function(resolve, reject) {
        try {
            const metaTag = `
                <meta name="robots" content="noindex">
                <meta name="revisit-after" content="10 days">
            `
            resolve(metaTag)
        } catch(error) {
            reject(error)
        }
    })
}

function getMetaAuthor() {
    return new Promise(async function(resolve, reject) {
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
            resolve(metaTag)
        } catch(error) {
            reject(error)
        }
    })
}

function getMetaDescription() {
    return new Promise(async function(resolve, reject) {
        try {
            const settingCoreLink = await database.setting.core.link.get();
            let metaTag = `
                <meta name="description" content="${settingCoreLink.root.name}">
            `
            resolve(metaTag)
        } catch(error) {
            reject(error)
        }
    })
}

function getSiteHeader(siteData, type) {
    return `
        <meta property="og:title" content="${siteData.title}"/>
        <meta property="og:description" content="${"excerpt" in siteData ? siteData.excerpt : ""}">
        <meta property="og:type" content="${typeof type !== "undefined" && type == "post" ? "article": "website"}">
        ${siteData.css !== null || siteData.css !== "" ? `<style data-core-type="inject">${siteData.css}</style>`: ""}
    `
}

function getFooter(options) {
    return new Promise(async function(resolve, reject) {
        try {
            let result = "";
            if (typeof options !== "undefined") {

            } else {

            }
            resolve(result);
        } catch(error) {
            reject(error)
        }
    })
}

function getSiteFooter(siteData, type) {
    return `
        <script type="text/javascript" data-core-type="inject">${siteData.js ? siteData.js : ""}</script>
    `
}

export {getHeader, getSiteHeader, getFooter, getSiteFooter}