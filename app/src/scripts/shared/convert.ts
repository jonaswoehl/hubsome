import TurndownService from "turndown";
import { marked } from "marked";
import { sanitizeHtml } from "./sanitize.js";
import prettier from "prettier";
import { convert } from "html-to-text";
import { Engine } from "@src/scripts/core/engine/index.js";
import type { EditorCardData, EditorCardOutput, EditorContent } from "@src/types/index.js";
import { getDefault } from "@src/scripts/locale/request.js";
import { translate as translateBackend } from "@src/scripts/locale/backend.js";
import { createEditorCardRenderContext, createEditorTerm, editorDepthLimit, fillEditorToc, getEditorCardDefinition, getEditorClassPrefix, parseEditorCardData, renderEditorCardFields } from "../editor/editor-card.js";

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

/** the default language of the website - english while there is none (before the setup) */
function getLocaleDefault(): string {
    try {
        return getDefault();
    } catch {
        return "en";
    }
}

/**
 * the html, css and js of the blocks of the editor - each card in its order, the cards within a card (its fields of
 * type editor) first, as their html is what the card is rendered with. styles and scripts are collected for all levels,
 * so `once` holds for the whole content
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

    const css: string[] = [];
    const js: string[] = [];

    // what each card makes of its data is declared with the card - see `editor-card`
    // the texts of the cards for the visitor in the default language of the website, the german ones are kept with
    // the terms of the backend (locales/backend/editor.json)
    const context = createEditorCardRenderContext(
        markdownToHtml,
        getEditorClassPrefix(),
        createEditorTerm(getLocaleDefault(), (text, locale) => translateBackend(text, locale))
    );

    async function compile(list: EditorContent[], depth: number): Promise<string[]> {
        const html: string[] = [];
        // deeper than the code allows - never written, see `normalizeEditorCardData`
        if (depth > editorDepthLimit) {
            return html;
        }
        for (const item of list) {
            const definition = getEditorCardDefinition(item?.type);
            // a card of an extension that is no longer there
            if (!definition) {
                continue;
            }
            let data = parseEditorCardData(definition, item.data);
            if (data === null) {
                continue;
            }
            let output: Awaited<ReturnType<typeof definition.render>>;
            try {
                if (definition.field) {
                    data = await renderEditorCardFields(definition, data as EditorCardData, async (child) => (
                        (await compile(child, depth + 1)).join("\n")
                    ));
                }
                output = await definition.render(data, context);
            } catch (error) {
                // one card that fails leaves out itself, not the page
                console.error(`[scripts/shared/convert] the card ${item.type} can not be rendered`, error);
                continue;
            }
            const { html: cardHtml, css: cardCss, js: cardJs }: EditorCardOutput = typeof output === "string" ? { html: output } : (output ?? {});
            if (cardHtml) {
                // a template of its own - only a card of the content has one
                html.push(depth === 1 && item.render_template && item.type !== "separator" ? await engine.renderString(item.render_template, { content: cardHtml }) : cardHtml);
            }
            if (cardCss) {
                css.push(cardCss);
            }
            if (cardJs) {
                js.push(cardJs);
            }
        }
        return html;
    }

    const html = await compile(content, 1);

    return {
        // a table of contents lists the headings of the whole content - known once every card is rendered
        html: html.length === 0 ? null : fillEditorToc(html.join("\n")),
        css: css.length === 0 ? null : css.join("\n"),
        js: js.length === 0 ? null : js.join("\n"),
    }
}
