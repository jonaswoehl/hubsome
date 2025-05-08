import * as database from "../database/index.js";
import * as config from "../../config.js";
import * as core from "../core/index.js";
import { promises as fs } from "fs";
import path from "path";
import listenerDefault from "./listener/index.js";
import * as helperDefault from "./helper/index.js";

/**
 * gets the theme data set and extends it with file information
 * @returns {Promise<import("@hubsome/types").Theme & {file:{path_absolute:string}}>} the theme data extended with the absolute file path
 */
async function get() {
    try {
        let themeActive = await database.theme.data.getActive();
        if (!themeActive) {
            // get the default theme
            const themeDefault = await database.theme.data.getDefault();
            if (!themeDefault) {
                const themeAll = await database.theme.all.get();
                if (!themeAll) {
                    throw "no themes found";
                }
                // set the first theme available as active
                await database.theme.data.setActive(themeAll[0].uuid);
                themeActive = themeAll[0];
            }
            await database.theme.data.setActive(themeDefault.uuid);
            themeActive = themeDefault;
        }
        await database.theme.shared.extend(themeActive);
        if (themeActive.file) {
            themeActive.file.path_absolute = await getDirectory(themeActive);
        }
        return themeActive;
    } catch (error) {
        throw error;
    }
}

/**
 * gets the absolute file path of the theme directory
 * @param {import("@hubsome/types").Theme} [themeData]
 * @returns {Promise<string>} the file path
 */
async function getDirectory(themeData) {
    try {
        if (!themeData) {
            themeData = await get();
        }
        const themeDirectory = path.join(
            config.app.root,
            config.app.theme.path,
            config.app.theme.directory,
            themeData.file.name
        );
        try {
            await fs.access(themeDirectory);
        } catch (error) {
            throw `can not access path ${themeDirectory}`;
        }
        return themeDirectory;
    } catch (error) {
        throw error;
    }
}

/**
 * gets a list of views for the active theme
 * @param {import("@hubsome/types").Theme} [themeData]
 * @returns {Promise<string[]>} an array of views in the theme
 */
async function getView(themeData) {
    try {
        if (!themeData) {
            themeData = await get();
        }
        const themeDirectory = await getDirectory(themeData);
        const themeViewDirectory = path.join(themeDirectory, "views");
        try {
            await fs.access(themeViewDirectory);
        } catch (error) {
            throw `can not access path ${themeViewDirectory}`;
        }
        const themeDirectoryContent = await fs.readdir(themeViewDirectory);
        const view = [];
        const regex = /\.hbs$/gm;
        for (const fileItem of themeDirectoryContent) {
            if (regex.test(fileItem)) {
                view.push(fileItem.replace(regex, ""));
            }
        }
        return view;
    } catch (error) {
        throw error;
    }
}

/**
 * gets the matching status view name for rendering a status site
 * @param {number} statusCode
 * @returns {string} the view name
 */
function getStatusRenderingView(statusCode) {
    const themeView = core.cache.theme.get("view");
    if (statusCode && themeView.includes(`status_${statusCode}`)) {
        return `status_${statusCode}`;
    }
    if (themeView.includes("status")) {
        return "status";
    }
    return "default";
}

/**
 * gets the matching view name for rendering a requested site
 * @param {import("@hubsome/types").Site} siteData
 * @returns {string} the view name
 */
function getRenderingSiteView(siteData) {
    const themeView = core.cache.theme.get("view");
    const coreSetting = core.cache.core.get("setting");
    if (themeView.includes(siteData.slug)) {
        return siteData.slug;
    }
    if (coreSetting.theme.view.mapping && siteData.tag) {
        for (const mapping of coreSetting.theme.view.mapping) {
            if (mapping.type !== "view") {
                continue;
            }
            if (
                siteData.tag?.some(function (item) {
                    return item.uuid === mapping.tag_uuid;
                })
            ) {
                return mapping.view;
            }
        }
    }
    const { _resource: type } = siteData;
    if (type && themeView.includes(type)) {
        return type;
    }
    return "default";
}

/**
 * gets the matching layout name for rendering a requested site
 * @param {import("@hubsome/types").Site} siteData
 * @returns {string} the layout name
 */
function getRenderingSiteLayout(siteData) {
    const coreSetting = core.cache.core.get("setting");
    if (coreSetting.theme.view.mapping) {
        for (const mapping of coreSetting.theme.view.mapping) {
            if (mapping.type !== "layout") {
                continue;
            }
            if (
                siteData?.tag?.some(function (item) {
                    return item.uuid === mapping.tag_uuid;
                })
            ) {
                return mapping.view;
            }
        }
    }
    return "default";
}

/**
 * gets a list of all available layout names
 * @param {import("@hubsome/types").Theme} [themeData]
 * @returns {Promise<string[]>}
 */
async function getLayout(themeData) {
    try {
        const themeDirectory = await getDirectory(themeData);
        const themeLayoutDirectory = path.join(themeDirectory, "views/layouts");
        try {
            await fs.access(themeLayoutDirectory);
        } catch (error) {
            throw `can not access path ${themeLayoutDirectory}`;
        }
        const themeDirectoryContent = await fs.readdir(themeLayoutDirectory);
        const layout = [];
        const regex = /\.hbs$/gm;
        for (const fileItem of themeDirectoryContent) {
            if (regex.test(fileItem)) {
                layout.push(fileItem.replace(regex, ""));
            }
        }
        return layout;
    } catch (error) {
        throw error;
    }
}

/**
 *
 * @param {import("@hubsome/types").Theme} [themeData]
 * @returns {Promise<Object.<string,function>>}
 */
async function getHelper(themeData) {
    try {
        const themeActive = themeData ?? (await get());
        const pathDirectory = path.join(
            config.app.root,
            `content/themes/${themeActive.file.name}/helpers/index.js`
        );
        const helper = {
            ...helperDefault,
            ...(await import(pathDirectory))
        };
        return helper;
    } catch (error) {
        throw error;
    }
}

/**
 *
 * @param {import("@hubsome/types").Theme} [themeData]
 * @returns {Promise<Object.<string,import("@hubsome/types").ExtensionArguments>>}
 */
async function getExtension(themeData) {
    try {
        const themeActive = themeData ?? (await get());
        const pathDirectory = path.join(
            config.app.root,
            `content/themes/${themeActive.file.name}/extensions/index.js`
        );
        const extension = await import(pathDirectory);
        return extension;
    } catch (error) {
        throw error;
    }
}

/**
 *
 * @param {import("@hubsome/types").Theme} [themeData]
 * @returns {Promise<Object.<string,import("@hubsome/types").ListenerFrontend>>}
 */
async function getListener(themeData) {
    try {
        const themeActive = themeData ?? (await get());
        const pathDirectory = path.join(
            config.app.root,
            `content/themes/${themeActive.file.name}/listeners/index.js`
        );
        const listener = await import(pathDirectory);
        if (!listener.default) {
            throw "listener index.js is missing default export";
        }
        const listenerDefaultPrefixed = {};
        for (const [key, value] of Object.entries(listenerDefault)) {
            listenerDefaultPrefixed[`@hubsome/${key}`] = value;
        }
        const listenerObject = {
            ...listener.default,
            ...listenerDefaultPrefixed
        };
        const extension = await getExtension(themeActive);
        if (extension) {
            for (const extensionName in extension) {
                if (!extension[extensionName].listeners) {
                    continue;
                }
                for (const key in extension[extensionName].listeners) {
                    listenerObject[key] =
                        extension[extensionName].listeners[key];
                }
            }
        }
        return listenerObject;
    } catch (error) {
        throw error;
    }
}

/**
 *
 * @param {import("@hubsome/types").Theme} [themeData]
 * @returns {Promise<void>}
 */
async function initializeConfig(themeData) {
    try {
        const themeActive = themeData ?? (await get());
        const themePathRoot = path.join(
            config.app.root,
            `content/themes/${themeActive.file.name}`
        );
        const pathConfig = path.join(themePathRoot, "config.json");
        try {
            await fs.access(pathConfig);
        } catch (error) {
            throw `missing config.json in theme`;
        }
        const configUpdated = JSON.parse(
            await fs.readFile(pathConfig, {
                encoding: "utf8"
            })
        );
        if (configUpdated === themeActive.config) {
            return;
        }
        await database.theme.data.updateConfig(
            themeActive.uuid,
            configUpdated,
            "setup"
        );
    } catch (error) {
        throw error;
    }
}

/**
 * @param {import("@hubsome/types").Theme} [themeData]
 * @returns {Promise<void>}
 */
async function initializeExtensionConfig(themeData) {
    const themeActive = themeData ?? (await get());
    const themePathRoot = path.join(
        config.app.root,
        `content/themes/${themeActive.file.name}`
    );
    const pathDirectory = path.join(themePathRoot, "extensions");
    // get the extensions in the directory
    const extensionDirectory = await fs.readdir(pathDirectory);
    for (const extensionItem of extensionDirectory) {
        try {
            const stat = await fs.lstat(
                path.join(pathDirectory, extensionItem)
            );
            if (stat.isDirectory() === false) {
                continue;
            }
            const indexContent = await fs.readFile(
                path.join(pathDirectory, "index.js"),
                {
                    encoding: "utf8"
                }
            );
            const regexImportName = new RegExp(`^.*${extensionItem}.*`, "gm");
            const extensionId = indexContent
                .match(regexImportName)?.[0]
                .match(/(?<=as\s).*?(?=\sfrom)/g)?.[0];
            const extensionExisting =
                await database.extension.data.getByCode(extensionId);
            if (!extensionExisting) {
                return;
            }
            database.extension.shared.extend(extensionExisting);
            const configPath = path.join(
                pathDirectory,
                extensionItem,
                "config.json"
            );
            await fs.access(configPath);
            const configContent = await fs.readFile(configPath, {
                encoding: "utf-8"
            });
            if (configContent === JSON.stringify(extensionExisting.config)) {
                continue;
            }
            await database.extension.data.updateConfig(
                extensionExisting.uuid,
                JSON.parse(configContent)
            );
        } catch (error) {}
    }
    return;
}

/**
 *
 * @param {import("@hubsome/types").Theme} [themeData]
 * @returns {Promise<void>}
 */
async function initializeExtensionToDatabase(themeData) {
    try {
        const themeActive = themeData ?? (await get());
        const themePathRoot = path.join(
            config.app.root,
            `content/themes/${themeActive.file.name}`
        );
        const pathDirectory = path.join(themePathRoot, "extensions");
        // get the extensions in the directory
        const extensionDirectory = await fs.readdir(pathDirectory);
        // iterate over the extensions
        for (const extensionItem of extensionDirectory) {
            try {
                const stat = await fs.lstat(
                    path.join(pathDirectory, extensionItem)
                );
                if (stat.isDirectory() === false) {
                    continue;
                }
                const indexContent = await fs.readFile(
                    path.join(pathDirectory, "index.js"),
                    {
                        encoding: "utf8"
                    }
                );
                const regexImportName = new RegExp(
                    `^.*${extensionItem}.*`,
                    "gm"
                );
                const extensionId = indexContent
                    .match(regexImportName)?.[0]
                    .match(/(?<=as\s).*?(?=\sfrom)/g)?.[0];
                const extensionExisting =
                    await database.extension.data.getByCode(extensionId);
                // if extension already exists in the database, continue with the next one
                if (extensionExisting) {
                    continue;
                }
                database.extension.shared.extend(extensionExisting);
                // construct the path of the expected config.json
                const configPath = path.join(
                    pathDirectory,
                    extensionItem,
                    "config.json"
                );
                // check if the file exists
                await fs.access(configPath);
                const configContent = await fs.readFile(configPath, {
                    encoding: "utf-8"
                });
                const config = JSON.parse(configContent);
                // try to insert the extension to the database
                // if it already exists, an error is thrown
                await database.extension.data.create(
                    extensionId,
                    config.information.name,
                    config.information.version,
                    config,
                    null,
                    true
                );
            } catch (error) {}
        }
    } catch (error) {
        throw error;
    }
}

/**
 * @typedef {object} ApiCustomEndpointDefinition
 * @property {import("@hubsome/types").HTTPMethod} method
 * @property {string} endpoint
 * @property {string} action
 * @property {string} route
 * @property {string} url
 * @property {string} callback
 * @property {boolean} internal
 * @property {boolean} restricted
 * @property {boolean} async
 * @property {import("@hubsome/types").ResourceUUID} extension_uuid
 */

/**
 * gets a list of all custom defined API endpoints by extensions
 * @returns {Object.<string, ApiCustomEndpointDefinition[]> | null}
 */
function getApiCustomEndpoint() {
    /** @type {import("@hubsome/types").Setting} */
    const setting = core.cache.core.get("setting");
    /** @type {import("@hubsome/types").Extension[]} */
    const extension = core.cache.core.get("extension");
    if (!extension) {
        return null
    }
    /** @type {Object.<string, ApiCustomEndpointDefinition[]>} */
    const endpoint = {};
    for (const item of extension) {
        if (!item.config.setting?.core?.api?.register) {
            continue;
        }
        for (const key in item.config.setting.core.api.register) {
            if (!item.config.setting.core.api.register[key]) {
                continue;
            }
            endpoint[key] = [];
            for (const endpointAction in item.config.setting.core.api.register[
                key
            ]) {
                endpoint[key].push({
                    endpoint: key,
                    action: endpointAction,
                    route: `${key}/${endpointAction}`,
                    url: `${setting.core.link.root.url}/api/${key}/${endpointAction}`,
                    method: item.config.setting.core.api.register[key][
                        endpointAction
                    ].method,
                    callback:
                        item.config.setting.core.api.register[key][
                            endpointAction
                        ].callback,
                    async:
                        item.config.setting.core.api.register[key][
                            endpointAction
                        ].async ?? false,
                    internal:
                        item.config.setting.core.api.register[key][
                            endpointAction
                        ].internal ?? false,
                    restricted:
                        item.config.setting.core.api.register[key][
                            endpointAction
                        ].authorization ?? true,
                    extension_uuid: item.uuid
                });
            }
        }
    }
    return Object.keys(endpoint).length > 0 ? endpoint : null;
}

export {
    get,
    getView,
    getLayout,
    getHelper,
    getExtension,
    getListener,
    initializeConfig,
    initializeExtensionConfig,
    initializeExtensionToDatabase,
    getRenderingSiteView,
    getRenderingSiteLayout,
    getStatusRenderingView,
    getApiCustomEndpoint
};
