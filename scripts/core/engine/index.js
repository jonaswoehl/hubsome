import Handlebars from "handlebars";
import path from "path";
import { promises as fs } from "fs";
import * as config from "../../../config.js";
import * as puppeteer from "puppeteer";
import { resize } from "../../file/image.js";

import * as helperBackend from "../../helper/index.js";

const configDefault = {
    helpers: undefined,
    partial_directory: undefined,
    layout_directory: undefined,
    layout_default: "default",
    view_default: "default",
    cache: process.env.NODE_ENV === "production",
    identifier: undefined,
    data: undefined
}

const regexExtension = /.hbs$/gm;

class Engine {
    constructor(config) {
        if (typeof config !== "object") {
            config = {}
        }
        this.config = {
            ...configDefault, 
            ...config
        };

        // create the handlebars instance
        this.handlebars = Handlebars.create();

        this.cache = {
            view: {
                compiled: {}
            },
            layout: {
                compiled: {}
            },
            partial: {
                compiled: {},
                file: new Map()
            }
        };

        this.callbackQueue = new Map();

        this.engine = this.expressRenderView.bind(this)
    }

    /**
     * 
     * @param {*} string 
     * @param {*} options 
     * @returns 
     */
    compileTemplate(string, options) {
        return this.handlebars.compile(string, options)
    }

    /**
     * 
     */
    precompileTemplate(string, options) {
        return this.handlebars.precompile(string, options)
    }

    /**
     * 
     * @param {*} template 
     * @param {*} context 
     * @param {*} options 
     * @returns 
     */
    renderTemplate(template, context, options) {
        return template(context, options)
    }

    /**
     * 
     * @param {*} options 
     * @param {*} type 
     * @returns 
     */
    async getRenderOptions(options, type) {
        const cache = options?.cache ? options.cache : this.config.cache;
        const renderOptions = {
            data: {
                engine: {
                    identifier: this.config.identifier
                },
                ...this.config.data
            },
            helpers: {
                ...this.config.helpers
            },
            partials: await this.getPartials({
                cache
            }),
            cache
        };
        if (options) {
            renderOptions.data = Object.assign(renderOptions.data, options.data);
            renderOptions.helpers = Object.assign(renderOptions.helpers, options.helpers);
            // if value of options.layout is a boolean
            if (options.layout && typeof options.layout === "boolean") {
                renderOptions.layout = options.layout ? this.config.layout_default : null;
            };
            // if no layout was found yet, check if a template type was provided
            if (!renderOptions.layout && type) {
                switch (type) {
                    case "view":
                        renderOptions.layout = "layout" in options ? options.layout : this.config.layout_default;
                        break;
                    case "string":
                        renderOptions.layout = "layout" in options ? options.layout : null;
                        break;
                }
            }
        }
        return renderOptions
    }

    async expressRenderView(filePath, options, callback) {
        try {
            if (typeof options === "function") {
                callback = options;
                options = {};
            }
            const html = await this.renderViewFromFile(filePath, options);
            return callback(null, html)
        } catch(error) {
            callback(error)
        }
    }

    /**
     * 
     */
    async renderString(string, context, options) {
        const renderOptions = await this.getRenderOptions(options, "string");
        const template = this.compileTemplate(string, renderOptions)
        let html = this.renderTemplate(template, context, renderOptions);
        html = this.extendWithLayout(html, context, options, renderOptions);
        return html
    }

    /**
     * 
     * @param {*} filePath 
     * @param {*} options 
     */
    async renderViewFromFile(filePath, options) {
        try {
            const template = await this.getTemplateFromFile(filePath, {
                cache: options?.cache ?? false
            }, "view");
            const t1 = performance.now()
            const renderOptions = await this.getRenderOptions(options, "view");
            const regexRoot = new RegExp(`^${path.join(config.app.root, config.app.view.path ?? "", config.app.view.directory)}/`, "gm");
            renderOptions.data.engine.view = filePath.replace(regexRoot, "");
            if (options.compile) {
                for (const key in options.compile) {
                    const template = this.compileTemplate(options.compile[key], options);
                    options[key] = this.renderTemplate(template, options, renderOptions);
                }
            }
            let html = this.renderTemplate(template, options, renderOptions);
            html = await this.extendWithLayout(html, options, options, renderOptions);
            if (!options.prevent_callback && this.callbackQueue.has("renderViewFromFile")) {
                for (const callback of this.callbackQueue.get("renderViewFromFile").values()) {
                    if (callback.constructor.name === "AsyncFunction") {
                        await callback(filePath, options, html)
                    } else {
                        callback(filePath, options, html)
                    }
                }
            }
            return html
        } catch(error) {
            throw error
        }
    }

    async extendWithLayout(html, context, options, renderOptions) {
        try {
            if (!renderOptions.layout) {
                throw "no layout option provided"
            }
            const layoutPath = this.resolveLayoutPath(renderOptions.layout);
            const templateLayout = await this.getTemplateFromFile(layoutPath, {
                cache: options.cache
            }, "layout");
            const htmlExtended = await this.renderTemplate(templateLayout, {
                ...context,
                view: html
            }, renderOptions);
            return htmlExtended;
        } catch(error) {
            return html
        }
    }

    /**
     * 
     * @param {*} pathLayout 
     * @returns 
     */
    resolveLayoutPath (pathLayout) {
        if (!pathLayout) {
            throw "invalid layout path provided"
        }
        if (regexExtension.test(pathLayout) === false) {
            pathLayout += ".hbs"
        }
        return path.resolve(this.config.layout_directory || "", pathLayout)
    }

    /**
     * 
     */
    async getTemplateFromFile (filePath, options, type) {
        try {
            filePath = path.resolve(filePath);
            const cache = this.cache[type].compiled;
            const template = options.cache && cache[filePath] ? cache[filePath] : null;
            if (template) {
                return template
            }
            try {
                await fs.access(filePath);
                const templateString = await fs.readFile(filePath, {
                    encoding: "utf-8"
                });
                const template = this.compileTemplate(templateString, options);
                cache[filePath] = template;
                return cache[filePath]
            } catch(error) {
                delete cache[filePath]
                throw error
            }
        } catch(error) {
            throw error
        }
    }

    /**
     * 
     * @returns { Object } object containing all partials for the engine instance where the key is the namespace and the value the compiled template
     */
    async getPartials(options) {
        try {
            if (this.config.partial_directory === undefined) {
                throw "no partial directory provided"
            }
            // build the file cache
            if (this.cache.partial.file.size === 0) {
                await getPartialsByPath.bind(this)(this.config.partial_directory);
                /**
                 * 
                 */
                async function getPartialsByPath(pathCurrent) {
                    const directoryContent = await fs.readdir(pathCurrent);
                    for (const item of directoryContent) {
                        const stat = await fs.lstat(path.join(pathCurrent, item));
                        if (stat.isDirectory()) {
                            await getPartialsByPath.bind(this)(path.join(pathCurrent, item));
                            continue
                        }
                        if (regexExtension.test(item) === false) {
                            continue
                        }
                        const pathRelative = pathCurrent.replace(this.config.partial_directory, "").replace(/^\//gm, "");
                        const namespace = path.join(pathRelative, item.replace(regexExtension, ""));
                        this.cache.partial.file.set(namespace, path.join(pathCurrent, item))
                    }
                }
                await compileAllPartials.bind(this)()
            }

            /**
             * 
             */
            async function compileAllPartials() {
                const t0 = performance.now();
                for (const [key, value] of this.cache.partial.file) {
                    this.cache.partial.compiled[key] = this.compileTemplate(await fs.readFile(value, {
                        encoding: "utf-8"
                    }), options)
                }
            }

            if (options.cache === undefined || options.cache === false) {
                await compileAllPartials.bind(this)()
            } else {}
            return this.cache.partial.compiled
        } catch (error) {
            throw error
        }
    }

    /**
     * 
     */
    async getLayoutsCompiled() {
        try {
            if (this.config.layout_directory === undefined) {
                throw "no layout directroy provided"
            }
            const layouts = {};
            const directory = await fs.readdir(this.config.layout_directory);
            for (const layout of directory) {
                const pathCurrent = path.join(this.config.layout_directory, layout);
                if (await fs.stat(pathCurrent).isDirectory()) {
                    continue
                }
                layouts[layout.replace(regexExtension, "")] = await fs.readFile(pathCurrent, {
                    encoding: "utf-8"
                })
            }
            for (const layout in layouts) {
                layouts[layout] = this.handlebars.precompile(layouts[layout])
            }
            return layouts
        } catch (error) {
            throw error
        }
    }

    /**
     * 
     * @param {*} pdfOptions 
     */
    async renderToFile(output, options, pdfOptions) {
        function isPath(item) {
            const regexPath = /^\//gm;
            return regexPath.test(item)
        }
        let {
            html,
            css,
            header,
            footer,
            format,
            orientation,
            width,
            height,
            compile_css
        } = pdfOptions;
        if (isPath(html)) {
            html = await fs.readFile(html, {
                encoding: "utf-8"
            })
        }
        if (isPath(css)) {
            css = await fs.readFile(css, {
                encoding: "utf-8"
            })
        }
        const browser = await puppeteer.launch({
            args: [
                "--font-render-hinting=none", 
                "--no-sandbox",
                "--disable-web-security",
                "--disable-features=IsolateOrigins",
                "--disable-site-isolation-trials"
            ]
        });
        const page = await browser.newPage();
        await page.setContent(await this.renderString(html, options), {
            waitUntil: "domcontentloaded"
        });
        if (compile_css) {
            css = await this.renderString(css, options)
        }
        await page.addStyleTag({
            content: css
        });
        await page.evaluateHandle("document.fonts.ready");
        const pdfRenderOptions = {
            printBackground: true
        };
        if (width && height) {
            pdfRenderOptions.width = `${width}mm`;
            pdfRenderOptions.height = `${height}mm`;
        } else {
            pdfRenderOptions.format = format;
            pdfRenderOptions.orientation = orientation;
            pdfRenderOptions.preferCSSPageSize = true;
        }
        if (header || footer) {
            pdfRenderOptions.displayHeaderFooter = true
        }
        if (header) {
            pdfRenderOptions.headerTemplate = header ? await this.renderString(header, options) : "";
        }
        if (footer) {
            pdfRenderOptions.footerTemplate = footer ? await this.renderString(footer, options) : "";
        }
        pdfRenderOptions.margin = {
            top: "2cm",
            bottom: "2cm",
            right: "2cm",
            left: "2cm",
          }
        const buffer = await page.pdf(pdfRenderOptions);
        await browser.close();
        switch (output) {
            case "pdf":
                return Buffer.from(buffer);
            case "webp":
            case "png":
            case "jpg":
                return Buffer.from(await resize(Buffer.from(buffer), "pdf", output, width)).toString("base64");
        }
    }

    on(listener, callback) {
        try {
            switch (listener) {
                case "renderViewFromFile":
                    if (!this.callbackQueue.has(listener)) {
                        this.callbackQueue.set(listener, new Set())
                    }
                    this.callbackQueue.get(listener).add(callback)
                    break;
                default:
                    throw `listener "${listener}" invalid`
            }
        } catch(error) {
            throw error
        }
    }

}



const backend = new Engine({
    layout_directory: path.join(config.app.root, "views/layouts"),
    partial_directory: path.join(config.app.root, "views/partials"),
    helpers: helperBackend,
    identifier: "backend"
});

backend.on("renderViewFromFile", function(filePath, options, html) {
    const cache = core.cache.session.get(options.session.id, "backend");
    const regex = new RegExp(`^${path.join(config.app.root, config.app.view.path ?? "", config.app.view.directory)}/|\.hbs$`, "gm");
    if (!cache) {
        return
    }
    cache._view = filePath.replaceAll(regex, "");
    cache._layout = options.layout !== undefined ? options.layout : backend.config.layout_default;
})


import * as coreCache from "../cache/index.js";
const core = {
    cache: coreCache
}
let frontend = null;
let helperFrontend = null;
function initializeFrontend() {
    try {
        const themeActive = core.cache.theme.get("data");
        helperFrontend = core.cache.theme.get("helper");
        frontend = new Engine({
            layout_directory: path.join(config.app.root, config.app.theme.path, config.app.theme.directory, themeActive.file.name, "views/layouts"),
            partial_directory: path.join(config.app.root, config.app.theme.path, config.app.theme.directory, themeActive.file.name, "views/partials"),
            helpers: {
                ...helperBackend, 
                ...helperFrontend
            },
            identifier: "frontend",
            data: {
                theme: {
                    path: path.join(config.app.root, config.app.theme.path, config.app.theme.directory, themeActive.file.name)
                }
            }
        });
        frontend.on("renderViewFromFile", function(filePath, options, html) {
            if (!options?.data?.theme?.path || !options.session?.id) {
                return
            }
            const cache = core.cache.session.get(options.session.id, "frontend");
            const regex = new RegExp(`${options.data.theme.path}/extensions/`, "gm");
            if (regex.test(filePath)) {
                cache._layout = frontend.config.layout_default;
                return
            }
            cache._layout = options.layout !== undefined ? options.layout : frontend.config.layout_default;
        });
    } catch(error) {
        throw error
    }
}

export { 
    backend, 
    frontend, 
    helperBackend, 
    helperFrontend, 
    initializeFrontend 
}
