import type { ExtendableResource, Script, ScriptInsert, ScriptPosition, ScriptRaw, ScriptType } from "@types";

import { extend as sharedExtend } from "@src/scripts/database/shared/data.js";

export const extendableResources: ExtendableResource[] = [
    {
        resource: "cookie",
        code: "cookie"
    },
    {
        resource: "page",
        code: "page"
    }
];

export const typeAll: ScriptType[] = ["source", "js", "html"];

export const positionAll: ScriptPosition[] = ["head", "body"];

type ScriptVariant = Required<Pick<ScriptInsert, "type" | "source" | "defer" | "async" | "js" | "html">> & { type: ScriptType };

/**
 * the variant of a script. a script stored before the variants existed has none - its source won over its code
 */
export function getType(script: Pick<ScriptInsert, "type" | "source" | "js" | "html">): ScriptType {
    if (script.type && typeAll.includes(script.type)) {
        return script.type;
    }
    if (script.source) {
        return "source";
    }
    if (script.js) {
        return "js";
    }
    return script.html ? "html" : "source";
}

/**
 * what is stored of a script: the fields of its variant only, so no second variant is configured beside it. async
 * and defer apply to a script loaded from an address only - the markup of the html variant carries its own
 */
export function getVariant(script: Pick<ScriptInsert, "type" | "source" | "defer" | "async" | "js" | "html">): ScriptVariant {
    if (script.type && !typeAll.includes(script.type)) {
        throw `unknown script type ${script.type} - one of ${typeAll.join(", ")}`;
    }
    const type = getType(script);
    const html = type === "html" ? (script.html || null) : null;
    // anything else would be written into the page as text
    if (html && !/<script[\s>]/i.test(html)) {
        throw "the html of a script needs a script tag";
    }
    return {
        type,
        source: type === "source" ? (script.source || null) : null,
        defer: type === "source" ? (script.defer ?? false) : false,
        async: type === "source" ? (script.async ?? false) : false,
        js: type === "js" ? (script.js || null) : null,
        html
    };
}

/**
 * where a script is written into the page - at the end of the body unless the head is given, the place of every
 * script stored before the position existed
 */
export function getPosition(script: Pick<ScriptInsert, "position">): ScriptPosition {
    if (!script.position) {
        return "body";
    }
    if (!positionAll.includes(script.position)) {
        throw `unknown script position ${script.position} - one of ${positionAll.join(", ")}`;
    }
    return script.position;
}

export async function extend(scriptItem: ScriptRaw): Promise<Script> {
    await sharedExtend(scriptItem, "script", extendableResources);
    scriptItem._resource = "script";
    scriptItem.type = getType(scriptItem);
    scriptItem.position = getPosition(scriptItem);
    return scriptItem as Script;
}
