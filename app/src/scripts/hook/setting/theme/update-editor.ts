import type { Setting, SettingThemeEditor } from "@src/types/index.js";

import database from "@src/scripts/database/index.js";
import core from "@src/scripts/core/index.js";
import { isEditorCardStyleActive } from "@src/scripts/editor/editor-card.js";

/**
 * the settings of the editor - the content of pages, posts and templates and the descriptions are compiled again,
 * as the classes of their cards change with the prefix, and their css holds the basic styles or not
 */
export default async function (data: Partial<SettingThemeEditor>): Promise<SettingThemeEditor> {
    const current = await database.setting.theme.editor.get();
    const updated: SettingThemeEditor = {
        ...current,
        ...(typeof data.class_prefix === "string" ? { class_prefix: data.class_prefix.trim() } : {}),
        // checked by the update - what is nested deeper already is kept, only new content is refused
        ...(data.max_depth !== undefined ? { max_depth: Number(data.max_depth) } : {}),
        ...(data.default_styles !== undefined ? { default_styles: data.default_styles } : {})
    };
    await database.setting.theme.editor.update(updated);
    const style = isEditorCardStyleActive();
    await core.cache.core.initializeResource("setting");
    if (updated.class_prefix !== current.class_prefix || isEditorCardStyleActive() !== style) {
        await core.cache.core.initialize();
        // the partials made in the backend are registered with their compiled content
        core.engine.initializeFrontend();
    }
    await core.cache.session.rebuild();
    return core.cache.core.get<Setting>("setting").theme.editor;
}
