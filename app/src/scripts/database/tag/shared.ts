import type { Tag, TagRaw } from "@types";

export function extend(tagItem: TagRaw): Tag {
    tagItem._resource = "tag";
    return tagItem as Tag;
}

/** member access rules (of an admin or an extension) may open it to members - see scripts/shared/visibility.ts */
export const memberAccessAllowed = true;
