import type { ResourceUUID } from "@src/types/index.js";
import type { TemplateDelegate } from "handlebars";
import type { EngineExtension, RenderData } from "../engine.js";

import { editorCardHelper, editorCardHelperName, toEditorCardDocument, toEditorContentMark, withEditorCardAsset, withEditorCardHelper } from "@src/scripts/editor/card-asset.js";
import { createEditorPartialHelper, editorPartialHelperName } from "@src/scripts/editor/card-partial.js";

/**
 * a partial that leaves a mark with its js where a page shows it - so the page runs it once, however often the partial
 * is included, and not at all if it is not shown. the js is the file beside a partial of the theme, or comes from the
 * JS cards of one made in the backend
 */
function withScript(source: TemplateDelegate, { js }: Parameters<NonNullable<EngineExtension["partial"]>>[1]): TemplateDelegate {
    if (!js?.trim()) {
        return source;
    }
    const mark = toEditorContentMark(null, js);
    return (context, options) => {
        const engine = (options as { data?: Partial<RenderData> } | undefined)?.data?.engine;
        const html = source(context, options);
        return engine?.document ? mark + html : html;
    };
}

/**
 * the cards of the editor in the templates: a page gets the styles and scripts of the cards it shows (see
 * `editor/card-asset`) and the js of the partials, and the card "partial" shows its partial (see
 * `editor/card-partial`). `findPartial` gives the name of a partial by its uuid
 */
export function createEditorCardExtension(findPartial: (uuid: ResourceUUID) => string | null): EngineExtension {
    return {
        helpers: {
            [editorCardHelperName]: editorCardHelper,
            [editorPartialHelperName]: createEditorPartialHelper(findPartial)
        },
        source: withEditorCardHelper,
        partial: withScript,
        document: withEditorCardAsset,
        print: toEditorCardDocument
    };
}
