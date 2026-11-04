import type { Business, BusinessRaw, ExtendableResource } from "@types";

import database from "@src/scripts/database/index.js";

export const extendableResources: ExtendableResource[] = [
    {
        resource: "tag",
        code: "tag"
    }
];

export async function extend(
    businessItem: BusinessRaw,
    options?: object
): Promise<Business> {
    businessItem.country = businessItem.country_uuid
        ? await database.country.data.get(businessItem.country_uuid)
        : null;

    await database.shared.data.extend(
        businessItem,
        "business",
        extendableResources,
        options
    );

    businessItem.order = await database.order.all.getByResource(
        "business",
        businessItem.uuid
    );
    if (businessItem.order) {
        for (const order of businessItem.order) {
            await database.order.shared.extend(order);
            businessItem.order.push(order);
        }
    }
    businessItem.api = await database.api.all.getByResource(
        "business",
        businessItem.uuid
    );
    if (businessItem.api) {
        for (const apiItem of businessItem.api) {
            await database.api.shared.extend(apiItem);
            const orderViaAPI = await database.order.all.getByResource(
                "api",
                apiItem.uuid
            );
            if (!orderViaAPI) {
                continue;
            }
            if (!businessItem.order) {
                businessItem.order = [];
            }
            for (const order of orderViaAPI) {
                await database.order.shared.extend(order);
                businessItem.order.push(order);
            }
        }
    }
    database.field.shared.markField("business", businessItem);
    await database.field.shared.extendFieldData(businessItem);
    businessItem._resource = "business";
    return businessItem as Business;
}

/** member access rules (of an admin or an extension) may open it to members - see scripts/shared/visibility.ts */
export const memberAccessAllowed = true;
