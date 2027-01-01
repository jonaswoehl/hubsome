import TurndownService from "turndown";
import { marked } from "marked";
import { sanitizeHtml } from "./sanitize.js";
import { parseMarkdownBlock } from "../editor/markdown-block.js";
import { minifyCSS, minifyJS } from "./minify.js";
import { getCompleteAsset, toEditorCardMark } from "../editor/card-asset.js";
import prettier from "prettier";
import { convert } from "html-to-text";
import { Engine } from "@src/scripts/core/engine/index.js";
import type { EditorCardData, EditorCardOutput, EditorContent, EditorContentAsset } from "@src/types/index.js";
import { getDefault } from "@src/scripts/locale/request.js";
import { translate as translateBackend } from "@src/scripts/locale/backend.js";
import { createEditorCardRenderContext, createEditorTerm, editorDepthLimit, fillEditorToc, getEditorCardDefinition, getEditorClassPrefix, markEditorCardMarkdown, markEditorCardText, parseEditorCardData, renderEditorCardFields, toEditorId } from "../editor/editor-card.js";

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
 * converts a markdown string into html - with `toMark` each block of text within marks, see `parseMarkdownBlock`
 */
export function markdownToHtml(markdown: string, toMark?: Parameters<typeof parseMarkdownBlock>[1]): string {
    if (!markdown) {
        throw "invalid input";
    }
    if (markdown === "") {
        return "";
    }
    // markdown may hold html - cleaned, whoever wrote it, as it is shown on the origin of the backend
    return sanitizeHtml(toMark ? parseMarkdownBlock(markdown, toMark) : marked.parse(markdown, {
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

/** without the nonce of a request, as its html is kept (see `core/engine/extension/nonce`) */
const engine = new Engine();

/** the default language of the website - english while there is none (before the setup) */
function getLocaleDefault(): string {
    try {
        return getDefault();
    } catch {
        return "en";
    }
}

/** the name of the comments around a card in the preview - see `EditorContentCompileOption.marker` */
export const editorCardMarker = "hubsome:card";

export type EditorContentCompileOption = {
    /**
     * each card with an id within comments that name it (`<!-- hubsome:card <id> -->` … `<!-- /hubsome:card <id> -->`),
     * the cards within it as well - for the preview of the content, which finds the card of the editor by them (see
     * `editor/preview`). comments, as an element around a card would change what the styles of the theme select
     */
    marker?: boolean;
    /**
     * each text of a card the preview can edit within marks of its card and field (see `markEditorCardText`, and
     * `markEditorCardMarkdown` for the ones in markdown) - for the iframe of the preview of the backend only, which
     * takes them out of the page
     */
    text?: boolean;
    /**
     * the marks of the styles and scripts of the cards (see `editor/card-asset`): of a template (by default), of html
     * that is put into a page as it is (a description), or none - for what is no page, e.g. a mail
     */
    asset?: "template" | "html" | false;
};

/**
 * the html, css and js of the blocks of the editor - each card in its order, the cards within a card (its fields of
 * type editor) first, as their html is what the card is rendered with. styles and scripts are collected for all levels,
 * so `once` holds for the whole content
 */
export async function compileEditorContent(content: EditorContent[], option: EditorContentCompileOption = {}): Promise<{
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
            let data = parseEditorCardData(definition, option.text ? markEditorCardText(item).data : item.data);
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
                output = await definition.render(data, option.text ? markEditorCardMarkdown(item, context) : context);
            } catch (error) {
                // one card that fails leaves out itself, not the page
                console.error(`[scripts/shared/convert] the card ${item.type} can not be rendered`, error);
                continue;
            }
            const { html: cardHtml, css: cardCss, js: cardJs, script: cardScript }: EditorCardOutput = typeof output === "string" ? { html: output } : (output ?? {});
            if (cardHtml) {
                // a template of its own - only a card of the content has one
                const rendered = depth === 1 && item.render_template && item.type !== "separator" ? await engine.renderString(item.render_template, { content: cardHtml }) : cardHtml;
                const mark = option.asset === false ? "" : toEditorCardMark(definition, option.asset ?? "template", cardScript !== false);
                const id = option.marker ? toEditorId(item.id).id : undefined;
                html.push(mark + (id ? `<!-- ${editorCardMarker} ${id} -->${rendered}<!-- /${editorCardMarker} ${id} -->` : rendered));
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

export type SiteContentCompiled = EditorContentAsset & {
    html: string | null;
    /** the css and js of the content alone - a page of the website gets those of its cards by what it shows */
    _inject: EditorContentAsset;
};

/**
 * the content of a page, post or template as it is read - its html, and the styles and scripts it needs, as they are
 * and minified: those of its cards (see `editor/card-asset`), then its own. also for the preview of the backend (see
 * `editor/preview`)
 */
export async function compileSiteContent(content: EditorContent[], option: EditorContentCompileOption = {}): Promise<SiteContentCompiled> {
    const { html, css, js } = await compileEditorContent(content, option);
    let jsMinified: string | null = null;
    let cssMinified: string | null = null;
    try {
        jsMinified = js ? await minifyJS(js) : null;
    } catch {
        jsMinified = null;
    }
    try {
        cssMinified = css ? minifyCSS(css) : null;
    } catch {
        cssMinified = null;
    }
    const own = { css, js, css_minified: cssMinified, js_minified: jsMinified };
    return { html, ...(await getCompleteAsset(html, own)), _inject: own };
}
