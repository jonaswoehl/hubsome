import type { HelperScope } from "@types";
import type { HelperOptions } from "@types";

import { Status } from "@src/scripts/shared/status.js";

export const scope: HelperScope = "shared";

export default function (
    code: number,
    message: string | undefined,
    options: HelperOptions
) {
    switch (arguments.length) {
        case 1:
            code = 404;
            message = undefined;
            options = arguments[0];
            break;
        case 2:
            code = 404;
            message = arguments[0];
            options = arguments[1];
            break;
    }
    throw new Status(code, message);
}
