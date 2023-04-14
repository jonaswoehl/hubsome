import * as database from "../../database/index.js";
import { create as createUuid } from "../../shared/uuid.js";

export default async function (uuid, resource, resourceUuid) {
    try {
        if (!uuid) {
            uuid = createUuid();
        }
        await database.cart.data.create(uuid, resource, resourceUuid);
        return uuid
    } catch(error) {
        throw error
    }
}