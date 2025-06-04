import {
    update,
    get,
    Init
} from "../../../database/setting/core/link.js";
const database = {
    setting: {
        core: {
            link: {
                get,
                update
            }
        }
    }
};

import { initializeResource } from "../../../core/cache/core.js";
import { rebuild } from "../../../core/cache/session.js";
import { engine } from "../../../core/index.js";
import { validate } from "../../../shared/slug.js";
const core = {
    cache: {
        session: {
            rebuild
        }
    },
    engine
};

/**
 * 
 * @param {import("@hubsome/types").SettingCoreLink} linkData 
 * @returns 
 */
export default async function (linkData) {
    try {
        const settingOld = await database.setting.core.link.get();
        validate(linkData.backend.namespace, [(new Init()).backend.namespace]);

        await database.setting.core.link.update(linkData);
        for (const resource of ["page", "post", "setting"]) {
            await initializeResource(resource);
        }
        const settingUpdated = await database.setting.core.link.get();
        await core.cache.session.rebuild();

        if (settingOld.backend.namespace !== settingUpdated.backend.namespace) {
            const { app } = await import("../../../../index.js");
            const { initializeBackendEngine } = await import("../../../../routes/index.js");
            initializeBackendEngine(app);

            /**
             * 
             * @param {string} routeBase 
             * @param {number} [indexOffset] 
             * @returns 
             */
            function findStackIndex(routeBase, indexOffset) {
                const index = app._router.stack.slice(indexOffset ?? 0).findIndex(function (item) {
                    return item.regexp.toString().includes(("/^\\/" + routeBase))
                }, indexOffset)
                return indexOffset ? index + indexOffset + 1 : index
            }

            // move the new backend routes to the position of the old ones in the express stack so they get effective before the frontend routes catching all remaining requests
            const addedStackItems = app._router.stack.splice(-2);
            app._router.stack.splice(findStackIndex(settingOld.backend.namespace), 0, ...addedStackItems);

            // remove the old backend route handles from the express stack
            app._router.stack = app._router.stack.filter(function (item) {
                return !item.regexp.toString().includes(("/^\\/" + settingOld.backend.namespace))
            });

            console.log(app._router.stack)
        }

        return settingUpdated;
    } catch (error) {
        console.log(error)
        throw error;
    }
}
