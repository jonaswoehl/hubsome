import crypto, { type UUID } from "crypto";

/**
 * creates a random UUID v4
 */
export function create(): UUID {
    return crypto.randomUUID();
}

/**
 * checks if a value is a uuid - a type guard, so a value of a request (`unknown`) is a string afterwards
 */
export function verify(value: unknown): value is string {
    const regexUuid =
        /^[0-9a-f]{8}-[0-9a-f]{4}-[0-5][0-9a-f]{3}-[089ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
    return typeof value === "string" && regexUuid.test(value);
}
