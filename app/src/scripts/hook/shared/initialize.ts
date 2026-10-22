import type {
    EventHookOptions,
    ResourceIdentifier,
    SharedTemplate,
    SharedTemplateUpdate
} from "@src/types/index.js";

import database from "@src/scripts/database/index.js";
import { transaction } from "@src/scripts/database/setup/connection.js";
import core from "@src/scripts/core/index.js";
import locale from "@src/scripts/locale/index.js";
import shared from "@src/scripts/shared/index.js";
import hook from "@src/scripts/hook/index.js";

import { recordEvent, takeSnapshot } from "../event/shared.js";
import { recordUpdate } from "./update.js";

export default async function<T extends Record<string,any>> (
    sharedData: T | SharedTemplateUpdate,
    resourceCode: ResourceIdentifier,
    options?: EventHookOptions
): Promise<T | SharedTemplate | void> {
    const { uuid, slug } = sharedData;
    const dataCurrent = await (async function () {
        if (!uuid && !slug) {
            return null;
        }
        if (uuid) {
            return await database.shared.data.get(uuid, resourceCode);
        }
        if (slug) {
            return await database.shared.data.getBySlug(slug, resourceCode);
        }
        return null;
    })();
    const before = dataCurrent && options?.event !== false
        ? takeSnapshot(resourceCode, dataCurrent.uuid)
        : null;
    const dataUpdated = dataCurrent ?? sharedData;
    if (!dataUpdated.uuid) {
        dataUpdated.uuid = shared.uuid.create();
    }
    const fieldsExtracted = await hook["field/extract"](
        resourceCode,
        sharedData
    );
    if (dataCurrent && fieldsExtracted) {
        const updated = fieldsExtracted.some(function (item) {
            return (
                toComparable(dataCurrent[item.code]) !==
                toComparable(sharedData[item.code as keyof SharedTemplateUpdate])
            );
        });
        if (!updated) {
            return;
        }
    }
    // the item and the values of its fields are written together - or not at all
    await transaction(async function (client) {
        if (dataCurrent) {
            await database.shared.data.update(
                {
                    ...dataCurrent,
                    ...sharedData,
                    // whoever initializes it now - not the one who changed the stored record last
                    updated_by: sharedData.updated_by ?? (sharedData as { created_by?: string }).created_by
                } as SharedTemplateUpdate,
                resourceCode,
                client
            );
        } else {
            await database.shared.data.create(
                {
                    ...sharedData,
                    created_by: sharedData.updated_by ? sharedData.updated_by : sharedData.created_by
                },
                resourceCode,
                client
            );
        }
        await database.field.shared.updateResourceFields(
            resourceCode,
            dataUpdated.uuid,
            fieldsExtracted,
            client
        );
    });
    const written = await core.cache.core.setCustomResourceItem(resourceCode, dataUpdated.uuid);
    // the fields flagged `localize` go into the dictionary, so they can be translated
    await locale.dictionary.syncResourceItem(resourceCode, dataUpdated.uuid, written);
    await core.cache.session.rebuild();
    if (dataCurrent) {
        if (options?.event !== false) {
            await recordUpdate(resourceCode, dataUpdated.uuid, before, sharedData, options?.event);
        }
    } else {
        await recordEvent({
            resource: resourceCode,
            resource_uuid: dataUpdated.uuid,
            event: "create",
            created_by: sharedData.updated_by ?? sharedData.created_by ?? null
        }, options?.event);
    }
    return core.cache.core.getResourceByKey(
        resourceCode,
        "uuid",
        dataUpdated.uuid
    );
}

/**
 * a field value as it is compared
 * 
 * a link that carries data of its own is compared in full, so no change of it is missed
 */
function toComparable(value: unknown): string {
    if (value === null || value === undefined) {
        return "";
    }
    if (Array.isArray(value)) {
        return JSON.stringify(value.map(toComparable));
    }
    if (typeof value === "object") {
        const record = value as { uuid?: unknown; data?: unknown; field_data?: unknown };
        const data = record.data ?? record.field_data;
        const hasData = typeof data === "object" && data !== null && Object.keys(data).length > 0;
        if (typeof record.uuid === "string" && !hasData) {
            return record.uuid;
        }
        return JSON.stringify(value);
    }
    return String(value);
}
