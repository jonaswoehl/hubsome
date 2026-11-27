import type { HelperScope } from "@types";
import type {
    HelperOptions,
    Resource
} from "@types";

import core from "@src/scripts/core/index.js";
import { getResourceTerm } from "@src/scripts/locale/backend.js";

export const scope: HelperScope = "backend";

/**
 * the name of a resource - of one of hubsome in the language of the backend (or of the website, when
 * rendered there), see `getResourceTerm` of scripts/locale/backend.ts. a custom resource is named by
 * its definition
 *
 * usage: {{terminology type="resource" term="member"}}
 */
export default function (this: any, options: HelperOptions<{
    type: "resource",
    term: string;
    alias: string;
}>): string | null {
    try {
        const { _resource_alias } = this ?? {};
        switch (options.hash.type) {
            case "resource": {
                const locale = options.data?.engine?.identifier === "backend"
                    ? options.data?.root?.connection?.request?.locale_backend
                    : options.data?.root?.connection?.request?.locale;
                const term = getResourceTerm(options.hash.term, locale);
                if (term) {
                    return term;
                }
                const resourceAliasData = (core.cache.core.get<Resource>("resource") ?? []).find(function (item) {
                    return item.code === (options.hash.alias || _resource_alias || options.hash.term);
                });
                if (!resourceAliasData) {
                    throw `resource ${options.hash.term} not found`;
                }
                return resourceAliasData.name;
            }
            default:
                throw "invalid type";
        }
    } catch (error) {
        console.log(error)
        return null;
    }
}
