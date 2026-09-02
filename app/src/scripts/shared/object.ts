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