/**
 * fills the caches of hubsome for unit tests that need no database: the core cache (settings, the items of a
 * resource) and the cache of the media. `npm test` runs only app/dist/tests/*.test.js, so this file is no test itself.
 *
 *     import { resetCache, seedCache, setting } from "./support/cache.js";
 *
 *     beforeEach(() => resetCache());
 *     seedCache({ setting: setting({ core: { link: { root: { url: "https://example.com" } } } }), file: [...] });
 */
import type { Field, File, Resource } from "@src/types/index.js";

import { cache } from "../../scripts/core/cache/core.js";
import { cacheMedia } from "../../scripts/core/cache/media.js";

type DeepPartial<T> = { [K in keyof T]?: T[K] extends object ? DeepPartial<T[K]> : T[K] };

/** the settings of a fresh instance, as far as the code under test reads them - merged with `override` */
export function setting(override: DeepPartial<Record<string, any>> = {}): Record<string, any> {
    return merge(
        {
            core: {
                link: { root: { url: "" } },
                image: {
                    size: [
                        { name: "s", width: 200, height: null },
                        { name: "m", width: 800, height: null },
                        { name: "l", width: 2000, height: null }
                    ]
                },
                security: {
                    session: {
                        signin: { token: { window: 7200000, window_offset: 20000 } }
                    }
                }
            }
        },
        override
    );
}

/**
 * writes resources into the core cache - `setting` as the object it is, every other key as the list of its items.
 * the media files among `file` (kind `media`) also go into the cache of the media, as hubsome does on boot
 */
export function seedCache(data: { setting?: Record<string, any> } & Record<string, unknown>): void {
    for (const [key, value] of Object.entries(data)) {
        cache.set(key, value);
    }
    if (Array.isArray(data.file)) {
        for (const item of data.file as File[]) {
            if (item.kind === "media") {
                cacheMedia.set(`/media${item.path}/${item.name}.${item.extension}`, item);
            }
        }
    }
}

/** empties the core cache and the cache of the media */
export function resetCache(): void {
    cache.clear();
    cacheMedia.clear();
}

/** a media file as hubsome keeps it in the cache - `path` is the folder, e.g. `/page/<uuid>/custom` */
export function mediaFile(data: Partial<File> & Pick<File, "name" | "extension" | "path">): File {
    return {
        uuid: `${data.path}/${data.name}.${data.extension}`,
        kind: "media",
        type: "file",
        size: 1,
        config: null,
        created_at: new Date(0),
        created_by: "test",
        ...data
    } as File;
}

/** a custom resource as the cache `resource` holds it - built on `template` (`shared` by default, `member` for accounts) */
export function customResource(code: string, template: Resource["template"] = "shared"): Resource {
    return {
        uuid: `resource-${code}`,
        code,
        name: code,
        description: null,
        template,
        identifier: null,
        field: null,
        _resource: "resource"
    } as unknown as Resource;
}

/** a field of a resource as the cache `field` holds it - a relation (`select`, `multi_select`) points at `source` */
export function field(resource: string, code: string, type: Field["type"] = "text", source: string | null = null): Field {
    return {
        uuid: `field-${resource}-${code}`,
        resource,
        code,
        type,
        source_resource: source
    } as unknown as Field;
}

function merge(target: Record<string, any>, source: Record<string, any>): Record<string, any> {
    for (const [key, value] of Object.entries(source)) {
        if (value && typeof value === "object" && !Array.isArray(value) && !(value instanceof Date)) {
            target[key] = merge(target[key] && typeof target[key] === "object" ? target[key] : {}, value);
        } else {
            target[key] = value;
        }
    }
    return target;
}
