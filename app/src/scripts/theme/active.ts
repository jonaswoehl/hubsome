import type {
    APIConfigPermission,
    Extension,
    ExtensionImport,
    HTTPMethod,
    HttpRouteCallback,
    ListenerFrontend,
    ResourceUUID,
    Setting,
    Site,
    Theme,
    ThemeConfig
} from "@types";

import fs from "fs/promises";
import path from "path";
import { isDeepStrictEqual } from "node:util";

import database from "@src/scripts/database/index.js";
import * as config from "@src/config.js";
import core from "@src/scripts/core/index.js";
import { setEditorCardStyle } from "@src/scripts/editor/editor-card.js";
import listenerDefault from "./listener/index.js";
import { assertApiPathFree, isApiSegmentReserved, getApiSegment } from "@src/scripts/api/reserved.js";
import * as helperDefault from "./helper/index.js";
import { getInformationColumn } from "@src/scripts/shared/config-information.js";
import { logIssues } from "./config-schema.js";
import { logIssues as logExtensionIssues } from "@src/scripts/extension/config-schema.js";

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
    listenerExtension.clear();
    if (extension) {
        for (const extensionName in extension) {
            if (!extension[extensionName]?.listeners) {
                continue;
            }
            for (const key in extension[extensionName].listeners) {
                listenerObject[key] = extension[extensionName].listeners[key];
                listenerExtension.set(key, extensionName);
            }
        }
    }
    return listenerObject;
}

/** the extension each frontend listener comes from - its code, as the extensions export it */
const listenerExtension = new Map<string, string>();

/** 
 * the code of the extension a frontend listener comes from - null for those of the theme and of the instance 
 */
export function getListenerExtension(name: string): string | null {
    return listenerExtension.get(name) ?? null;
}

/** the columns of a theme and of an extension that hold `information` of its config.json */
const themeInformation = ["name", "version", "description", "author", "license"] as const;
const extensionInformation = ["name", "version", "author"] as const;

/**
 * takes the config.json of the theme over into the database, with the columns that hold its `information` - a new
 * version of the theme arrives with its files only
 */
export async function initializeConfig(themeData?: Theme): Promise<void> {
    const themeActive = themeData ?? (await get());
    const configUpdated = await readConfig(themeActive);
    logIssues(configUpdated);
    // before the content is compiled, which holds the styles of its cards
    setEditorCardStyle({ theme: configUpdated?.setting?.editor?.default_styles !== false });
    const themeUpdated = {
        ...getInformationColumn(database.theme.setup, themeInformation, configUpdated?.information, themeActive),
        config: configUpdated
    };
    if (isStored(themeUpdated, themeActive)) {
        return;
    }
    await database.theme.data.updateConfig(themeActive.uuid, themeUpdated, "setup");
}

/**
 * whether a row holds these values already - in any order of the keys, which a JSONB column does not keep
 */
function isStored(data: Record<string, unknown>, row: Record<string, unknown>): boolean {
    return Object.entries(data).every(([key, value]) => isDeepStrictEqual(value, row[key]));
}

/**
 * reads the config.json of a theme. its copy in the database holds the same, but a JSONB column does not keep the order
 * of the keys - which the options of the theme are shown in (see `theme/option`)
 */
export async function readConfig(themeActive: Theme): Promise<ThemeConfig> {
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
    return JSON.parse(
        await fs.readFile(pathConfig, {
            encoding: "utf8"
        })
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
            // a new one is created by initializeExtensionToDatabase - the others still get their config
            if (!extensionExisting) {
                continue;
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
            const config = JSON.parse(configContent);
            logExtensionIssues(config, extensionItem);
            const extensionUpdated = {
                ...getInformationColumn(database.extension.setup, extensionInformation, config?.information, extensionExisting),
                config
            };
            if (isStored(extensionUpdated, extensionExisting)) {
                continue;
            }
            await database.extension.data.updateConfig(extensionExisting.uuid, extensionUpdated);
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
            logExtensionIssues(config, extensionItem);
            await database.extension.data.create({
                code: extensionId,
                ...getInformationColumn(database.extension.setup, extensionInformation, config.information, config.information),
                config,
                active: true,
                created_by: "setup"
            });
        } catch (error) {
            console.log(error);
        }
    }
}

type HttpRouteDefinition = {
    /** the path prefix, without a trailing slash, e.g. "/caldav" */
    prefix: string;
    callback: HttpRouteCallback;
    extension_uuid: ResourceUUID;
};

/** the raw http routes extensions registered at runtime - see `http.register` of the shared context */
const httpRouteRegistered: HttpRouteDefinition[] = [];

/**
 * registers a raw http route for the given extension
 */
export function registerHttpRoute(
    extensionCode: string,
    prefix: string,
    callback: HttpRouteCallback
): void {
    const extensionItem = core.cache.core.getResourceByKey<Extension>(
        "extension",
        "code",
        extensionCode
    );
    const prefixNormalized = `/${prefix.replace(/^\/+|\/+$/g, "")}`;
    if (prefixNormalized === "/") {
        throw "a http route needs a prefix, it can not take over every request";
    }
    if (httpRouteRegistered.some(item => item.prefix === prefixNormalized)) {
        throw `the http route ${prefixNormalized} is already registered`;
    }
    httpRouteRegistered.push({
        prefix: prefixNormalized,
        callback,
        extension_uuid: extensionItem.uuid
    });
}

/**
 * clears all registered raw http routes
 */
export function clearHttpRouteRegistered(): void {
    httpRouteRegistered.length = 0;
}

/**
 * the raw http route a request path falls under - the longest matching prefix wins
 */
export function matchHttpRoute(path: string): { definition: HttpRouteDefinition; path: string } | null {
    let match: HttpRouteDefinition | null = null;
    for (const item of httpRouteRegistered) {
        if (path !== item.prefix && !path.startsWith(`${item.prefix}/`)) {
            continue;
        }
        if (!match || item.prefix.length > match.prefix.length) {
            match = item;
        }
    }
    if (!match) {
        return null;
    }
    return {
        definition: match,
        path: path.slice(match.prefix.length) || "/"
    };
}

type ApiCustomEndpointDefinition = {
    method: HTTPMethod;
    /** an express-style path relative to /api, e.g. "/report/:uuid" */
    path: string;
    url: string;
    /** a string key looked up on the extension's module namespace, or a direct function
     * reference for programmatically registered api endpoints */
    callback: string | Function;
    internal: boolean;
    restricted: boolean;
    /** false: answered without a session - see `isApiSessionless` */
    session: boolean;
    /** wraps the response data in an object under this key, e.g. { [id]: data } */
    id: string | null;
    extension_uuid: ResourceUUID;
};

/**
 * all endpoints either registered at runtime or declared statically in an extension's config.json.
 */
const apiCustomEndpointRegistered: ApiCustomEndpointDefinition[] = [];

/**
 * programmatically registers a custom api endpoint for the given extension
 */
export function registerApiCustomEndpoint(
    extensionCode: string,
    path: string,
    method: HTTPMethod,
    callback: Function,
    options: { restricted: boolean; internal: boolean; session?: boolean }
): void {
    assertApiPathFree(path, `the api endpoint ${path} of the extension ${extensionCode}`);
    const sessionUsed = options.session ?? true;
    assertSessionlessPublic(path, sessionUsed, options);
    const setting = core.cache.core.get<Setting>("setting");
    const extensionItem = core.cache.core.getResourceByKey<Extension>(
        "extension",
        "code",
        extensionCode
    );
    apiCustomEndpointRegistered.push({
        path,
        url: `${setting.core.link.root.url}/api${path}`,
        method,
        callback,
        internal: options.internal,
        restricted: options.restricted,
        session: sessionUsed,
        id: null,
        extension_uuid: extensionItem.uuid
    });
}

/**
 * clears all programmatically-registered custom api endpoints
 */
export function clearApiCustomEndpointRegistered(): void {
    apiCustomEndpointRegistered.length = 0;
}

/**
 * gets a flat list of all custom API endpoints registered by extensions
 */
export function getApiCustomEndpoint(): ApiCustomEndpointDefinition[] | null {
    const setting = core.cache.core.get<Setting>("setting");
    const extension = core.cache.core.get<Extension>("extension");
    const definitionAll: ApiCustomEndpointDefinition[] = [
        ...apiCustomEndpointRegistered
    ];
    if (!extension) {
        return definitionAll.length > 0 ? definitionAll : null;
    }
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
                session = true,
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
            if (isApiSegmentReserved(getApiSegment(path))) {
                console.error(`the api endpoint ${path} of the extension ${item.code} is left out: hubsome answers /api/${getApiSegment(path)} itself`);
                continue;
            }
            try {
                assertSessionlessPublic(path, session, { restricted, internal });
            } catch (error) {
                console.error(`the api endpoint ${path} of the extension ${item.code} is left out: ${error}`);
                continue;
            }
            definitionAll.push({
                path,
                url: `${setting.core.link.root.url}/api${path}`,
                method,
                callback,
                internal,
                restricted,
                session,
                id,
                extension_uuid: item.uuid
            });
        }
    }
    return definitionAll.length > 0 ? definitionAll : null;
}

/**
 * an endpoint without a session has nothing to authenticate a caller with: a restricted one registers the
 * api key as issuer of the session, an internal one trusts the page by the clients of its session
 */
function assertSessionlessPublic(path: string, session: boolean, option: { restricted: boolean; internal: boolean }): void {
    if (!session && (option.restricted || option.internal)) {
        throw `the api endpoint ${path} can only be answered without a session if it is neither restricted nor internal`;
    }
}

/**
 * whether a request (its path below /api, e.g. "/some-resource/some-action") goes to an endpoint that is answered
 * without a session - the session middleware leaves it out, so no session is created and no cookie is set
 */
export function isApiSessionless(method: string, path: string): boolean {
    return matchApiCustomEndpoint(method.toLowerCase() as HTTPMethod, path)?.definition.session === false;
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

/**
 * derives the resource key used for api-key permission scoping from a custom endpoint's path,  
 * e.g. "/report/:uuid" -> "report"
 */
export function getApiCustomEndpointResourceKey(
    definition: Pick<ApiCustomEndpointDefinition, "path">
): string {
    const key = definition.path.split("/").filter(Boolean).at(0);
    if (!key) {
        throw `unable to derive resource key from path ${definition.path}`;
    }
    return key;
}

/**
 * maps an http method to the action used for api-key permission checks
 */
export function getApiCustomEndpointAction(
    method: HTTPMethod
): keyof APIConfigPermission {
    switch (method.toLowerCase() as HTTPMethod) {
        case "get":
            return "read";
        case "post":
            return "create";
        case "put":
        case "patch":
            return "update";
        case "delete":
            return "delete";
    }
}

/**
 * gets the deduplicated list of resource keys of all currently registered custom endpoints
 */
export function getApiCustomEndpointResourceKeyAll(): string[] {
    const definitionAll = getApiCustomEndpoint();
    if (!definitionAll) {
        return [];
    }
    const keySet = new Set<string>();
    for (const definition of definitionAll) {
        keySet.add(getApiCustomEndpointResourceKey(definition));
    }
    return Array.from(keySet);
}

/**
 * the part an extension adds to `GET /api/status/instance`
 */
const apiInfoRegistered = new Map<string, () => Record<string, unknown> | Promise<Record<string, unknown>>>();

/**
 * 
 */
export function registerApiInfo(extensionCode: string, callback: () => Record<string, unknown> | Promise<Record<string, unknown>>): void {
    apiInfoRegistered.set(extensionCode, callback);
}

/**
 * 
 */
export function clearApiInfoRegistered(): void {
    apiInfoRegistered.clear();
}

/** 
 * the parts of every extension - one that fails is left out with its error logged 
 */
export async function getApiInfo(): Promise<Record<string, Record<string, unknown>>> {
    const result: Record<string, Record<string, unknown>> = {};
    for (const [ code, callback ] of apiInfoRegistered) {
        try {
            result[code] = await callback();
        } catch (error) {
            console.error(`the info of the extension ${code} for /api/status/instance failed`, error);
        }
    }
    return result;
}
