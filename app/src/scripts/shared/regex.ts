/**
 * a letter or a digit of any script (e.g. "ä", "ß", "é") - a search query needs one, and the ranking tells the
 * boundaries of words by it. no `g` flag: the expression is used with `.test()`, which would otherwise carry
 * `lastIndex` over from one query to the next and reject every other valid query
 */
export const validSearchCharacter = /[\p{L}\p{N}]/u;

/**
 * a text as it is matched literally within a regular expression - its special characters escaped
 */
export function escapeRegExp(value: string): string {
    return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
