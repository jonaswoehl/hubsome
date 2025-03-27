/**
 *
 * @param {object} item
 * @param {import("@hubsome/types").ResourceIdentifier | undefined} resource
 * @param {import("@hubsome/types").HelperOptions} options
 * @returns
 */
export default function (item, resource, options) {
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
        }
    } catch (error) {
        return null;
    }
}
