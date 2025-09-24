import TurndownService from "turndown";
import { marked } from "marked";
import prettier from "prettier";
import { convert } from "html-to-text";
import escapeHtml from "escape-html";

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
