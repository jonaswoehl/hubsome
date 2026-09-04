import type {
    Extension,
    ExtensionImport,
    HTTPMethod,
    ListenerFrontend,
    ResourceUUID,
    Setting,
    Site,
    Theme
} from "@types";

import fs from "fs/promises";
import path from "path";

import database from "@src/scripts/database/index.js";
import * as config from "@src/config.js";
import core from "@src/scripts/core/index.js";
import listenerDefault from "./listener/index.js";
import * as helperDefault from "./helper/index.js";

/**
 * gets the theme data set and extends it with file information
 */
export async function get(): Promise<
    Theme & {
        file: {
            path_absolute: string;
        };
    }
> {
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
            const themeActiveNew = themeAll.at(0);
            if (!themeActiveNew) {
                throw "unable to set new active theme";
            }
            await database.theme.data.setActive(themeActiveNew.uuid, true);
            themeActive = themeActiveNew;
        } else {
            await database.theme.data.setActive(themeDefault.uuid, true);
            themeActive = themeDefault;
        }
    }
    await database.theme.shared.extend(themeActive);
    const extended = await database.theme.shared.extend(themeActive);
    if (extended.file) {
        extended.file.path_absolute = await getDirectory(extended);
    }
    return extended;
}

/**
 * gets the absolute file path of the theme
 */
async function getDirectory(themeData?: Theme): Promise<string> {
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
}

/**
 * gets a list of views for the active theme
 */
export async function getView(themeData?: Theme): Promise<string[]> {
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
}

/**
 * gets the matching status view name for rendering a status site
 */
export function getStatusRenderingView(statusCode: number): string {
    const themeView = core.cache.theme.get("view");
    if (!themeView) {
        throw "no views cached from theme";
    }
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
 */
export function getRenderingSiteView(siteData: Site): string {
    const themeView = core.cache.theme.get("view");
    if (!themeView) {
        throw "no views cached in theme";
    }
    const coreSetting = core.cache.core.get<Setting>("setting");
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
 */
export function getRenderingSiteLayout(siteData: Site): string {
    const coreSetting = core.cache.core.get<Setting>("setting");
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
 */
export async function getLayout(themeData?: Theme): Promise<string[]> {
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
}

export async function getHelper(
    themeData?: Theme
): Promise<Record<string, Function>> {
    try {
        const themeActive = themeData ?? (await get());
        const pathDirectory = path.join(
            config.app.theme.path_absolute,
            `${themeActive.file.name}/helpers/index.js`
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

export async function getExtension(
    themeData?: Theme
): Promise<Record<string, ExtensionImport>> {
    const themeActive = themeData ?? (await get());
    const pathDirectory = path.join(
        config.app.theme.path_absolute,
        `${themeActive.file.name}/extensions/index.js`
    );
    const extension = await import(pathDirectory);
    return extension;
}

export async function getListener(
    themeData?: Theme
): Promise<Record<string, ListenerFrontend>> {
    const themeActive = themeData ?? (await get());
    const pathDirectory = path.join(
        config.app.theme.path_absolute,
        `${themeActive.file.name}/listeners/index.js`
    );
    const listener = await import(pathDirectory);
    if (!listener.default) {
        throw "listener index.js is missing default export";
    }
    const listenerDefaultPrefixed: Record<string, any> = {};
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
            if (!extension[extensionName]?.listeners) {
                continue;
            }
            for (const key in extension[extensionName].listeners) {
                listenerObject[key] = extension[extensionName].listeners[key];
            }
        }
    }
    return listenerObject;
}

export async function initializeConfig(themeData?: Theme): Promise<void> {
    const themeActive = themeData ?? (await get());
    const themePathRoot = path.join(
        config.app.theme.path_absolute,
        themeActive.file.name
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
}

export async function initializeExtensionConfig(
    themeData?: Theme
): Promise<void> {
    const themeActive = themeData ?? (await get());
    const themePathRoot = path.join(
        config.app.theme.path_absolute,
        themeActive.file.name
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
            if (!extensionId) {
                throw "can not find extension id";
            }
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

export async function initializeExtensionToDatabase(
    themeData?: Theme
): Promise<void> {
    const themeActive = themeData ?? (await get());
    const themePathRoot = path.join(
        config.app.theme.path_absolute,
        themeActive.file.name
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
            const regexImportName = new RegExp(`^.*${extensionItem}.*`, "gm");
            const extensionId = indexContent
                .match(regexImportName)?.[0]
                .match(/(?<=as\s).*?(?=\sfrom)/g)?.[0];
            if (!extensionId) {
                throw "can not find extension id";
            }
            const extensionExisting =
                await database.extension.data.getByCode(extensionId);
            // if extension already exists in the database, continue with the next one
            if (extensionExisting) {
                continue;
            }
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
            await database.extension.data.create({
                code: extensionId,
                name: config.information.name,
                version: config.information.version,
                config,
                active: true,
                created_by: "setup"
            });
        } catch (error) {
            console.log(error);
        }
    }
}

type ApiCustomEndpointDefinition = {
    method: HTTPMethod;
    /** an express-style path relative to /api, e.g. "/report/:uuid" */
    path: string;
    url: string;
    callback: string;
    internal: boolean;
    restricted: boolean;
    /** wraps the response data in an object under this key, e.g. { [id]: data } */
    id: string | null;
    extension_uuid: ResourceUUID;
};

/**
 * gets a flat list of all custom API endpoints registered by extensions, each with its own
 * http method and path - the path may use any number of static and ":param" dynamic segments,
 * it is not limited to the fixed two-segment "endpoint/action" shape used previously
 */
export function getApiCustomEndpoint(): ApiCustomEndpointDefinition[] | null {
    const setting = core.cache.core.get<Setting>("setting");
    const extension = core.cache.core.get<Extension>("extension");
    if (!extension) {
        return null;
    }
    const definitionAll: ApiCustomEndpointDefinition[] = [];
    for (const item of extension) {
        if (!item.config.setting?.core?.api?.register) {
            continue;
        }
        for (const registered of item.config.setting.core.api.register) {
            const {
                method,
                path,
                callback,
                internal = false,
                restricted = true,
                id = null
            } = registered;
            if (!method) {
                throw "undefined http method";
            }
            if (!path) {
                throw "undefined path";
            }
            if (!callback) {
                throw "undefined callback";
            }
            definitionAll.push({
                path,
                url: `${setting.core.link.root.url}/api${path}`,
                method,
                callback,
                internal,
                restricted,
                id,
                extension_uuid: item.uuid
            });
        }
    }
    return definitionAll.length > 0 ? definitionAll : null;
}

export type ApiCustomEndpointMatch = {
    definition: ApiCustomEndpointDefinition;
    /** named ":param" segments extracted from the request path */
    param: Record<string, string>;
};

/**
 * finds the custom endpoint definition (if any) matching the given http method and request path (relative to /api, e.g. "/report/abc123")
 * extracting any named ":param" segments
 */
export function matchApiCustomEndpoint(
    method: HTTPMethod,
    path: string
): ApiCustomEndpointMatch | null {
    const definitionAll = getApiCustomEndpoint();
    if (!definitionAll) {
        return null;
    }
    const pathSegment = path.split("/").filter(Boolean);
    for (const definition of definitionAll) {
        if (definition.method.toLowerCase() !== method.toLowerCase()) {
            continue;
        }
        const definitionSegment = definition.path.split("/").filter(Boolean);
        if (definitionSegment.length !== pathSegment.length) {
            continue;
        }
        const param: Record<string, string> = {};
        const matched = definitionSegment.every((segment, index) => {
            if (segment.startsWith(":")) {
                param[segment.slice(1)] = decodeURIComponent(
                    pathSegment[index] ?? ""
                );
                return true;
            }
            return segment === pathSegment[index];
        });
        if (matched) {
            return { definition, param };
        }
    }
    return null;
}
