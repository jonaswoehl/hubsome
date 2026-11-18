import { apiNativeResource } from "./native.js";
import { toApiVersion } from "./version.js";

/**
 * the first path segments below `/api` that the instances core answers itself - besides the resources of hubsome
 * (scripts/api/native.ts) and the versions (`v1`, `v2`, …, see scripts/api/version.ts)
 */
export const apiSegmentReserved = [
    "health",
    "status",
    "media",
    "linkage",
    "backup",
    "changes",
    "batch"
] as const;

/** 
 * extracts the first segment of a path below `/api`, e.g. `placeholder` of `/placeholder/:uuid/view` 
 */
export function getApiSegment(path: string): string | null {
    return path.split("/").filter(Boolean).at(0)?.toLowerCase() ?? null;
}

/**
 * 
 */
export function isApiSegmentReserved(segment: string | null | undefined): boolean {
    if (typeof segment !== "string") {
        return false;
    }
    const code = segment.toLowerCase();
    return (apiSegmentReserved as readonly string[]).includes(code)
        || apiNativeResource.some(item => item.code === code)
        || toApiVersion(code) !== null;
}

/** 
 * throws for a path whose first segment the instances core answers itself 
 */
export function assertApiPathFree(path: string, what: string): void {
    const segment = getApiSegment(path);
    if (isApiSegmentReserved(segment)) {
        throw `${what} can not use "${segment}" - the instances core answers /api/${segment} itself (reserved: ${apiSegmentReserved.join(", ")}, the resources of hubsome and v<n>)`;
    }
}
