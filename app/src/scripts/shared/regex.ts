// no `g` flag: the expression is used with `.test()`, which would otherwise carry `lastIndex` over
// from one query to the next and reject every other valid query
export const validSearchCharacter = /[a-zA-Z0-9.]/;

/**
 * a text as it is matched literally within a regular expression - its special characters escaped
 */
export function escapeRegExp(value: string): string {
    return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
