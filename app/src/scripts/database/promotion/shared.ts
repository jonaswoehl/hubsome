import type { ExtendableResource, Promotion, PromotionRaw, ResourceReader } from "@types";

import {
    extendFieldData,
    markField
} from "@src/scripts/database/field/shared.js";
import { extend as sharedExtend } from "@src/scripts/database/shared/data.js";
import setup from "@src/scripts/database/promotion/setup.js";
import { extendEditorColumns } from "@src/scripts/editor/editor.js";

export const extendableResources: ExtendableResource[] = [
    {
        resource: "article",
        code: "article"
    },
    {
        resource: "tag",
        code: "tag"
    },
    {
        resource: "voucher",
        code: "voucher"
    }
];

export async function extend(promotionItem: PromotionRaw): Promise<Promotion> {
    await sharedExtend(promotionItem, "promotion", extendableResources);
    markField("promotion", promotionItem);
    await extendFieldData(promotionItem);
    await extendEditorColumns(promotionItem, setup.column);
    promotionItem._resource = "promotion";
    return promotionItem as Promotion;
}

/** open for reading - shown once published, which is checked for every resource */
export function isVisible(_item: Record<string, unknown>, _reader: ResourceReader): boolean {
    return true;
}
