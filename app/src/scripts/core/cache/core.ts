import type {
    Article,
    Country,
    Field,
    File,
    ListenerBackendMap,
    Resource,
    ResourceIdentifier,
    ResourceUUID,
    Setting,
    ResourceBase,
    ResourceTable,
    SettingCoreLinkage,
} from "@types";

import path from "path";
import { EventEmitter } from "node:events";

import database from "@src/scripts/database/index.js";
import * as config from "@src/config.js";
import locale from "@src/scripts/locale/index.js";
import { getResourceUrl } from "@src/scripts/route/site.js";
import { getParent, getChildren } from "@src/scripts/database/shared/data.js";
import { rebuildAliasMap, rebuildSiteMap } from "@src/routes/frontend/site.js";
import { getLocalizableResources } from "@src/scripts/locale/shared.js";

import { initializeCache as initializeMediaCache } from "@src/scripts/core/cache/media.js";
import { setEditorCardStyle, setEditorClassPrefix, setEditorDepthMax } from "@src/scripts/editor/editor-card.js";
import * as initializeState from "@src/scripts/initialize/state.js";

/**
 * tells what wants to know that the items of a resource changed, e.g. the member access of the contexts - see `onChange`.
 * created on first use by a function declaration, which is hoisted: a module this one imports (e.g. the tags, through
 * the route of the sites) registers its callback while this module is still being evaluated - a `const` or
 * `let` would not be initialized yet at that point, so the instance is kept on the function itself
 */
function emitter(): EventEmitter {
    const self = emitter as typeof emitter & { instance?: EventEmitter };
    return (self.instance ??= new EventEmitter());
}

/**
 * calls back with the code of a resource whenever its items in the cache change - `*` when the whole cache was emptied.
 */
export function onChange(callback: (resource: string) => void): void {
    emitter().on("change", function (resource: string) {
        try {
            callback(resource);
        } catch (error) {
            console.trace(error);
        }
    });
}

/** the cache, telling `onChange` about every resource it overwrites */
class CacheCore<K, V> extends Map<K, V> {
    override set(key: K, value: V): this {
        super.set(key, value);
        emitter().emit("change", String(key));
        return this;
    }
    override delete(key: K): boolean {
        const deleted = super.delete(key);
        emitter().emit("change", String(key));
        return deleted;
    }
    override clear(): void {
        super.clear();
        emitter().emit("change", "*");
    }
}

export const cache: Map<ResourceIdentifier, any> = new CacheCore();
const cacheLocalized: Record<string, Map<string, any[]>> = {};

/**
 * gets all items of a resource from the cache
 */
export function get<T>(
    key: "setting",
    localeRequested?: string | null,
    clone?: boolean
): Setting;
export function get<T>(
    key: "listener",
    localeRequested?: string | null,
    clone?: boolean
): ListenerBackendMap;
export function get<T = ResourceBase>(
    key: string,
    localeRequested?: string | null,
    clone?: boolean
): T[];
export function get<T>(
    key: string,
    /** e.g. de, en */
    localeRequested?: string | null,
    /** wether the found data should be cloned, otherwise a reference to the cache object is returned */
    clone?: boolean
): T | T[] | null {
    if (arguments.length === 2 && typeof arguments[1] === "boolean") {
        localeRequested = null;
        clone = arguments[1];
    }
    if (localeRequested) {
        const supported = locale.request.getSupported();
        if (!supported.includes(localeRequested)) {
            throw `unsupported locale ${localeRequested} provided`;
        }
    }
    const result =
        localeRequested && locale.request.getDefault() !== localeRequested
            ? cacheLocalized[localeRequested]?.get(key)
            : cache.get(key);
    if (!result) {
        return null;
    }
    return clone ? structuredClone(result) : result;
}

/**
 * finds a specific item in the cache - null when the resource has no items or none with that value
 */
export function findResourceByKey<T>(
    resource: ResourceIdentifier,
    key: string,
    value: any,
    clone?: boolean
): T | null {
    // a resource that is no list (e.g. `setting`, a single object) has no items to find
    const items = get<T>(resource);
    const data = Array.isArray(items)
        ? items.find(item => item[key as keyof T] === value)
        : null;
    if (!data) {
        return null;
    }
    return clone ? structuredClone(data) : data;
}

/**
 * gets a specific item from the cache - throws when it is not there, see `findResourceByKey` for a lookup that may
 * find nothing
 */
export function getResourceByKey<T>(
    resource: ResourceIdentifier,
    key: string,
    value: any,
    clone?: boolean
): T {
    if (get<T>(resource) === null) {
        throw "cache is null";
    }
    const data = findResourceByKey<T>(resource, key, value, clone);
    if (!data) {
        if (config.app.log_level === "debug") {
            console.log(arguments)
        }
        throw "item not found in cache";
    }
    return data;
}

/**
 * adds an item of a resource to the cache
 */
export function addToResource(
    resource: ResourceIdentifier,
    data: ResourceBase
) {
    let cacheCore = get(resource);
    if (!cacheCore) {
        cacheCore = [];
    }
    cacheCore.push(data);
    cache.set(resource, cacheCore);
}

/**
 * overwrites the cache of a specific resource
 */
export function set(
    resource: ResourceIdentifier,
    data: Record<string, any>[] | null
): void {
    if (!resource) {
        throw "no resource provided";
    }
    if (Array.isArray(data) && data.length === 0) {
        data = null;
    }
    cache.set(resource, data);
}

/**
 * fully empties the core cache
 */
export function clear() {
    cache.clear();
}

/** the resources of hubsome whose items may have an address of their own without a text to translate */
const resourceAddressed: ResourceIdentifier[] = ["business", "member"];

/**
 * rebuilds all cached locales - of the resources with texts to translate, and of those whose items have an address: it
 * carries the language, and without a copy their pages are not found in any language but the default one
 */
export async function buildLocaleCache(): Promise<void> {
    const resourceToLocalize = new Set<ResourceIdentifier>([
        ...getLocalizableResources(),
        ...resourceAddressed,
        ...(get<Resource>("resource") ?? []).map(item => item.code)
    ]);
    for (const resource of resourceToLocalize) {
        await cacheResourceLocale(resource);
    }
}

/**
 * rebuilds the locale cache for a given resource
 */
export async function cacheResourceLocale(
    resource: ResourceIdentifier
): Promise<void> {
    for (const localeItem of getLocaleLocalized()) {
        const resourceData = get(resource, null, true);
        if (!cacheLocalized[localeItem]) {
            cacheLocalized[localeItem] = new Map();
        }
        // also without any item left, the copies of the deleted ones would stay otherwise
        cacheLocalized[localeItem].delete(resource);
        if (!resourceData) {
            continue;
        }
        for (const item of resourceData) {
            localizeItem(item, resource, localeItem);
        }
        cacheLocalized[localeItem].set(resource, resourceData);
    }
}

/**
 * the languages a localized copy of the cache is kept for - every supported one but the default, whose
 * requests `get` answers from the core cache itself, so a copy of it would only take up memory
 */
function getLocaleLocalized(): string[] {
    const localeDefault = locale.request.getDefault();
    return locale.request.getSupported().filter(localeItem => localeItem !== localeDefault);
}

/**
 * localizes a copy of a cached item in place - its fields, and its url when the resource has own ones
 */
function localizeItem(
    item: ResourceBase,
    resource: ResourceIdentifier,
    localeItem: string
): void {
    try {
        locale.localize.resource(item, resource, localeItem);
    } catch (error) { }
    // if the resource has an own url, set it to the the locale currently being processed
    const localeDefault = locale.request.getDefault();
    const record = item as { url?: unknown };
    if (localeItem !== localeDefault && typeof record.url === "string" && locale.request.getMethod() === "parameter") {
        record.url = localizeUrl(record.url, localeDefault, localeItem);
    }
}

/**
 * the items a write to the core cache touched, by resource - see `setCustomResourceItem`
 */
export type WrittenItemMap = Map<ResourceIdentifier, Set<ResourceUUID>>;

/**
 * whether an item is part of the written ones
 */
function hasWrittenItem(written: WrittenItemMap, resourceCode: ResourceIdentifier, resourceUuid: ResourceUUID): boolean {
    return written.get(resourceCode)?.has(resourceUuid) ?? false;
}

/**
 * adds an item to the written ones
 */
function addWrittenItem(written: WrittenItemMap, resourceCode: ResourceIdentifier, resourceUuid: ResourceUUID): void {
    const uuidList = written.get(resourceCode);
    if (uuidList) {
        uuidList.add(resourceUuid);
    } else {
        written.set(resourceCode, new Set([resourceUuid]));
    }
}

/**
 * brings the locale cache in step with the items a write to the core cache touched
 * 
 * only these items are localized anew, instead of every item of their resources: an item that is gone from the core cache is dropped
 * from the locale cache as well. a resource without a locale cache yet gets a complete one
 */
export async function cacheResourceItemLocale(
    written: WrittenItemMap
): Promise<void> {
    const localeLocalized = getLocaleLocalized();
    for (const [resource, uuidList] of written) {
        // a built-in resource takes care of its locale cache itself, see `updateResource`
        if (!getCustomResourceDefinition(resource)) {
            continue;
        }
        if (localeLocalized.some(localeItem => !cacheLocalized[localeItem]?.get(resource))) {
            await cacheResourceLocale(resource);
            continue;
        }
        // the written items still in the core cache - the ones missing were removed
        const itemWritten = (get<ResourceBase>(resource) ?? []).filter(item => uuidList.has(item.uuid));
        for (const localeItem of localeLocalized) {
            const copyByUuid = new Map<ResourceUUID, ResourceBase>();
            for (const item of itemWritten) {
                const copy = structuredClone(item);
                localizeItem(copy, resource, localeItem);
                copyByUuid.set(item.uuid, copy);
            }
            // a new list rather than the cached one changed in place, which a request may be reading
            const added = new Map(copyByUuid);
            const localized = cacheLocalized[localeItem]!.get(resource)!.flatMap(entry => {
                if (!uuidList.has(entry.uuid)) {
                    return [entry];
                }
                added.delete(entry.uuid);
                const copy = copyByUuid.get(entry.uuid);
                return copy ? [copy] : [];
            });
            localized.push(...added.values());
            cacheLocalized[localeItem]!.set(resource, localized);
        }
    }
}

/**
 * swaps the locale prefix of a site url - `/de/projekte` becomes `/en/projekte`, `/de` becomes `/en`
 */
function localizeUrl(url: string, localeFrom: string, localeTo: string): string {
    if (url === `/${localeFrom}`) {
        return `/${localeTo}`;
    }
    if (url.startsWith(`/${localeFrom}/`)) {
        return `/${localeTo}/${url.slice(localeFrom.length + 2)}`;
    }
    return url;
}

/**
 * rebuilds the addresses of the items, the ones of their localized copies included - they depend on the page that renders
 * an item and its collections, so a change of these moves items that are not written themselves
 */
function rebuildAddress(): void {
    try {
        rebuildAliasMap();
        const localeDefault = locale.request.getDefault();
        const isParameter = locale.request.getMethod() === "parameter";
        const resourceCustom = (get<Resource>("resource") ?? []).map(item => item.code);
        for (const resource of ["article", ...resourceAddressed, ...resourceCustom]) {
            const urlByUuid = new Map(
                (get<ResourceBase & { url?: unknown }>(resource) ?? []).map(item => [item.uuid, item.url])
            );
            for (const localeItem of getLocaleLocalized()) {
                for (const copy of cacheLocalized[localeItem]?.get(resource) ?? []) {
                    const url = urlByUuid.get(copy.uuid);
                    if (typeof url === "string") {
                        copy.url = isParameter ? localizeUrl(url, localeDefault, localeItem) : url;
                    }
                }
            }
        }
    } catch (error) { }
}

type AddResourceOptions = {
    skip_extend?: boolean;
    resource_alias?: string;
};

/**
 * adds a recently created resource data object to the core cache
 * the resource data is searched by the `uuid` in the database and (if found) written to the cache
 */
export async function addResource(
    resource: ResourceIdentifier,
    resourceUuid: ResourceUUID,
    options?: AddResourceOptions
): Promise<void> {
    try {
        // a custom resource built on a template (e.g. one on the member template) is cached under its own code
        const resourceCached = options?.resource_alias ?? resource;
        let resourcesInCache = cache.get(resourceCached);
        if (!resourcesInCache) {
            console.log(`no ${resourceCached} found in core cache`);
            cache.set(resourceCached, []);
            resourcesInCache = cache.get(resourceCached);
        }
        const resourceData = await database[resource as ResourceTable].data.get(
            resourceUuid,
            options?.resource_alias ?? undefined
        );
        if (!resourceData) {
            throw `${resource} with uuid ${resourceUuid} not found in database`;
        }
        const extended = await database[
            resource as ResourceTable
        ].shared.extend(resourceData as never, options);
        resourcesInCache.push(extended);
        // changed in place, not through `cache.set`
        emitter().emit("change", String(resourceCached));
        if (resourceAddressed.includes(resourceCached)) {
            await addResourceLocale(resourceCached, extended as ResourceBase);
        }
        switch (resource) {
            case "file":
                initializeMediaCache();
                break;
        }
    } catch (error) {
        console.trace(error);
        throw error;
    }
}

/**
 * adds a created item to the localized copies of its resource - only this one, as many may be created in a row
 */
async function addResourceLocale(resource: ResourceIdentifier, item: ResourceBase): Promise<void> {
    // gives the item its address, which the copies take over
    rebuildAddress();
    const localeLocalized = getLocaleLocalized();
    if (localeLocalized.some(localeItem => !cacheLocalized[localeItem]?.get(resource))) {
        await cacheResourceLocale(resource);
        return;
    }
    for (const localeItem of localeLocalized) {
        const copy = structuredClone(item);
        localizeItem(copy, resource, localeItem);
        cacheLocalized[localeItem]!.get(resource)!.push(copy);
    }
}

type UpdateResourceOptions = {
    skip_relations?: boolean;
    resource_alias?: string;
};

/**
 * updates a recently updated resource data object in the core cache
 */
export async function updateResource(
    resource: ResourceIdentifier,
    resourceUuid: ResourceUUID,
    options?: UpdateResourceOptions
): Promise<void> {
    const resourceToSearch = options?.resource_alias ?? resource;
    const resourceData = await database[resource as ResourceTable].data.get(
        resourceUuid,
        options?.resource_alias
    );
    if (!resourceData) {
        throw `${resourceToSearch} with uuid ${resourceUuid} not found in database`;
    }
    if ("extend" in database[resource as ResourceTable].shared) {
        await database[resource as ResourceTable].shared.extend(
            resourceData as never
        );
    }
    const resourcesInCache = cache.get(resourceToSearch);
    const index = resourcesInCache.findIndex(function (item: ResourceBase) {
        return item.uuid === resourceUuid;
    });
    if (index === -1) {
        throw `${resourceToSearch} with uuid ${resourceUuid} not found in cache`;
    }
    resourcesInCache[index] = resourceData;
    // changed in place, not through `cache.set`
    emitter().emit("change", String(resourceToSearch));
    switch (resource) {
        case "article": {
            if (options?.skip_relations) {
                break;
            }
            const parent = await getParent<Article>(
                resourceUuid,
                resource,
                "child"
            );
            if (parent) {
                await updateResource(resource, parent.uuid, {
                    skip_relations: true
                });
            }
            const children = await getChildren<Article>(
                resourceUuid,
                resource,
                "child"
            );
            if (children) {
                for (const { uuid } of children) {
                    await updateResource(resource, uuid, {
                        skip_relations: true
                    });
                }
            }
            break;
        }
        case "file": {
            if (options?.skip_relations) {
                break;
            }
            const children = await getChildren<File>(
                resourceUuid,
                resource,
                "version"
            );
            if (children) {
                for (const { uuid } of children) {
                    await updateResource(resource, uuid, {
                        skip_relations: true
                    });
                }
            }
            break;
        }
    }
    // the address first - the localized copies take it over
    rebuildAddress();
    await cacheResourceLocale(resource);
}

type RemoveResourceOptions = {
    skip_relations?: boolean;
};

/**
 * removes a resource data object from the core cache
 */
export async function removeResource(
    resource: ResourceIdentifier,
    resourceUuid: ResourceUUID,
    options?: RemoveResourceOptions
): Promise<void> {
    const resourcesInCache = get(resource);
    if (!resourcesInCache) {
        throw `resource ${resource} not found in cache`;
    }
    const index = resourcesInCache.findIndex(function (item: any) {
        return item.uuid === resourceUuid;
    });
    if (index === -1) {
        throw `${resource} with uuid ${resourceUuid} not found in cache`;
    }
    resourcesInCache.splice(index, 1);
    // changed in place, not through `cache.set`
    emitter().emit("change", String(resource));

    switch (resource) {
        case "article": {
            if (options?.skip_relations) {
                break;
            }
            const parent = await getParent<Article>(
                resourceUuid,
                resource,
                "child"
            );
            if (parent) {
                await updateResource(resource, parent.uuid, {
                    skip_relations: true
                });
            }
            const children = await getChildren<Article>(
                resourceUuid,
                resource,
                "child"
            );
            if (children) {
                for (const { uuid } of children) {
                    await updateResource(resource, uuid, {
                        skip_relations: true
                    });
                }
            }
            break;
        }
        case "file": {
            if (options?.skip_relations) {
                break;
            }
            const children = await getChildren<File>(
                resourceUuid,
                resource,
                "version"
            );
            if (children) {
                for (const { uuid } of children) {
                    await removeResource(resource, uuid, {
                        skip_relations: true
                    });
                }
            }
            break;
        }
    }
}

/**
 * extends a single item of a custom resource the way the core cache holds it
 */
async function extendCustomResourceItem(
    resourceDefinition: Resource,
    resourceItem: Record<string, any>
): Promise<Record<string, any>> {
    // the extend of the template marks and resolves the fields of the custom resource itself, by its alias
    resourceItem._resource_alias = resourceDefinition.code;
    let fieldsExtended = false;
    try {
        await database[
            resourceDefinition.template as ResourceTable
        ].shared.extend(resourceItem as never);
        fieldsExtended = true;
    } catch (error) { }
    if (!fieldsExtended) {
        database.field.shared.markField(resourceDefinition.code, resourceItem);
        await database.field.shared.extendFieldData(resourceItem);
    }
    try {
        resourceItem.url = getResourceUrl({
            slug: resourceItem.slug,
            page_uuid: resourceItem.page_uuid
        });
    } catch (error) { }
    resourceItem._resource = resourceDefinition.template;
    resourceItem._resource_alias = resourceDefinition.code;
    return resourceItem;
}

function getCustomResourceDefinition(
    resourceCode: ResourceIdentifier
): Resource | null {
    return (
        get<Resource>("resource")?.find(function (item) {
            return item.code === resourceCode;
        }) ?? null
    );
}

/**
 * wether a field value - as the core cache holds it - is or contains the item with the given uuid
 * a resolved `select` holds the linked item, a resolved `multi_select` a list of them, an unresolved one the plain uuid
 */
function holdsItem(value: unknown, uuid: ResourceUUID): boolean {
    if (Array.isArray(value)) {
        return value.some(function (entry) {
            return holdsItem(entry, uuid);
        });
    }
    if (typeof value === "string") {
        return value === uuid;
    }
    return (
        typeof value === "object" &&
        value !== null &&
        (value as { uuid?: unknown }).uuid === uuid
    );
}

/**
 * the cached items that hold a copy of a changed item through one of their `select`/`multi_select` fields are extended anew,
 * and so on along the chain of links - `visited` keeps a cycle of links from being followed forever
 */
async function refreshLinkingItems(
    resourceCode: ResourceIdentifier,
    resourceUuid: ResourceUUID,
    visited: WrittenItemMap
): Promise<void> {
    addWrittenItem(visited, resourceCode, resourceUuid);
    const fields =
        get<Field>("field")?.filter(function (item) {
            return (
                item.source_resource === resourceCode &&
                (item.type === "select" || item.type === "multi_select")
            );
        }) ?? [];
    for (const field of fields) {
        const linking =
            get<ResourceBase & Record<string, any>>(field.resource)?.filter(
                function (item) {
                    return holdsItem(item[field.code], resourceUuid);
                }
            ) ?? [];
        for (const { uuid } of linking) {
            if (hasWrittenItem(visited, field.resource, uuid)) {
                continue;
            }
            if (getCustomResourceDefinition(field.resource)) {
                await writeCustomResourceItem(field.resource, uuid, visited);
                continue;
            }
            await updateResource(field.resource, uuid);
            await refreshLinkingItems(field.resource, uuid, visited);
        }
    }
}

async function writeCustomResourceItem(
    resourceCode: ResourceIdentifier,
    resourceUuid: ResourceUUID,
    visited: WrittenItemMap
): Promise<void> {
    const definition = getCustomResourceDefinition(resourceCode);
    if (!definition) {
        throw `custom resource ${resourceCode} not found in core cache`;
    }
    // built-in resources are statically-imported `database` modules, the custom resource's items are read from its own table
    const databaseModule = database as Record<string, any>;
    const resourceData = await databaseModule[definition.template].data.get(
        resourceUuid,
        resourceCode
    );
    if (!resourceData) {
        throw `${resourceCode} with uuid ${resourceUuid} not found in database`;
    }
    await extendCustomResourceItem(definition, resourceData);
    const resourcesInCache = get<ResourceBase>(resourceCode) ?? [];
    const index = resourcesInCache.findIndex(function (item) {
        return item.uuid === resourceUuid;
    });
    if (index === -1) {
        resourcesInCache.push(resourceData);
    } else {
        resourcesInCache[index] = resourceData;
    }
    cache.set(resourceCode, resourcesInCache);
    await refreshLinkingItems(resourceCode, resourceUuid, visited);
}

/**
 * writes a single created or updated item of a custom resource to the core cache - instead of rebuilding every item of every custom resource.
 * returns every item that was written along the way, the item itself and the ones linking to it - see `cacheResourceItemLocale`
 */
export async function setCustomResourceItem(
    resourceCode: ResourceIdentifier,
    resourceUuid: ResourceUUID
): Promise<WrittenItemMap> {
    const written: WrittenItemMap = new Map();
    await writeCustomResourceItem(resourceCode, resourceUuid, written);
    rebuildAddress();
    try {
        rebuildSiteMap();
    } catch (error) { }
    return written;
}

/**
 * removes a single deleted item of a custom resource - or of a built-in resource held as a list, e.g. a member - from
 * the core cache, and writes the items of custom resources linking to it anew
 */
export async function removeCustomResourceItem(
    resourceCode: ResourceIdentifier,
    resourceUuid: ResourceUUID
): Promise<WrittenItemMap> {
    const resourcesInCache = get<ResourceBase>(resourceCode);
    if (resourcesInCache) {
        set(
            resourceCode,
            resourcesInCache.filter(function (item) {
                return item.uuid !== resourceUuid;
            })
        );
    }
    const written: WrittenItemMap = new Map();
    await refreshLinkingItems(resourceCode, resourceUuid, written);
    rebuildAddress();
    try {
        rebuildSiteMap();
    } catch (error) { }
    return written;
}

/**
 * rebuilds the items of a single custom resource in the core cache - instead of every item of every custom resource
 * the custom resources linking to it through a `select`/`multi_select` field hold copies of its items, so they are rebuilt as well
 */
export async function initializeCustomResource(
    resourceCode: ResourceIdentifier,
    visited: Set<ResourceIdentifier> = new Set()
): Promise<Record<string, any>[]> {
    const definition = getCustomResourceDefinition(resourceCode);
    if (!definition) {
        throw `custom resource ${resourceCode} not found in core cache`;
    }
    visited.add(resourceCode);
    const databaseModule = database as Record<string, any>;
    const resources: Record<string, any>[] | null = await databaseModule[
        definition.template
    ].all.get(resourceCode);
    for (const resourceItem of resources ?? []) {
        await extendCustomResourceItem(definition, resourceItem);
    }
    set(resourceCode, resources);
    const dependents = new Set<ResourceIdentifier>();
    for (const field of get<Field>("field") ?? []) {
        if (
            field.source_resource === resourceCode &&
            !visited.has(field.resource) &&
            getCustomResourceDefinition(field.resource)
        ) {
            dependents.add(field.resource);
        }
    }
    for (const dependent of dependents) {
        if (!visited.has(dependent)) {
            await initializeCustomResource(dependent, visited);
        }
    }
    rebuildAddress();
    try {
        rebuildSiteMap();
    } catch (error) { }
    return resources ?? [];
}

/**
 * rebuilds the custom resource definitions in the core cache, without rebuilding the items of the custom resources
 */
export async function initializeResourceDefinition(): Promise<void> {
    const resourceData = await database.resource.all.get();
    for (const item of resourceData ?? []) {
        database.resource.shared.extend(item);
    }
    cache.set("resource", resourceData);
    try {
        await cacheResourceLocale("resource");
    } catch (error) { }
}

/**
 * initializes all app listeners and writes them to the core cache
 */
async function initializeListener(): Promise<void> {
    const pathDirectory = path.join(
        config.app.root,
        `scripts/listener/index.js`
    );
    const listener = await import(pathDirectory);
    if (!listener.default) {
        throw "listener index.js is missing default export";
    }
    cache.delete("listener");
    cache.set("listener", listener.default);
}

type InitializeResourceOptions = {
    prefer_cache?: boolean;
};

/**
 * initializes a given resource to the core cache
 * if the settings are to be initialized, the settings object is returned, else an array of resource datasets
 */
export async function initializeResource<T>(
    resource: ResourceIdentifier,
    options?: InitializeResourceOptions
): Promise<T extends Setting ? Setting : (T | Record<string, any>)[]> {
    let resourceData = null;
    switch (resource) {
        case "ai_instance":
        case "article":
        case "api":
        case "backup":
        case "business":
        case "cart":
        case "collection":
        case "component":
        case "cookie":
        case "country":
        case "currency":
        case "extension":
        case "field":
        case "file":
        case "gender":
        case "global":
        case "guest":
        case "locale":
        case "mailbox":
        case "member":
        case "membership":
        case "navigation":
        case "order":
        case "page":
        case "payment":
        case "payment_method":
        case "policy":
        case "post":
        case "promotion":
        case "publication":
        case "role":
        case "script":
        case "share":
        case "tag":
        case "tax_rate":
        case "theme":
        case "template":
        case "token":
        case "unit":
        case "user":
        case "subscription":
        case "voucher":
        case "webhook": {
            resourceData = await database[resource as ResourceTable].all.get();
            if (
                resourceData &&
                "extend" in database[resource as ResourceTable].shared
            ) {
                const skipped = new Set<unknown>();
                for (const item of resourceData) {
                    try {
                        await database[resource as ResourceTable].shared.extend(
                            item as never,
                            options
                        );
                    } catch (error) {
                        // a cart may be left behind by an owner that no longer exists
                        if (resource !== "cart") {
                            throw error;
                        }
                        console.log(`[scripts/core/cache] skipped cart ${(item as { uuid?: string }).uuid}: ${error}`);
                        skipped.add(item);
                        continue;
                    }
                    cache.set(resource, skipped.size > 0
                        ? resourceData.filter(entry => !skipped.has(entry))
                        : resourceData);
                }
            }
            break;
        }
        case "resource": {
            resourceData = await database.resource.all.get();
            for (const item of resourceData ?? []) {
                database.resource.shared.extend(item);
            }
            // the items resolve linked custom resources by these definitions
            cache.set("resource", resourceData);
            if (resourceData) {
                for (const item of resourceData) {
                    cache.delete(item.code);
                    const definition = item as Resource;
                    const resources = await database[item.template].all.get(
                        item.code
                    );
                    if (resources) {
                        for (const resourceItem of resources) {
                            await extendCustomResourceItem(
                                definition,
                                resourceItem
                            );
                        }
                        cache.set(item.code, resources);
                    }
                }
            }
            break;
        }
        case "setting": {
            const settingCoreAccess = await database.setting.core.access.get();
            const settingCoreBrand = await database.setting.core.brand.get();
            if (settingCoreBrand.business.uuid) {
                const business = await database.business.data.get(
                    settingCoreBrand.business.uuid
                );
                if (!business) {
                    throw `can not find business with uuid ${settingCoreBrand.business.uuid}`;
                }
                const extended =
                    await database.business.shared.extend(business);
                settingCoreBrand.business = extended;
            }
            const settingCoreLink = await database.setting.core.link.get();
            const settingCoreArticle =
                await database.setting.core.article.get();
            const settingCoreImage = await database.setting.core.image.get();
            const settingCoreRouter = await database.setting.core.router.get();
            const settingCoreOrder = await database.setting.core.order.get();
            const settingCoreInvoice = await database.setting.core.invoice.get();
            const settingCoreBackup = await database.setting.core.backup.get();
            const settingCoreSecurity =
                await database.setting.core.security.get();
            const settingCoreSeo = await database.setting.core.seo.get();
            const settingCoreSocial = await database.setting.core.social.get();
            const settingCoreStatus = await database.setting.core.status.get();
            const settingThemeView = await database.setting.theme.view.get();
            const settingThemeEditor = await database.setting.theme.editor.get();
            const settingThemeConsent = await database.setting.theme.consent.get();
            const settingThemeConfig = await database.setting.theme.config.get();
            // the depth the editor checks what is written against and the prefix of the classes of the cards - it reads
            // no cache, see `editor-card`
            setEditorDepthMax(settingThemeEditor.max_depth);
            setEditorClassPrefix(settingThemeEditor.class_prefix);
            setEditorCardStyle({ setting: settingThemeEditor.default_styles });
            resourceData = {
                core: {
                    access: settingCoreAccess,
                    article: settingCoreArticle,
                    brand: settingCoreBrand,
                    image: settingCoreImage,
                    language: await (async () => {
                        const settingCoreLanguage =
                            await database.setting.core.language.get();
                        let available: Country[] | null = null;
                        if (settingCoreLanguage.available) {
                            available = [];
                            for (const uuid of settingCoreLanguage.available) {
                                const countryData =
                                    await database.country.data.get(uuid);
                                if (!countryData) {
                                    throw `can not find country with uuid ${uuid}`;
                                }
                                const extended =
                                    database.country.shared.extend(countryData);
                                available.push(extended);
                            }
                        }
                        return {
                            ...settingCoreLanguage,
                            available
                        };
                    })(),
                    link: settingCoreLink,
                    linkage: await (async (): Promise<SettingCoreLinkage> => {
                        const settingCoreLinkage =
                            await database.setting.core.linkage.get();
                        if (!settingCoreLinkage.client) {
                            return settingCoreLinkage as SettingCoreLinkage;
                        }
                        const client: SettingCoreLinkage["client"] = [];
                        for (const item of settingCoreLinkage.client) {
                            const api = await database.api.data.get(
                                item.api_uuid
                            );
                            if (!api) {
                                throw `api with uuid ${item.api_uuid} not found`;
                            }
                            const extended =
                                await database.api.shared.extend(api);
                            client.push({
                                ...item,
                                api: extended
                            });
                        }
                        return {
                            ...settingCoreLinkage,
                            client
                        };
                    })(),
                    router: settingCoreRouter,
                    order: settingCoreOrder,
                    invoice: settingCoreInvoice,
                    backup: settingCoreBackup,
                    security: settingCoreSecurity,
                    seo: settingCoreSeo,
                    social: settingCoreSocial,
                    status: settingCoreStatus
                },
                theme: {
                    view: settingThemeView,
                    editor: settingThemeEditor,
                    consent: settingThemeConsent,
                    config: settingThemeConfig
                }
            };
            break;
        }
        default: {
            // a custom resource is cached under its own code - only its items are rebuilt
            if (getCustomResourceDefinition(resource)) {
                return (await initializeCustomResource(resource)) as never;
            }
            break;
        }
    }
    // before what is made of it (the addresses, the localized copies) - a list without any item was not set above
    cache.delete(resource);
    cache.set(resource, resourceData);
    switch (resource) {
        case "file":
            initializeMediaCache();
            break;
    }
    rebuildAddress();
    try {
        rebuildSiteMap();
    } catch (error) { }
    try {
        await cacheResourceLocale(resource);
    } catch (error) { }
    return resourceData as T extends Setting
        ? Setting
        : (T | Record<string, any>)[];
}

/**
 * initializes the whole core cache
 */
export async function initialize(): Promise<void> {
    await initializeListener();

    for (const resource of [
        "setting",
        "field",
        "article",
        "api",
        "backup",
        "business",
        "cart",
        "collection",
        "component",
        "cookie",
        "country",
        "currency",
        "extension",
        "file",
        "gender",
        "guest",
        "global",
        "locale",
        "mailbox",
        "ai_instance",
        "member",
        "membership",
        "navigation",
        "order",
        "page",
        "payment",
        "payment_method",
        "policy",
        "post",
        "promotion",
        "publication",
        "subscription",
        "voucher",
        "role",
        "script",
        "share",
        "tag",
        "tax_rate",
        "theme",
        "template",
        "token",
        "unit",
        "user",
        "webhook",
        "resource"
    ]) {
        await initializeResource(resource, {
            prefer_cache: true
        });
    }

    await buildLocaleCache();

    rebuildAliasMap();
    rebuildSiteMap();

    await initializeState.load();
}
