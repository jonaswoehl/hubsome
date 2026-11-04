import type { ExtendableResource, Promotion, PromotionRaw, ResourceReader } from "@types";

import {
    extendFieldData,
    markField
} from "@src/scripts/database/field/shared.js";
import { extend as sharedExtend } from "@src/scripts/database/shared/data.js";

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
    promotionItem._resource = "promotion";
    return promotionItem as Promotion;
}

/** shown while active - see `ResourceVisibility` */
export function isVisible(item: Record<string, unknown>, _reader: ResourceReader): boolean {
    return item.active == true;
}
