import type { AcceptLanguageHeaderDefinition } from "@types";

/**
 * the entries of an `Accept-Language` header, by their quality and then their order - e.g.
 * `de-AT,en;q=0.8` is `de` (`de-AT`), then `en`. `*` and entries of the quality 0 or a malformed one
 * are left out, as they name no language to pick: the header is up to the client
 */
export function parseAcceptLanguage(header: string | null | undefined): AcceptLanguageHeaderDefinition[] {
    if (typeof header !== "string" || !header) {
        return [];
    }
    return header
        .split(",")
        .map(function (item, index) {
            const [tag = "", ...parameter] = item.trim().split(";");
            const language = tag.trim();
            const qualityDefinition = parameter.map(entry => entry.trim()).find(entry => /^q=/i.test(entry));
            // an entry without a quality has the quality 1, the name of the parameter is case-insensitive (RFC 9110)
            const quality = qualityDefinition ? Number(qualityDefinition.slice(2)) : 1;
            return {
                language,
                locale: language.toLowerCase().split("-")[0] ?? language,
                quality: Number.isFinite(quality) ? quality : 0,
                index
            };
        })
        .filter(item => item.language && item.language !== "*" && item.quality > 0)
        .sort((a, b) => b.quality - a.quality || a.index - b.index)
        .map(({ index: _index, ...item }) => item);
}

/**
 * the first language of an `Accept-Language` header that is supported - `de-AT` matches `de`
 */
export function getAcceptedLocale<T extends string>(
    header: string | null | undefined,
    isSupported: (locale: string) => locale is T
): T | null;
export function getAcceptedLocale(
    header: string | null | undefined,
    isSupported: (locale: string) => boolean
): string | null;
export function getAcceptedLocale(
    header: string | null | undefined,
    isSupported: (locale: string) => boolean
): string | null {
    return parseAcceptLanguage(header).find(item => isSupported(item.locale))?.locale ?? null;
}
