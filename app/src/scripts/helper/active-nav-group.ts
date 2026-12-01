import type { HelperScope } from "@types";
import type { HelperOptions } from "@types";

export const scope: HelperScope = "backend";

/**
 * checks whether a navigation group contains the active navigation item, so it can be rendered open
 * usage (in the partial of a navigation group):
 * <details {{#if (activeNavGroup)}}open{{/if}}>{{> @partial-block}}</details>
 */
export default function (this: unknown, options: HelperOptions): boolean {
    const block = options?.data?.["partial-block"];
    if (typeof block !== "function") {
        return false;
    }
    const html = String(block(this, { data: options.data }) ?? "");
    return /class="active"/.test(html);
}
