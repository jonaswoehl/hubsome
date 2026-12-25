import type {
    ExtendableResource,
    Page,
    PageRaw,
    PageRawTemplate,
    PageTemplate
} from "@types";
import type { ResourceBase, ResourceReader } from "@types";
import verifyPolicy from "@src/scripts/hook/policy/verify.js";

import route from "@src/scripts/route/index.js";
import { extend as sharedExtend } from "@src/scripts/database/shared/data.js";
import shared from "@src/scripts/shared/index.js";
import setup from "@src/scripts/database/page/setup.js";
import { extendEditorColumns } from "@src/scripts/editor/editor.js";
import {
    extendFieldData,
    markField
} from "@src/scripts/database/field/shared.js";

export const extendableResources: ExtendableResource[] = [
    {
        resource: "collection",
        code: "collection"
    },
    {
        resource: "tag",
        code: "tag"
    },
    {
        resource: "policy",
        code: "policy"
    }
];

export async function extend(
    pageItem: PageRaw | PageRawTemplate
): Promise<Page | PageTemplate> {
    await sharedExtend(pageItem, "page", extendableResources);
    await extendEditorColumns(pageItem, setup.column);
    Object.assign(pageItem, await shared.convert.compileSiteContent(pageItem.content));
    // a custom resource built on the page template has fields of its own
    markField(
        (pageItem as { _resource_alias?: string })._resource_alias ?? "page",
        pageItem
    );
    await extendFieldData(pageItem);
    pageItem.url = route.site.getUrl(pageItem as Page);
    pageItem._resource = "page";
    return pageItem as Page | PageTemplate;
}
/** a policy (its own or one of its collections) lets the reader in - see `ResourceVisibility`. whether it is
 * published is checked before, for every resource */
export function isVisible(item: Record<string, unknown>, reader: ResourceReader): boolean {
    return verifyPolicy(item as unknown as ResourceBase, reader?.item as never, reader?.resource);
}
