import type { ApiVersionChange, ApiVersionContext } from "@types";

/**
 * the versions of the api - `/api/v<n>/…`, and `/api/…` as the newest one (see docs/api.md, "Versions")
 *
 * the routes speak the current version only. an older one is the current one with the changes since laid back:
 * each breaking change is an `ApiVersionChange` of the version it came with, which lifts a request of the version
 * before to its own and lays its answer back down. a request of v1 runs through every change above 1 - up, oldest
 * first, the answer down, newest first. ending a version is deleting its changes
 *
 * a change touches the resources of hubsome only (`resource`): what an extension or a custom resource answers is
 * its own, the core can not lay it back
 */

/**
 * the newest version - the one the routes speak, and the one `/api` without a version answers in. a client that has to
 * rely on the shape of the answers names its version (`/api/v1`)
 */
export const apiVersionCurrent = 1;

/** the versions served, each under `/api/v<n>` */
export const apiVersionSupported: number[] = [1];

/** the breaking changes since v1, by the version they came with - none yet */
export const apiVersionChange: ApiVersionChange[] = [];

/** 
 * the version a path segment names (`v2`), null when it names none 
 */
export function toApiVersion(segment: string | undefined): number | null {
    const match = /^v(\d+)$/.exec(segment ?? "");
    return match ? Number(match[1]) : null;
}

/**
 * 
 */
function getChanges(context: ApiVersionContext): ApiVersionChange[] {
    if (context.resource === null || context.version >= apiVersionCurrent) {
        return [];
    }
    return apiVersionChange
        .filter(change => change.version > context.version && change.resource.includes(context.resource as string))
        .sort((a, b) => a.version - b.version);
}

/** 
 * the body of a request of an older version, as the routes take it 
 */
export function toVersionRequest(body: unknown, context: ApiVersionContext): unknown {
    let result = body;
    for (const change of getChanges(context)) {
        result = change.request ? change.request(result, context) : result;
    }
    return result;
}

/** 
 * an answer of the routes, as the version asked for has it 
 */
export function toVersionResponse(body: Record<string, unknown>, context: ApiVersionContext): Record<string, unknown> {
    let result = body;
    for (const change of getChanges(context).reverse()) {
        result = change.response ? change.response(result, context) : result;
    }
    return result;
}
