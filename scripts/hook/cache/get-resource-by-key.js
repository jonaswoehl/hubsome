import { getResourceByKey } from "../../core/cache/core.js";

export default function (resource, key, value, clone) {
    return getResourceByKey(resource, key, value, clone);
}
