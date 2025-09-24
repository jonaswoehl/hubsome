import type { Setting, SettingCoreLink } from "@src/types/index.js";

import type { Router } from "express";

import database from "@src/scripts/database/index.js";
import core from "@src/scripts/core/index.js";
import shared from "@src/scripts/shared/index.js";
import { Init } from "@src/scripts/database/setting/core/link.js";

export default async function (
    linkData: SettingCoreLink
): Promise<SettingCoreLink> {
    const settingOld = await database.setting.core.link.get();
    shared.slug.validate(linkData.backend.namespace, [
        new Init().backend.namespace
    ]);

    await database.setting.core.link.update(linkData);
    for (const resource of ["page", "post", "setting"]) {
        await core.cache.core.initializeResource(resource);
    }
    await core.cache.session.rebuild();

    const settingUpdated = core.cache.core.get<Setting>("setting");

    if (
        settingOld.backend.namespace !==
        settingUpdated.core.link.backend.namespace
    ) {
        const { app } = await import("../../../../index.js");
        const { initializeBackendEngine } = await import(
            "../../../../routes/index.js"
        );
        initializeBackendEngine(app);

        function findStackIndex(routeBase: string, indexOffset?: number) {
            const index = app._router.stack
                .slice(indexOffset ?? 0)
                .findIndex(function (item: Router["stack"][0]) {
                    return item.regexp.toString().includes("/^\\/" + routeBase);
                }, indexOffset);
            return indexOffset ? index + indexOffset + 1 : index;
        }

        // move the new backend routes to the position of the old ones in the express stack so they get effective before the frontend routes catching all remaining requests
        const addedStackItems = app._router.stack.splice(-2);
        app._router.stack.splice(
            findStackIndex(settingOld.backend.namespace),
            0,
            ...addedStackItems
        );

        // remove the old backend route handles from the express stack
        app._router.stack = app._router.stack.filter(function (
            item: Router["stack"][0]
        ) {
            return !item.regexp
                .toString()
                .includes("/^\\/" + settingOld.backend.namespace);
        });

        console.log(app._router.stack);
    }

    return settingUpdated.core.link;
}
