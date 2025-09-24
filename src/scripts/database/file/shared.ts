import type { ExtendableResource, ExtendIssuer, File, FileRaw } from "@types";

import { extend as sharedExtend } from "@src/scripts/database/shared/data.js";

export const extendableResources: ExtendableResource[] = [
    {
        resource: "file",
        code: "version"
    },
    {
        resource: "tag",
        code: "tag"
    },
    {
        resource: "policy",
        code: "policy"
    }
];

export async function extend(
    fileItem: FileRaw,
    options?: {
        issuer?: ExtendIssuer;
    }
): Promise<File> {
    switch (options?.issuer) {
        case "shared_extend":
            break;
        default:
            await sharedExtend(fileItem, "file", extendableResources, options);
            break;
    }
    fileItem._resource = "file";
    return fileItem as unknown as File;
}
