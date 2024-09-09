import { advisor, field } from "../../database/index.js";
const database = {
    advisor,
    field
}
import { rebuild } from "../../core/cache/session.js";
import { getResourceByKey, initializeResource } from "../../core/cache/core.js";
const core = {
    cache: {
        session: {
            rebuild
        }
    }
}

export default async function (advisorData) {
    try {
        if (!advisorData) {
            throw "no advisor data provided"
        }
        const {
            uuid
        } = advisorData;
        await database.advisor.data.update(advisorData);
        if (advisorData.field.length > 0) {
            for (const { code, value } of advisorData.field) {
                const fieldData = await database.field.data.getByCode(code);
                if (!fieldData) {
                    throw `field with code ${code} not found`
                }
                await database.field.shared.updateResourceField("advisor", uuid, value, fieldData);
            }
        }
        for (const resource of ["advisor", "division", "business"]) {
            await initializeResource(resource)
        }
        await core.cache.session.rebuild();
        return getResourceByKey("advisor", "uuid", uuid)
    } catch (error) {
        throw error
    }
}