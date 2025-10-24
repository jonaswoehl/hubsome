import hook from "@src/scripts/hook/index.js";
import type {
    Cart,
    ResourceIdentifier,
    ResourceUUID
} from "@src/types/index.js";

export default async function (
    resource: string,
    resourceUuid: ResourceUUID,
    identifier?: string
): Promise<Cart> {
    if (resource !== "guest" && resource !== "member") {
        throw "invalid cart resource";
    }
    const cartExisting = await hook["cart/get-by-owner"](
        resource,
        resourceUuid,
        identifier
    );
    if (cartExisting) {
        return cartExisting;
    }
    return await hook["cart/create"]({
        resource,
        resource_uuid: resourceUuid,
        identifier
    });
}
