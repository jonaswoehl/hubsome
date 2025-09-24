import type { Tag, TagRaw } from "@types";

export function extend(tagItem: TagRaw): Tag {
    tagItem._resource = "tag";
    return tagItem as Tag;
}
