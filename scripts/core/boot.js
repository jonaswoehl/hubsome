import * as coreCache from "./cache/index.js";
import * as coreEngine from "./engine/index.js";
import * as coreServer from "./server/index.js";
const core = {
    cache: coreCache,
    engine: coreEngine,
    server: coreServer
}
import * as locale from "../locale/index.js";
import * as theme from "../theme/index.js";
import { initializeCache as initializeMediaCache } from "../helper/media.js";
import { minify } from "terser";
import { promises as fs } from "fs";
import path from "path";
import * as config from "../../config.js";

async function execute() {
    try {
        referenceTime = performance.now();
        // ----------
        // caches
        // ----------
        // session
        core.cache.session.clear();
        // core
        core.cache.core.clear();
        await core.cache.core.initialize();
        logPerformance("core cache");
        // theme
        await core.cache.theme.initialize();
        logPerformance("theme cache");
        await theme.active.initializeConfig();
        await theme.active.initializeExtensionConfig();
        await theme.active.initializeExtensionToDatabase();
        logPerformance("extension");
        core.engine.initializeFrontend();
        logPerformance("engine");
        initializeMediaCache();
        logPerformance("helper");
        // ----------
        // locales
        // ----------
        await locale.dictionary.index();
        logPerformance("locale");
        await core.server.ssh.create();
        // client scripts
        const clientScripts = await fs.readdir(path.join(config.app.root, config.app.client.path, config.app.client.directory));
        const regexExtension = /(?<!\.min)\.js$/gm;
        for (const script of clientScripts) {
            if (!regexExtension.test(script)) {
                continue
            }
            const filePath = path.join(config.app.root, config.app.client.path, config.app.client.directory, script);
            const scriptContent = await fs.readFile(filePath, {
                encoding: "utf-8"
            });
            const { code } = await minify(scriptContent);
            await fs.writeFile(filePath.replace(regexExtension, ".min.js"), code, {
                encoding: "utf-8"
            })
        }
        logPerformance("client scripts", "minified");
        const setting = core.cache.core.get("setting");
        if (setting.core.linkage.server) {
            for (const item of setting.core.linkage.server) {
                try {
                    const responseList = await fetch(`${item.domain}/api/article/list`, {
                        method: "get",
                        headers: {
                            "Authorization": `Bearer ${item.token}`
                        }
                    });
                    const { data: articleAvailable } = await responseList.json();
                    console.log(articleAvailable)
                    for (const uuid of articleAvailable) {
                        const responseArticleData = await fetch(`${item.domain}/api/article/get?${new URLSearchParams({
                            uuid
                        })}`, {
                            method: "get",
                            headers: {
                                "Authorization": `Bearer ${item.token}`
                            }
                        });
                        const { data: articleData } = await responseArticleData.json();
                        articleData._source = "linkage";
                        core.cache.core.addToResource("article", articleData);
                    }
                } catch(error) {
                    console.log(error)
                }
            }
        }
        console.log(core.cache.core.get("article"))
        return
    } catch(error) {
        console.log(`error booting: ${error}`)
        throw error
    }
}

let referenceTime;
function logPerformance(resource, action) {
    const executionTime = performance.now() - referenceTime;
    console.log(`[scripts/core/boot] ${resource} ${action ?? "cached"} within ${executionTime.toFixed(2)} ms`);
    referenceTime = performance.now()
}

export { execute }