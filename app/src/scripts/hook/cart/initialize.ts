import hook from "@src/scripts/hook/index.js";
import { isMemberTemplate } from "@src/scripts/session/member-template.js";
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
    // a member or a custom resource built on the member template
    if (resource !== "guest" && !isMemberTemplate(resource)) {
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
