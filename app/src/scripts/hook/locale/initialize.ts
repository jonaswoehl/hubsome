import type { LocaleInitializeData, LocaleRaw, ResourceIdentifier } from "@src/types/index.js";

import database from "@src/scripts/database/index.js";
import core from "@src/scripts/core/index.js";
import locale from "@src/scripts/locale/index.js";

import { initialize } from "../../helper/localize.js";
const helper = {
    localize: {
        initialize
    }
};

/**
 * sets the translations of terms
 * meant for data an extension ships, rather than having them typed into the backend by hand
 */
export default async function (localeData: LocaleInitializeData | LocaleInitializeData[]): Promise<void> {
    const entries = Array.isArray(localeData) ? localeData : [localeData];
    if (entries.length === 0) {
        return;
    }
    // a locale enabled in the settings needs its column before anything can be written into it
    await database.locale.data.updateLanguageAvailable();
    const localeDefault = locale.shared.getDefault();
    const localeSupported = locale.request.getSupported();
    const resourceChanged = new Set<ResourceIdentifier>();
    let changed = false;
    for (const entry of entries) {
        if (!entry.term) {
            continue;
        }
        // a term of the user interface is bound to no record
        const isRecordTerm = Boolean(entry.resource && entry.resource_uuid);
        const existing = isRecordTerm
            ? await database.locale.data.getByResourceAndLocale(
                entry.resource!,
                entry.resource_uuid!,
                entry.resource_property ?? "",
                localeDefault,
                entry.term
            )
            : await database.locale.data.getTerm(localeDefault, entry.term);
        const uuid = existing?.uuid ?? await database.locale.data.create({
            ...(isRecordTerm ? {
                resource: entry.resource!,
                resource_uuid: entry.resource_uuid!,
                resource_property: entry.resource_property ?? ""
            } : {}),
            locale: localeDefault,
            term: entry.term
        });
        if (!existing) {
            changed = true;
            if (isRecordTerm) {
                resourceChanged.add(entry.resource!);
            }
        }
        for (const [localeTarget, value] of Object.entries(entry.translation)) {
            if (localeTarget === localeDefault || !localeSupported.includes(localeTarget)) {
                continue;
            }
            const valueStored = existing
                ? (existing as LocaleRaw & Record<string, unknown>)[localeTarget] ?? null
                : null;
            if (valueStored === (value ?? null)) {
                continue;
            }
            await database.locale.data.update({
                uuid,
                locale: localeTarget,
                value: value as string
            });
            changed = true;
            if (isRecordTerm) {
                resourceChanged.add(entry.resource!);
            }
        }
    }
    if (!changed) {
        return;
    }
    await core.cache.core.initializeResource("locale");
    if (resourceChanged.size > 0) {
        await core.cache.core.buildLocaleCache();
    }
    await core.cache.session.rebuild();
    await helper.localize.initialize();
}
