import TurndownService from "turndown";
import { marked } from "marked";
import { sanitizeHtml } from "./sanitize.js";
import prettier from "prettier";
import { convert } from "html-to-text";
import escapeHtml from "escape-html";
import { Engine } from "@src/scripts/core/engine/index.js";
import type { EditorContent, MermaidCDNURL } from "@src/types/index.js";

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
    // markdown may hold html - cleaned, whoever wrote it, as it is shown on the origin of the backend
    return sanitizeHtml(marked.parse(markdown, {
        async: false
    }));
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

const engine = new Engine();

/**
 * 
 */
export async function compileEditorContent(content: EditorContent[]): Promise<{
    html: string | null,
    css: string | null,
    js: string | null
}> {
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

    /** indicates, wether the mermaid runtime was already added to the document */
    let mermaidBootstrapAdded = false;

    for (const item of content) {
        switch (item.type) {
            case "html":
                if (!item.data) continue
                html.push(item.render_template ? await engine.renderString(item.render_template, { content: item.data }) : item.data);
                break;
            case "markdown":
            case "markdown-wysiwyg":
                if (!item.data) continue
                const markdownRendered = markdownToHtml(item.data);
                html.push(item.render_template ? await engine.renderString(item.render_template, { content: markdownRendered }) : markdownRendered);
                break;
            case "css":
                if (!item.data) continue
                css.push(item.data);
                break;
            case "js":
                if (!item.data) continue
                js.push(item.data);
                break;
            case "json":
                // data, shown as it is - e.g. a configuration or an example on a page
                if (!item.data) continue
                const jsonElement = `<pre><code class="language-json">${htmlToSafeString(item.data)}</code></pre>`;
                html.push(item.render_template ? await engine.renderString(item.render_template, { content: jsonElement }) : jsonElement);
                break;
            case "mermaid":
                if (!item.data) continue
                const mermaidElement = `<pre class="mermaid">${htmlToSafeString(item.data)}</pre>`;
                html.push(item.render_template ? await engine.renderString(item.render_template, { content: mermaidElement }) : mermaidElement);
                if (!mermaidBootstrapAdded) {
                    const mermaidCDNURL: MermaidCDNURL = "https://cdn.jsdelivr.net/npm/mermaid@11/dist/mermaid.min.js";
                    js.push(`
                        (() => {
                            function run() {
                                if (window.mermaid) window.mermaid.run()
                            }
                            if (window.mermaid) return run()
                            const script = document.createElement("script");
                            script.src = "${mermaidCDNURL}";
                            script.addEventListener("load", () => {
                                window.mermaid.initialize({
                                    startOnLoad:false
                                });
                                run();
                            });
                            document.head.appendChild(script);
                        })();
                    `);
                    mermaidBootstrapAdded = true;
                }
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