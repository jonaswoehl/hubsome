/**
 * recursively compares an object with a blueprint to determine, if they match: every key of the
 * blueprint has to be there with a value of the same type, nested objects included. keys only the
 * object has are fine. a blueprint value of `null` stands for "not set yet" and takes any value,
 * a list in the blueprint takes any list (its entries are not compared)
 */
export function compareRecursive(
    blueprint: Record<string, any>,
    object: Record<string, any>
): boolean {
    if (typeof blueprint !== "object" || blueprint === null) {
        return true;
    }
    if (Array.isArray(blueprint)) {
        return Array.isArray(object);
    }
    if (typeof object !== "object" || object === null || Array.isArray(object)) {
        return false;
    }
    for (const key in blueprint) {
        const blueprintValue = blueprint[key];
        if (blueprintValue === null) {
            continue;
        }
        if (typeof blueprintValue !== typeof object[key]) {
            return false;
        }
        if (!compareRecursive(blueprintValue, object[key])) {
            return false;
        }
    }
    return true;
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