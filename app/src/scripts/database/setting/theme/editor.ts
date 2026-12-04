import type { ResourceUUID, SettingRaw, SettingThemeEditor, SettingThemeEditorDefaultStyles } from "@types";

import connection from "@src/scripts/database/setup/connection.js";
import { resolve } from "@src/scripts/shared/issuer.js";
import { editorDepthDefault, editorDepthLimit } from "@src/scripts/editor/editor-card.js";

/** the prefix of the classes of the cards of the editor, see `SettingThemeEditor` */
export const classPrefixPattern = /^[a-z0-9_-]*$/;

/** whether the basic styles of the cards are delivered, see `SettingThemeEditor` */
export const defaultStylesOption: SettingThemeEditorDefaultStyles[] = ["theme", "on", "off"];

function isDefaultStyles(value: unknown): value is SettingThemeEditorDefaultStyles {
    return defaultStylesOption.includes(value as SettingThemeEditorDefaultStyles);
}

export class Init implements SettingThemeEditor {
    class_prefix: SettingThemeEditor["class_prefix"];
    max_depth: SettingThemeEditor["max_depth"];
    default_styles: SettingThemeEditor["default_styles"];
    constructor() {
        this.class_prefix = "hs-";
        this.max_depth = editorDepthDefault;
        this.default_styles = "theme";
    }
}

/** whether a depth of nesting is one the settings take: a whole number from 1 to the limit of the code */
export function isMaxDepth(value: unknown): value is number {
    return typeof value === "number" && Number.isInteger(value) && value >= 1 && value <= editorDepthLimit;
}

/**
 * the settings of the editor - their defaults while the row is missing, e.g. before `database:sanitize` added it to an
 * instance from before this setting, and for a value it does not hold yet
 */
export async function get(): Promise<SettingThemeEditor> {
    const result = await connection.query<SettingRaw>(
        "SELECT * FROM setting WHERE kind = $1 AND type = $2",
        ["theme", "editor"]
    );
    const settingRow = result.rows.at(0);
    const init = new Init();
    if (!settingRow?.data || settingRow.type !== "editor") {
        return init;
    }
    const data = settingRow.data as Partial<SettingThemeEditor>;
    return {
        class_prefix: typeof data.class_prefix === "string" && classPrefixPattern.test(data.class_prefix)
            ? data.class_prefix
            : init.class_prefix,
        max_depth: isMaxDepth(data.max_depth) ? data.max_depth : init.max_depth,
        default_styles: isDefaultStyles(data.default_styles) ? data.default_styles : init.default_styles
    };
}

export async function update(
    data: SettingThemeEditor,
    userUuid?: ResourceUUID | null
): Promise<void> {
    if (typeof data.class_prefix !== "string" || !classPrefixPattern.test(data.class_prefix)) {
        throw "the prefix of the classes holds lowercase letters, digits, - and _ only";
    }
    if (!isMaxDepth(data.max_depth)) {
        throw `the depth of nesting is a whole number from 1 to ${editorDepthLimit}`;
    }
    if (!isDefaultStyles(data.default_styles)) {
        throw `the basic styles of the cards are one of ${defaultStylesOption.join(", ")}`;
    }
    userUuid = resolve(userUuid, "updated_by");
    const result = await connection.query(
        "UPDATE setting SET data = $1, updated_by = $2 WHERE kind = $3 AND type = $4",
        [data, userUuid, "theme", "editor"]
    );
    // an instance from before this setting has no row yet
    if (result.rowCount === 0) {
        await connection.query(
            "INSERT INTO setting (kind, type, data, updated_by) VALUES ($1, $2, $3, $4)",
            ["theme", "editor", data, userUuid]
        );
    }
}
