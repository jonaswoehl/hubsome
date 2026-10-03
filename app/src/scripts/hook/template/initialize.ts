import type { ResourceBase, Template, TemplateInsert } from "@types";

import fs from "fs/promises";

import database from "@src/scripts/database/index.js";
import core from "@src/scripts/core/index.js";
import locale from "@src/scripts/locale/index.js";
import shared from "@src/scripts/shared/index.js";

type TemplateInitializeOptions = {
    file?: {
        /** file path to the html content, utf-8 encoded */
        html?: string | undefined;
        /** file path to the css content, utf-8 encoded */
        css?: string | undefined;
        /** file path to the js content, utf-8 encoded */
        js?: string | undefined;
        /** if true, changes to the file are automatically synced to the database */
        watch?: boolean | undefined;
    };
};

type TemplateInitializeData = TemplateInsert & {
    parent?: Template["uuid"][] | null;
    updated_by?: Template["updated_by"];
};

/**
 * compares the provided template data with the current database version and overwrites it, if changes are detected
 */
export default async function (
    templateData: TemplateInitializeData,
    options?: TemplateInitializeOptions
): Promise<Template | void> {
    if (options?.file?.watch) {
        const ac = new AbortController();
        const { signal } = ac;
        for (const property of ["html", "css", "js"] as const) {
            if (!options.file[property]) {
                continue;
            }
            const watcher = fs.watch(options.file[property], { signal });
            (async function () {
                for await (const event of watcher) {
                    switch (event.eventType) {
                        case "change":
                            await processInitialize(templateData, options);
                            break;
                    }
                }
            })();
        }
    }
    return await processInitialize(templateData, options);

    async function processInitialize(
        templateData: TemplateInitializeData,
        options?: TemplateInitializeOptions
    ): Promise<Template | void> {
        const { uuid, code } = templateData;
        if (!code && !uuid) {
            throw "template is missing uuid or code as identifier";
        }
        const templateCurrent = uuid
            ? await database.template.data.get(uuid)
            : await database.template.data.getByCode(code);
        if (templateCurrent) {
            await database.template.shared.extend(templateCurrent);
        }
        const templateUpdated = {
            ...(templateCurrent ?? {}),
            ...templateData
        } as Template & TemplateInitializeData;
        if (!templateUpdated.uuid) {
            templateUpdated.uuid = shared.uuid.create();
        }
        if (!templateUpdated.code) {
            throw "template is missing code";
        }
        shared.identifier.validate(templateUpdated.code);
        if (!database.template.shared.typeValid.includes(templateUpdated.type)) {
            throw `invalid template type ${templateUpdated.type}`;
        }
        if (!database.template.shared.kindValid.includes(templateUpdated.kind)) {
            throw `invalid template kind ${templateUpdated.kind}`;
        }
        if (!templateCurrent && !templateUpdated.name) {
            // name is required in the database, so fall back to the shipped
            // default - this way re-creating a removed default template does
            // not require repeating its name
            const templateDefault = await (async function () {
                try {
                    return await database.template.shared.getDefault(
                        templateUpdated.type,
                        templateUpdated.kind,
                        templateUpdated.code
                    );
                } catch (error) {
                    return null;
                }
            })();
            if (!templateDefault) {
                throw `template ${templateUpdated.code} is missing name`;
            }
            templateUpdated.name = templateDefault.name;
            templateUpdated.default =
                templateUpdated.default ?? templateDefault.default;
        }
        if (options?.file) {
            templateUpdated.content = [];
            for (const property of ["html", "css", "js"] as const) {
                if (!options.file[property]) {
                    continue;
                }
                templateUpdated.content.push({
                    type: property,
                    data:
                        (await fs.readFile(options.file[property], {
                            encoding: "utf-8"
                        })) ?? null
                });
            }
        }
        // reverse extended resources so they only contain a uuid array,
        // preferring the value newly provided in templateData over the
        // (already-extended) current value of templateCurrent
        for (const item of database.template.shared.extendableResources) {
            const providedValue = (templateData as Record<string, any>)[
                item.code
            ];
            if (providedValue !== undefined) {
                (templateUpdated as Record<string, any>)[item.code] =
                    providedValue;
                continue;
            }
            (templateUpdated as Record<string, any>)[item.code] =
                (templateCurrent as Record<string, any>)?.[item.code]?.map(
                    function (item: ResourceBase) {
                        return item.uuid;
                    }
                ) ?? null;
        }
        if (templateCurrent) {
            const updated = (
                [
                    "type",
                    "kind",
                    "code",
                    "name",
                    "content",
                    "inline_css",
                    "default",
                    ...database.template.shared.extendableResources.map(
                        function (item) {
                            return item.code;
                        }
                    )
                ] as const
            ).some(function (property) {
                const current = (templateCurrent as Record<string, any>)[
                    property
                ];
                return (
                    JSON.stringify(
                        (templateUpdated as Record<string, any>)[property] ??
                            null
                    ) !==
                    JSON.stringify(
                        Array.isArray(current) &&
                            current.every(function (item) {
                                return item?._resource;
                            })
                            ? current.map(function (item: ResourceBase) {
                                  return item.uuid;
                              })
                            : (current ?? null)
                    )
                );
            });
            if (!updated) {
                console.log(`no update for ${templateUpdated.code}`);
                return;
            }
            await database.template.data.update({
                ...templateUpdated,
                updated_by: templateData.updated_by ?? templateData.created_by
            });
            await database.resource_has_resource.all.updateExtendableResources(
                "template",
                templateUpdated,
                database.template.shared.extendableResources
            );
            await core.cache.core.updateResource(
                "template",
                templateUpdated.uuid
            );
        } else {
            await database.template.data.create(templateUpdated);
            await database.resource_has_resource.all.updateExtendableResources(
                "template",
                templateUpdated,
                database.template.shared.extendableResources
            );
            await core.cache.core.addResource("template", templateUpdated.uuid);
        }
        await locale.dictionary.indexSite(
            "template",
            core.cache.core.getResourceByKey<Template>(
                "template",
                "uuid",
                templateUpdated.uuid
            )
        );
        await core.cache.core.initializeResource("locale");
        await core.cache.session.rebuild();
        if (templateUpdated.type === "partial") {
            core.engine.initializeFrontend();
        }
        return core.cache.core.getResourceByKey<Template>(
            "template",
            "uuid",
            templateUpdated.uuid
        );
    }
}
