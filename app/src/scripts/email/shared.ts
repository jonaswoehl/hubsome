import type { Template } from "@types";

import inlineCss from "inline-css";

import * as config from "@src/config.js";

/**
 * adds the css of an email template to the rendered html
 * as most email clients ignore or strip <style> blocks, so the styles are inlined into the style if configured accordingly
 */
export async function applyTemplateCss(
    html: string,
    css: string,
    inline: Template["inline_css"]
): Promise<string> {
    const styleTag = `<style type="text/css">${css}</style>`;
    const htmlWithStyle = html.includes("</head>")
        ? html.replace("</head>", `${styleTag}</head>`)
        : `${styleTag}${html}`;
    if (!inline) {
        return htmlWithStyle;
    }
    return await inlineCss(htmlWithStyle, {
        url: config.app.url,
        applyStyleTags: true,
        removeStyleTags: true,
        // media queries can not be inlined, so they stay in a <style> block
        preserveMediaQueries: true,
        applyLinkTags: false,
        removeLinkTags: true,
        applyWidthAttributes: true
    });
}
