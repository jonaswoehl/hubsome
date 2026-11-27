import type { HelperScope } from "@types";
import type { HelperOptions } from "@types";

import { translate as translateBackend } from "@src/scripts/locale/backend.js";
import { format } from "@src/scripts/shared/date.js";

export const scope: HelperScope = "shared";

/**
 * how long ago a date was, in the language of the backend - e.g. "just now", "5 min ago", "3 h ago", "yesterday",
 * "4 days ago", and the date itself from a week on
 * usage: {{timeAgo updated_at}}
 */
export default function (value: unknown, options: HelperOptions): string {
    if (!value || !(typeof value === "string" || typeof value === "number" || value instanceof Date)) {
        return "";
    }
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) {
        return "";
    }
    const locale = options?.data?.root?.connection?.request?.locale_backend;
    const translate = (term: string, count?: number) => translateBackend(term, locale, count === undefined ? null : { count });
    const minutes = Math.floor((Date.now() - date.getTime()) / 60000);
    if (minutes < 1) {
        return translate("just now");
    }
    if (minutes < 60) {
        return translate("{count} min ago", minutes);
    }
    const hours = Math.floor(minutes / 60);
    if (hours < 24) {
        return translate("{count} h ago", hours);
    }
    const days = Math.floor(hours / 24);
    if (days === 1) {
        return translate("yesterday");
    }
    if (days < 7) {
        return translate("{count} days ago", days);
    }
    return String(format(date, "dd.mm.yyyy"));
}
