import type {
    InitializeAdapter,
    Navigation,
    NavigationInitialize,
    NavigationRaw,
    ResourceUUID,
    SectionDelivered,
    SectionItem,
    SectionNavigationUpdate,
    SectionRaw
} from "@src/types/index.js";

import database from "@src/scripts/database/index.js";
import core from "@src/scripts/core/index.js";
import hook from "@src/scripts/hook/index.js";

type StoredSection = SectionRaw & { item: SectionItem[] | null };

/** 
 * the sections of an extension in the form they are compared in 
 */
export function toSectionDelivered(section: NavigationInitialize["section"]): SectionDelivered[] {
    return section.map(function (item) {
        return {
            title: item.title ?? null,
            subdivided: item.subdivided ?? false,
            item: item.item?.length ? item.item.map(({ uuid, resource }) => ({ uuid, resource })) : null
        };
    });
}

/** 
 * the sections to write - an existing section is kept by its position (its uuid stays), surplus ones are deleted 
 */
export function toSectionUpdate(section: SectionDelivered[], current: StoredSection[]): SectionNavigationUpdate[] {
    return section.map(function (item, index) {
        const uuid = current[index]?.uuid;
        const update = { ...item, position: index + 1 };
        return uuid ? { uuid, ...update } : update;
    });
}

/** 
 * the stored sections of a navigation in their order, each with its stored items - missing pages included 
 */
export async function getSections(navigation: NavigationRaw): Promise<StoredSection[]> {
    const sectionUuid =
        (await database.resource_has_resource.all.getBySourceResourceAndCode("navigation", navigation.uuid, "section")) ??
        [];
    const sections: StoredSection[] = [];
    for (const uuid of sectionUuid) {
        const section = await database.section.data.get(uuid);
        if (!section) {
            continue;
        }
        const links =
            (await database.resource_has_resource.all.getBySourceResourceAndCode("section", uuid, "item", true)) ?? [];
        sections.push({
            ...section,
            item: links.length > 0
                ? links.map(({ target_resource_uuid, target_resource }) => ({
                    uuid: target_resource_uuid,
                    resource: target_resource as SectionItem["resource"]
                }))
                : null
        });
    }
    return sections.sort((a, b) => (a.position ?? 0) - (b.position ?? 0));
}

/** 
 * an item of a section is shown only while its page or post exists - the cache holds the ones that do 
 */
function exists({ uuid, resource }: SectionItem): boolean {
    return core.cache.core.findResourceByKey(resource, "uuid", uuid) !== null;
}

/** 
 * the sections as lines: the title of a section, below it its pages and posts by their titles 
 */
function sectionText(value: unknown): string[] {
    const line: string[] = [];
    for (const section of (value as SectionDelivered[] | null) ?? []) {
        line.push(`${section.title ?? "—"}${section.subdivided ? " (subdivided)" : ""}`);
        for (const item of section.item ?? []) {
            const site = core.cache.core.findResourceByKey<{ title?: string; slug?: string }>(item.resource, "uuid", item.uuid);
            line.push(`  · ${site?.title ?? site?.slug ?? `${item.resource} ${item.uuid}`}`);
        }
    }
    return line;
}

function getCached(uuid: ResourceUUID): Navigation | null {
    return core.cache.core.findResourceByKey<Navigation>("navigation", "uuid", uuid);
}

const adapter: InitializeAdapter = {
    resource: "navigation",
    property: {
        code: "ID",
        type: "Type",
        name: "Name",
        title: "Title",
        section: "Sections"
    },
    snapshot(uuid) {
        const navigation = getCached(uuid);
        if (!navigation) {
            return null;
        }
        const section: SectionDelivered[] = (navigation.section ?? []).map(function (item) {
            return {
                title: item.title ?? null,
                subdivided: item.subdivided ?? false,
                item: item.item?.length
                    ? item.item.map((site) => ({ uuid: site.uuid, resource: site._resource as SectionItem["resource"] }))
                    : null
            };
        });
        return {
            code: navigation.code,
            type: navigation.type,
            name: navigation.name,
            title: navigation.title ?? null,
            section
        };
    },
    normalize(property, value) {
        if (property !== "section") {
            return value ?? null;
        }
        // the cache leaves out the items whose page or post does not exist (yet)
        return (value as SectionDelivered[]).map(function (section) {
            const item = section.item?.filter(exists) ?? [];
            return { ...section, item: item.length > 0 ? item : null };
        });
    },
    async write(uuid, data, updatedBy) {
        const navigation = await database.navigation.data.get(uuid);
        if (!navigation) {
            throw `navigation ${uuid} not found`;
        }
        const current = await getSections(navigation);
        const section = data.section !== undefined
            ? toSectionUpdate(data.section as SectionDelivered[], current)
            : current.map(({ uuid, title, subdivided, position, item }) => ({ uuid, title, subdivided, position, item }));
        await hook["navigation/update"]({
            uuid,
            type: (data.type ?? navigation.type) as Navigation["type"],
            code: (data.code ?? navigation.code) as Navigation["code"],
            name: (data.name ?? navigation.name) as Navigation["name"],
            title: (data.title !== undefined ? data.title : navigation.title) as Navigation["title"],
            updated_by: updatedBy,
            section
        });
    },
    updatedBy(uuid) {
        return getCached(uuid)?.updated_by ?? null;
    },
    present(property, value) {
        return property === "section" ? { type: "lines", line: sectionText(value) } : undefined;
    }
};

export default adapter;
