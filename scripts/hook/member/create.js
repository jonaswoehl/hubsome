import { create as createUuid } from "../../shared/uuid.js";
import { create as createMember } from "../../database/member/data.js";
import { create as createEvent } from "../../database/event/data.js";
import { getByCode } from "../../database/field/data.js";
import { updateResourceField } from "../../database/field/shared.js";
const database = {
    event: {
        data: {
            create: createEvent
        }
    },
    field: {
        data: {
            getByCode
        },
        shared: {
            updateResourceField
        }
    },
    member: {
        data: {
            create: createMember
        }
    }
};
import extract from "../field/extract.js";
import {
    getResourceByKey,
    addResource,
    initializeResource
} from "../../core/cache/core.js";
import { rebuild } from "../../core/cache/session.js";
const core = {
    cache: {
        session: {
            rebuild
        }
    }
};

/**
 *
 * @param {import("@hubsome/types").Member | import("@hubsome/types").MemberTemplate} memberData
 * @param {import("@hubsome/types").ResourceIdentifier} [resourceCode] in case a custom resource based on the member template should be created
 * @returns {Promise<import("@hubsome/types").Member | import("@hubsome/types").MemberTemplate>}
 */
export default async function (memberData, resourceCode) {
    try {
        const uuid = createUuid();
        memberData.uuid = uuid;
        await database.member.data.create(memberData, resourceCode);
        const fieldsExtracted = await extract(
            resourceCode ?? "member",
            memberData
        );
        for (const { code, value } of fieldsExtracted ?? []) {
            const fieldData = await database.field.data.getByCode(code, "member");
            if (!fieldData) {
                throw `field with code ${code} not found`;
            }
            await database.field.shared.updateResourceField(
                resourceCode,
                uuid,
                value,
                fieldData
            );
        }
        await addResource(
            "member",
            uuid,
            resourceCode ? { resource_alias: resourceCode } : undefined
        );
        if (resourceCode) {
            await initializeResource("resource");
        }
        await core.cache.session.rebuild();
        return getResourceByKey(resourceCode ?? "member", "uuid", uuid);
    } catch (error) {
        throw error;
    }
}
