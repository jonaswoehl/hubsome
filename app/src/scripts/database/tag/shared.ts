import type { Tag, TagRaw } from "@types";

import setup from "@src/scripts/database/tag/setup.js";
import { extendEditorColumns } from "@src/scripts/shared/editor.js";

export async function extend(tagItem: TagRaw): Promise<Tag> {
    await extendEditorColumns(tagItem, setup.column);
    tagItem._resource = "tag";
    return tagItem as Tag;
}

/** member access rules (of an admin or an extension) may open it to members - see scripts/shared/visibility.ts */
export const memberAccessAllowed = true;
