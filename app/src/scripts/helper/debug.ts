import type { HelperScope } from "@types";

export const scope: HelperScope = "shared";

export default function (data: any) {
    console.log(data);
    return JSON.stringify(data);
}
