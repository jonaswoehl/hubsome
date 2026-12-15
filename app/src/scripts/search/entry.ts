import type { SearchEntry, SearchSourceDefinition } from "@src/types/index.js";

/**
 * the entries of the search that are no items of a resource: the pages of the backend, and what extensions register
 * with the hook `search/register` - the sections of a theme, the pages of an external service. a search lists them
 * under their group, next to the items of the resources
 */

const codePattern = /^[a-z][a-z0-9_-]{1,62}$/;
const groupPattern = /^[a-z][a-z0-9_-]{0,62}$/;
const iconPattern = /^[a-z0-9][a-z0-9_-]*$/;

/** the sources of the extensions - declared anew on every boot */
const registered = new Map<string, SearchSourceDefinition>();

/**
 * 
 */
export function registerSearchSource(definition: SearchSourceDefinition): void {
    if (!definition || typeof definition !== "object") {
        throw "a search source is an object with code, target and entry";
    }
    const { code, target, entry } = definition;
    if (typeof code !== "string" || !codePattern.test(code)) {
        throw `the code of a search source takes lower case letters, digits, _ and - and starts with a letter: ${code}`;
    }
    if (target !== "backend" && target !== "frontend") {
        throw `the target of the search source ${code} is backend or frontend`;
    }
    if (typeof entry === "function") {
        registered.set(code, { code, target, entry });
        return;
    }
    if (!Array.isArray(entry)) {
        throw `the entry of the search source ${code} is a list of entries or a function returning them`;
    }
    const invalid = entry.find(item => !normalizeSearchEntry(item));
    if (invalid !== undefined) {
        throw `an entry of the search source ${code} requires a group (lower case letters, digits, _ and -), a title and a url: ${JSON.stringify(invalid)}`;
    }
    registered.set(code, { code, target, entry: entry.map(item => normalizeSearchEntry(item)!) });
}

/**
 * 
 */
export function clearSearchSourceRegistered(): void {
    registered.clear();
}

/**
 * 
 */
export function getSearchSourceRegistered(target: SearchSourceDefinition["target"]): SearchSourceDefinition[] {
    return [...registered.values()].filter(item => item.target === target);
}

/**
 * the entry as the search lists it, without what does not belong to it - null for one without a group, title or url
 */
export function normalizeSearchEntry(entry: unknown): SearchEntry | null {
    if (!entry || typeof entry !== "object" || Array.isArray(entry)) {
        return null;
    }
    const item = entry as Record<string, unknown>;
    if (
        typeof item.group !== "string" || !groupPattern.test(item.group) ||
        typeof item.title !== "string" || !item.title.trim() ||
        typeof item.url !== "string" || !item.url.trim()
    ) {
        return null;
    }
    const normalized: SearchEntry = { ...item, group: item.group, title: item.title, url: item.url };
    for (const key of ["description", "group_label", "icon"] as const) {
        if (key in normalized && typeof normalized[key] !== "string") {
            delete normalized[key];
        }
    }
    // the name of a file of the icons - no path, the backend reads the file by it
    if (typeof normalized.icon === "string" && !iconPattern.test(normalized.icon)) {
        delete normalized.icon;
    }
    for (const key of ["keyword", "component"] as const) {
        if (key in normalized) {
            const value = normalized[key];
            if (Array.isArray(value)) {
                normalized[key] = value.filter((text): text is string => typeof text === "string" && Boolean(text));
            } else {
                delete normalized[key];
            }
        }
    }
    return normalized;
}

/** 
 * whether the query is part of the title, description, keywords or address of the entry, without regard to case 
 */
export function isSearchEntryMatch(entry: SearchEntry, query: string): boolean {
    const needle = query.trim().toLowerCase();
    if (!needle) {
        return false;
    }
    return [entry.title, entry.description, entry.url, ...(entry.keyword ?? [])].some(
        value => typeof value === "string" && value.toLowerCase().includes(needle)
    );
}

/**
 * the entries by their group, each once (by group and address), marked with `_entry: true` - as a search lists them
 */
export function groupSearchEntry(entry: SearchEntry[]): Record<string, SearchEntry[]> {
    const result: Record<string, SearchEntry[]> = {};
    const seen = new Set<string>();
    for (const item of entry) {
        const key = `${item.group}\u0000${item.url}`;
        if (seen.has(key)) {
            continue;
        }
        seen.add(key);
        (result[item.group] ??= []).push({ ...item, _entry: true });
    }
    return result;
}

/**
 * appends the entries to the result of a search, each group to the list of the same key - `resource` (the option of
 * the search) keeps only the groups it names
 */
export function mergeSearchEntry(
    result: Record<string, Record<string, any>[]>,
    entry: Record<string, SearchEntry[]>,
    resource?: string[]
): Record<string, Record<string, any>[]> {
    for (const [group, item] of Object.entries(entry)) {
        if (resource && !resource.includes(group)) {
            continue;
        }
        result[group] = [...(result[group] ?? []), ...item];
    }
    return result;
}
