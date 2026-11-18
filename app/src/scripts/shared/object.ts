/**
 * recursively compares an object with a blueprint to determine, if they match
 */
export function compareRecursive(
    blueprint: Record<string, any>,
    object: Record<string, any>
): boolean {
    try {
        if (typeof blueprint !== "object") {
            return true;
        }
        if (typeof blueprint !== typeof object) {
            throw `type of blueprint not matching original`;
        }
        for (const key in blueprint) {
            if (typeof blueprint[key] !== typeof object[key]) {
                throw `typeof blueprint not matching typeof object at key ${key}`;
            }
            compareRecursive(blueprint[key], object[key]);
        }
        return true;
    } catch (error) {
        return false;
    }
}

type DeepWithoutUndefined<T> = T extends (infer U)[]
    ? DeepWithoutUndefined<U>[]
    : T extends object
    ? { [K in keyof T]-?: DeepWithoutUndefined<Exclude<T[K], undefined>> }
    : T;

/**
 * recursively removes keys with an `undefined` value so "not provided" doesn't
 * get sent as an explicit override to insert/update calls (exactOptionalPropertyTypes
 * treats an explicit `undefined` differently from a missing key)
 */
export function stripUndefined<T>(input: T): DeepWithoutUndefined<T> {
    if (Array.isArray(input)) {
        return input.map(stripUndefined) as DeepWithoutUndefined<T>;
    }
    if (input && typeof input === "object") {
        for (const key in input as Record<string, any>) {
            const value = (input as Record<string, any>)[key];
            if (value === undefined) {
                delete (input as Record<string, any>)[key];
            } else {
                (input as Record<string, any>)[key] = stripUndefined(value);
            }
        }
    }
    return input as DeepWithoutUndefined<T>;
}

/** 
 * the object given, laid over the stored one - nested objects too, lists are replaced 
 */
export function mergeDeep<T>(base: T, patch: unknown): T {
    if (typeof base !== "object" || base === null || Array.isArray(base) || typeof patch !== "object" || patch === null || Array.isArray(patch)) {
        return (patch === undefined ? base : patch) as T;
    }
    const result: Record<string, unknown> = { ...(base as Record<string, unknown>) };
    for (const [key, value] of Object.entries(patch)) {
        result[key] = mergeDeep(result[key], value);
    }
    return result as T;
}