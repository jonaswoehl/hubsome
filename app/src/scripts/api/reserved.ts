/**
 * the first path segments below `/api` that the instances core answers itself
 */
export const apiSegmentReserved = [
    "health",
    "status",
    "media",
    "linkage",
    "article",
    "order",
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
    return typeof segment === "string" && (apiSegmentReserved as readonly string[]).includes(segment.toLowerCase());
}

/** 
 * throws for a path whose first segment the instances core answers itself 
 */
export function assertApiPathFree(path: string, what: string): void {
    const segment = getApiSegment(path);
    if (isApiSegmentReserved(segment)) {
        throw `${what} can not use "${segment}" - the instances core answers /api/${segment} itself (reserved: ${apiSegmentReserved.join(", ")})`;
    }
}
