import TurndownService from "turndown";
import { marked } from "marked";
import prettier from "prettier";
import { convert } from "html-to-text";

function htmlToMarkdown(html) {
    try {
        if (!html) {
            throw "invalid input"
        }
        if (html === "") {
            return ""
        }
        return new TurndownService({
            bulletListMarker: "-",
            headingStyle: "atx",
            emDelimiter: "*"
        }).turndown(html)
    } catch(error) {
        throw error
    }
}

function markdownToHtml(markdown) {
    try {
        if (!markdown) {
            throw "invalid input"
        }
        if (markdown === "") {
            return ""
        }
        return marked.parse(markdown, {
            mangle: false,
            headerIds: false
        })
    } catch(error) {
        throw error
    }
}

function htmlToPlain(html) {
    try {
        return convert(html)
    } catch(error) {
        throw error
    }
}

function prettify(input, format) {
    const options = {};
    switch (format) {
        case "html":
            options.parser = "html";
            options.tabWidth = 4;
            break;
    }
    return prettier.format(input, options)
}

export {
    htmlToMarkdown,
    markdownToHtml,
    htmlToPlain,
    prettify
}