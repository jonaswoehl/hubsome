import { update } from "../../database/member/data.js";
import { getByCode } from "../../database/field/data.js";
import { updateResourceField } from "../../database/field/shared.js";
const database = {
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
            update
        }
    }
}
import { rebuild } from "../../core/cache/session.js";
import { getResourceByKey, initializeDatabaseBusiness, initializeDatabaseMember, initializeDatabaseResource } from "../../core/cache/core.js";
const core = {
    cache: {
        core: {
            initializeDatabaseBusiness,
            initializeDatabaseMember
        },
        session: {
            rebuild
        }
    }
}

export default async function (memberData, resourceCode) {
    try {
        const {
            uuid
        } = memberData;
        await database.member.data.update(memberData, resourceCode);
        if (memberData.field.length > 0) {
            for (const { code, value } of memberData.field) {
                const fieldData = await database.field.data.getByCode(code);
                if (!fieldData) {
                    throw `field with code ${code} not found`
                }
                await database.field.shared.updateResourceField(resourceCode ?? "member", uuid, value, fieldData);
            }
        }
        await initializeDatabaseMember();
        if (resourceCode) {
            await initializeDatabaseResource()
        }
        await initializeDatabaseBusiness();
        await core.cache.session.rebuild();
        return getResourceByKey(resourceCode ?? "member", "uuid", uuid)
    } catch(error) {
        throw error
    }
}