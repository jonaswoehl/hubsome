import type { HelperScope } from "@types";

export const scope: HelperScope = "shared";

export default function (input: any): string {
    return typeof input;
}
