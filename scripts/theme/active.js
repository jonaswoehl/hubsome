import * as database from "../database/index.js";
import * as config from "../../config.js";
import * as core from "../core/index.js";
import { promises as fs } from "fs";
import path from "path";
import listenerDefault from "./listener/index.js";
import * as helperDefault from "./helper/index.js";

async function get() {
    try {
        let themeActive = await database.theme.data.getActive();
        if (!themeActive) {
            // get the default theme
            const themeDefault = await database.theme.data.getDefault();
            if (!themeDefault) {
                const themeAll = await database.theme.all.get();
                if (!themeAll) {
                    throw "no themes found"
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
        return themeActive
    } catch(error) {
        throw error
    }
}

async function getDirectory(themeData) {
    try {
        if (!themeData) {
            themeData = await get();
        }
        const themeDirectory = path.join(config.app.root, config.app.theme.path, config.app.theme.directory, themeData.file.name);
        try {
            await fs.access(themeDirectory)
        } catch(error) {
            throw `can not access path ${themeDirectory}`
        }
        return themeDirectory
    } catch(error) {
        throw error
    }
}

function getView(themeData) {
    return new Promise(async function(resolve, reject) {
        try {
            if (!themeData) {
                themeData = await get();
            }
            const themeDirectory = await getDirectory(themeData);
            const themeViewDirectory = path.join(themeDirectory, "views");
            try {
                await fs.access(themeViewDirectory)
            } catch(error) {
                throw `can not access path ${themeViewDirectory}`
            }
            const themeDirectoryContent = await fs.readdir(themeViewDirectory);
            const view = [];
            const regex = /\.hbs$/gm;
            for (const fileItem of themeDirectoryContent) {
                if (regex.test(fileItem)) {
                    view.push(fileItem.replace(regex, ""))
                }
            }
            resolve(view)
        } catch(error) {
            reject(error)
        }
    })
}

function getStatusRenderingView(statusCode) {
    const themeView = core.cache.theme.get("view");
    if (statusCode && themeView.includes(`status_${statusCode}`)) {
        return `status_${statusCode}`
    }
    if (themeView.includes("status")) {
        return "status"
    }
    return "default"
}

function getRenderingSiteView(siteData) {
    const themeView = core.cache.theme.get("view");
    const coreSetting = core.cache.core.get("setting");
    if (themeView.includes(siteData.slug)) {
        return siteData.slug
    }
    if (coreSetting.theme.view.mapping && siteData.tag) {
        for (const mapping of coreSetting.theme.view.mapping) {
            if (mapping.type !== "view") {
                continue
            }
            if (siteData.tag?.some(function(item) {
                return item.uuid === mapping.tag_uuid
            })) {
                return mapping.view
            }
        }
    }
    const { _resource: type } = siteData;
    if (type && themeView.includes(type)) {
        return type
    }
    return "default"
}

function getRenderingSiteLayout(siteData) {
    const coreSetting = core.cache.core.get("setting");
    if (coreSetting.theme.view.mapping) {
        for (const mapping of coreSetting.theme.view.mapping) {
            if (mapping.type !== "layout") {
                continue
            }
            if (siteData?.tag?.some(function(item) {
                return item.uuid === mapping.tag_uuid
            })) {
                return mapping.view
            }
        }
    }
    return "default"
}

function getLayout(themeData) {
    return new Promise(async function(resolve, reject) {
        try {
            const themeDirectory = await getDirectory(themeData);
            const themeLayoutDirectory = path.join(themeDirectory, "views/layouts");
            try {
                await fs.access(themeLayoutDirectory)
            } catch(error) {
                throw `can not access path ${themeLayoutDirectory}`
            }
            const themeDirectoryContent = await fs.readdir(themeLayoutDirectory);
            const layout = [];
            const regex = /\.hbs$/gm;
            for (const fileItem of themeDirectoryContent) {
                if (regex.test(fileItem)) {
                    layout.push(fileItem.replace(regex, ""))
                }
            }
            resolve(layout)
        } catch(error) {
            reject(error)
        }
    })
}

async function getHelper(themeData) {
    try {
        const themeActive = themeData ?? await get();
        const pathDirectory = path.join(config.app.root, `content/themes/${themeActive.file.name}/helpers/index.js`);
        const helper = {
            ...helperDefault,
            ...await import(pathDirectory)
        };
        return helper
    } catch(error) {
        throw error
    }
}

async function getExtension(themeData) {
    try {
        const themeActive = themeData ?? await get();
        const pathDirectory = path.join(config.app.root, `content/themes/${themeActive.file.name}/extensions/index.js`);
        const extension = await import(pathDirectory);
        return extension
    } catch(error) {
        throw error
    }
}

async function getListener(themeData) {
    try {
        const themeActive = themeData ?? await get();
        const pathDirectory = path.join(config.app.root, `content/themes/${themeActive.file.name}/listeners/index.js`);
        const listener = await import(pathDirectory);
        if (!listener.default) {
            throw "listener index.js is missing default export"
        }
        const listenerDefaultPrefixed = {};
        for (const [ key, value ] of Object.entries(listenerDefault)) {
            listenerDefaultPrefixed[`core/${key}`] = value
        }
        const listenerObject = {
            ...listener.default,
            ...listenerDefaultPrefixed
        };
        const extension = await getExtension(themeActive);
        if (extension) {
            for (const extensionName in extension) {
                if (!extension[extensionName].listeners) {
                    continue
                }
                for (const key in extension[extensionName].listeners) {
                    listenerObject[key] = extension[extensionName].listeners[key];
                }
            }
        }
        return listenerObject
    } catch(error) {
        throw error
    }
}

async function initializeConfig(themeData) {
    try {
        const themeActive = themeData ?? await get();
        const themePathRoot = path.join(config.app.root, `content/themes/${themeActive.file.name}`);
        const pathConfig = path.join(themePathRoot, "config.json");
        try {
            await fs.access(pathConfig);
        } catch(error) {
            throw `missing config.json in theme`
        }
        const configUpdated = JSON.parse(await fs.readFile(pathConfig, {
            encoding: "utf8"
        }));
        if (configUpdated === themeActive.config) {
            return
        }
        await database.theme.data.updateConfig(themeActive.uuid, configUpdated, "setup");
        return true
    } catch(error) {
        throw error
    }
}

async function initializeExtensionConfig(themeData) {
    const themeActive = themeData ?? await get();
    const themePathRoot = path.join(config.app.root, `content/themes/${themeActive.file.name}`);
    const pathDirectory = path.join(themePathRoot, "extensions");
    // get the extensions in the directory
    const extensionDirectory = await fs.readdir(pathDirectory);
    for (const extensionItem of extensionDirectory) {
        try {
            const stat = await fs.lstat(path.join(pathDirectory, extensionItem));
            if (stat.isDirectory() === false) {
                continue
            };
            const indexContent = await fs.readFile(path.join(pathDirectory, "index.js"), {
                encoding: "utf8"
            });
            const regexImportName = new RegExp(`^.*${extensionItem}.*`, "gm");
            const extensionId = indexContent.match(regexImportName)[0].match(/(?<=as\s).*?(?=\sfrom)/g)[0];
            const extensionExisting = await database.extension.data.getByCode(extensionId);
            if (!extensionExisting) {
                return
            }
            const configPath = path.join(pathDirectory, extensionItem, "config.json");
            await fs.access(configPath);
            const configContent = await fs.readFile(configPath);
            if (configContent === JSON.stringify(extensionExisting.config)) {
                continue
            }
            await database.extension.data.updateConfig(extensionExisting.uuid, JSON.parse(configContent));
        } catch(error) {}
    }
    return
}

function initializeExtensionToDatabase(themeData) {
    return new Promise(async function(resolve, reject) {
        try {
            const themeActive = themeData ?? await get();
            const themePathRoot = path.join(config.app.root, `content/themes/${themeActive.file.name}`);
            const pathDirectory = path.join(themePathRoot, "extensions");
            // get the extensions in the directory
            const extensionDirectory = await fs.readdir(pathDirectory);
            // iterate over the extensions
            for (const extensionItem of extensionDirectory) {
                try {
                    const stat = await fs.lstat(path.join(pathDirectory, extensionItem));
                    if (stat.isDirectory() === false) {
                        continue
                    };
                    const indexContent = await fs.readFile(path.join(pathDirectory, "index.js"), {
                        encoding: "utf8"
                    });
                    const regexImportName = new RegExp(`^.*${extensionItem}.*`, "gm");
                    const extensionId = indexContent.match(regexImportName)[0].match(/(?<=as\s).*?(?=\sfrom)/g)[0];
                    const extensionExisting = await database.extension.data.getByCode(extensionId);
                    // if extension already exists in the database, continue with the next one
                    if (extensionExisting) {
                        continue
                    }
                    // construct the path of the expected config.json
                    const configPath = path.join(pathDirectory, extensionItem, "config.json");
                    // check if the file exists
                    // if not, an error is thrown
                    await fs.access(configPath);
                    // read the content of the config.json
                    const configContent = await fs.readFile(configPath);
                    // parse the content to json
                    const config = JSON.parse(configContent);
                    // try to insert the extension to the database
                    // if it already exists, an error is thrown
                    await database.extension.data.create(extensionId, config.information.name, config.information.version, config, null, true);
                } catch(error) {}
            }
            resolve()
        } catch(error) {
            reject(error)
        }
    })
}

function getApiCustomEndpoint() {
    const extension = core.cache.core.get("extension");
    const endpoint = {};
    for (const item of extension) {
        if (!item.config.setting?.core?.api?.register) {
            continue
        }
        for (const key in item.config.setting.core.api.register) {
            if (!item.config.setting.core.api.register[key]) {
                continue
            }
            endpoint[key] = [];
            for (const endpointAction in item.config.setting.core.api.register[key]) {
                endpoint[key].push(item.config.setting.core.api.register[key][endpointAction].callback)
            }
        }
    }
    return Object.keys(endpoint).length > 0 ? endpoint : null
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
}