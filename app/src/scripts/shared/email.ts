/**
 * whether a text has the shape of an email address: a name, `@` and a domain with a dot, without spaces - whether the
 * address exists is not checked
 */
export function isEmail(value: unknown): boolean {
    return typeof value === "string" && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}
