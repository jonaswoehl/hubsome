import TurndownService from "turndown";
import { marked } from "marked";
import prettier from "prettier";
import { convert } from "html-to-text";
import escapeHtml from "escape-html";
import type { Page, Post } from "@src/types/index.js";

/**
 * conerts an html string into markdownn
 */
export function htmlToMarkdown(html: string): string {
    if (!html) {
        throw "invalid input";
    }
    if (html === "") {
        return "";
    }
    return new TurndownService({
        bulletListMarker: "-",
        headingStyle: "atx",
        emDelimiter: "*"
    }).turndown(html);
}

/**
 * converts a markdown string into html
 */
export function markdownToHtml(markdown: string): string {
    if (!markdown) {
        throw "invalid input";
    }
    if (markdown === "") {
        return "";
    }
    return marked.parse(markdown, {
        mangle: false,
        headerIds: false
    });
}

/**
 * converts an html string to plain text
 */
export function htmlToPlain(html: string): string {
    return convert(html);
}

/**
 * escape invalid characters in html strings
 */
function htmlToSafeString(html: string): string {
    return escapeHtml(html);
}

/**
 * prettifies an unformated string
 */
export async function prettify(input: string, format: "html"): Promise<string> {
    const options: prettier.Options = {};
    switch (format) {
        case "html":
            options.parser = "html";
            options.tabWidth = 4;
            break;
    }
    return await prettier.format(input, options);
}

/**
 * 
 */
export function compileSiteContent(content: (Page | Post)["content"]): {
    html: string | null,
    css: string | null,
    js: string | null
} {
    if (!content) {
        return {
            html: null,
            css: null,
            js: null
        }
    }

    let html: string[] = [];
    let css: string[] = [];
    let js: string[] = [];

    for (const item of content) {
        switch (item.type) {
            case "html":
                if (!item.data) continue
                html.push(item.data);
                break;
            case "markdown":
                if (!item.data) continue
                html.push(markdownToHtml(item.data));
                break;
            case "css":
                if (!item.data) continue
                css.push(item.data);
                break;
            case "js":
                if (!item.data) continue
                js.push(item.data);
                break;
            case "separator":
                html.push("<hr>");
                break;
        }
    }

    return {
        html: html.length === 0 ? null : html.join("\n"),
        css: html.length === 0 ? null : css.join("\n"),
        js: html.length === 0 ? null : js.join("\n"),
    }
}