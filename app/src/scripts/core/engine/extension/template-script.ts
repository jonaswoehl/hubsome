import type { TemplateDelegate } from "handlebars";
import type { EngineExtension, RenderData } from "../engine.js";

import { editorCardScriptPlace, guardScript, toEditorContentScript } from "@src/scripts/editor/card-asset.js";
import { getNonceAttribute } from "@src/scripts/shared/csp.js";

/**
 * the js of the view of a page (the file beside it) as a module at the end of the page, where the layout has the place for
 * it: the ones of the backend hold it, the website has it in `inject.footer`. after the scripts of the partials, so a view
 * finds what they set up
 *
 * the js of the partials of the website comes by their marks (see `editor-card`). a layout of the backend has no place for
 * what the cards of a content bring, only for the scripts of its own partials - these are noted here while they are rendered
 */
export const templateScriptPlace = "<!-- hubsome:template-script -->";

/** the js of the partials rendered so far, by the render */
const scripts = new WeakMap<RenderData["engine"], Set<string>>();

/**
 * a partial that notes its js where it is shown
 */
function withScript(source: TemplateDelegate, { js }: Parameters<NonNullable<EngineExtension["partial"]>>[1]): TemplateDelegate {
    if (!js?.trim()) {
        return source;
    }
    return (context, options) => {
        const engine = (options as { data?: Partial<RenderData> } | undefined)?.data?.engine;
        if (engine) {
            scripts.set(engine, (scripts.get(engine) ?? new Set()).add(js));
        }
        return source(context, options);
    };
}

function withTemplateScript(html: string, { engine }: RenderData): string {
    if (!html.includes(templateScriptPlace)) {
        return html;
    }
    const element = html.includes(editorCardScriptPlace) ? [] : Array.from(scripts.get(engine) ?? [], toEditorContentScript);
    if (engine.js?.trim()) {
        element.push(`<script${getNonceAttribute()} type="module" data-core-type="view">${guardScript(engine.js)}</script>`);
    }
    return html.replace(templateScriptPlace, () => element.join("\r\n"));
}

export const templateScriptExtension: EngineExtension = {
    partial: withScript,
    document: withTemplateScript
};
