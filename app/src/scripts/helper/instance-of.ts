import type { HelperScope } from "@types";
import type {
    HelperOptions,
    ResourceBase,
    ResourceIdentifier,
    SharedTemplate
} from "@types";

export const scope: HelperScope = "shared";

export default function (
    this: any,
    item: SharedTemplate,
    resource: ResourceIdentifier | undefined,
    options: HelperOptions
): string | boolean | null {
    try {
        if (arguments.length === 2) {
            resource = undefined;
            options = arguments[1];
        }
        switch (arguments.length) {
            case 2:
                if (!item._resource) {
                    throw "no resource found";
                }
                switch (options.hash.type) {
                    case "alias":
                        if (!item._resource_alias) {
                            throw "no resource alias found";
                        }
                        return item._resource_alias;
                    case "prefer_alias":
                        if (item._resource_alias) {
                            return item._resource_alias;
                        }
                    default:
                        return item._resource;
                }
            case 3:
                if (!resource) {
                    throw "missing resource input";
                }
                if (item._resource === resource) {
                    return options.fn ? options.fn(this) : true;
                } else {
                    return options.inverse ? options.inverse(this) : false;
                }
            default:
                throw "invalid argument length";
        }
    } catch (error) {
        return null;
    }
}
