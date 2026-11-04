import type { ExtendableResource, ExtendIssuer, File, FileRaw, ResourceBase, ResourceReader } from "@types";
import verifyPolicy from "@src/scripts/hook/policy/verify.js";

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

/** a file (no folder) a policy lets the reader in to - see `ResourceVisibility` */
export function isVisible(item: Record<string, unknown>, reader: ResourceReader): boolean {
    return item.kind === "file" && verifyPolicy(item as unknown as ResourceBase, reader?.item as never, reader?.resource);
}
