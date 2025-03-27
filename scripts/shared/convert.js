import TurndownService from "turndown";
import { marked } from "marked";
import prettier from "prettier";
import { convert } from "html-to-text";
import escapeHtml from "escape-html";

/**
 * conerts an html string into markdownn
 * @param {string} html the html string
 * @returns {string} the markdown string
 */
function htmlToMarkdown(html) {
    try {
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
    } catch (error) {
        throw error;
    }
}

/**
 * converts a markdown string into html
 * @param {string} markdown the markdown string
 * @returns {string} the html string
 */
function markdownToHtml(markdown) {
    try {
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
    } catch (error) {
        throw error;
    }
}

/**
 * converts an html string to plain text
 * @param {string} html the html string
 * @returns {string} the plain text string
 */
function htmlToPlain(html) {
    try {
        return convert(html);
    } catch (error) {
        throw error;
    }
}

function htmlToSafeString(html) {
    return escapeHtml(html);
}

/**
 * prettifies an unformated string
 * @param {string} input the unformatted string
 * @param {"html"} format
 * @returns {string} the prettified string
 */
function prettify(input, format) {
    const options = {};
    switch (format) {
        case "html":
            options.parser = "html";
            options.tabWidth = 4;
            break;
    }
    return prettier.format(input, options);
}

export { htmlToMarkdown, markdownToHtml, htmlToPlain, prettify };
