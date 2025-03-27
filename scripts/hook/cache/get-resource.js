import { get } from "../../core/cache/core.js";

export default function (resource, locale, clone) {
    return get(resource, locale, clone);
}
