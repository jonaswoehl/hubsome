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
};

const regexExtension = /.hbs$/gm;

/**
 * @typedef {object} RenderOptions
 * @property {object} data
 * @property {object} data.engine
 * @property {string} data.engine.identifier
 * @property {string} data.engine.view
 * @property {object} helpers
 * @property {object} partials
 * @property {string} layout
 * @property {object} cache
 */

class Engine {
    /**
     * @param {object} config
     * @property {[]} config.helpers
     * @property {string} config.partial_directory
     * @property {string} config.layout_directory
     * @property {string} config.layout_default
     * @property {string} config.view_default
     * @property {boolean} config.cache
     * @property {string} config.identifier
     * @property {object} config.data
     */
    constructor(config) {
        if (typeof config !== "object") {
            config = {};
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

        this.engine = this.expressRenderView.bind(this);
    }

    /**
     *
     * @param {string} string
     * @param {*} options
     * @returns {import("handlebars").Template}
     */
    compileTemplate(string, options) {
        return this.handlebars.compile(string, options);
    }

    /**
     *
     * @param {string} string
     * @param {*} options
     * @returns {object}
     */
    precompileTemplate(string, options) {
        return this.handlebars.precompile(string, options);
    }

    /**
     *
     * @param {function} template
     * @param {object} context
     * @param {*} options
     * @returns {string}
     */
    renderTemplate(template, context, options) {
        return template(context, options);
    }

    /**
     * builds the render options object that may be extended with additional runtime render options
     * @param {*} options
     * @param {"view" | "string"} type
     * @returns {RenderOptions}
     */
    getRenderOptions(options, type) {
        const cache = options?.cache ?? this.config.cache;

        /** @type {RenderOptions} */
        const renderOptions = {
            data: {
                engine: {
                    identifier: this.config.identifier,
                    instance: this
                },
                ...this.config.data
            },
            helpers: {
                ...this.config.helpers
            },
            partials: null, // is extended via extendRenderOptionsWithPartials to allow getting renderOptions synchronously
            cache,
            layout: options?.layout === true ? this.config.layout_default : null
        };
        if (options) {
            renderOptions.data = Object.assign(
                renderOptions.data,
                options.data
            );
            renderOptions.helpers = Object.assign(
                renderOptions.helpers,
                options.helpers
            );
            // if no layout was found yet, check if a template type was provided
            if (!renderOptions.layout && type) {
                switch (type) {
                    case "view":
                        renderOptions.layout =
                            "layout" in options
                                ? options.layout
                                : this.config.layout_default;
                        break;
                    case "string":
                        renderOptions.layout =
                            "layout" in options ? options.layout : null;
                        break;
                }
            }
        }
        return renderOptions;
    }

    /**
     * extend the renderOptions object with the compiled partials originating from the file system  
     * is separated so that the {{render}} helper can get the render options synchronously
     * @param {RenderOptions} renderOptions 
     * @returns {Promise<void>}
     */
    async extendRenderOptionsWithPartials(renderOptions) {
        renderOptions.partials = await this.getPartials(renderOptions.cache)
    }
     * @param {string} filePath
     * @param {*} options
     * @param {function(null,?string): string} callback
     * @returns {Promise<string>}
     */
    async expressRenderView(filePath, options, callback) {
        try {
            if (typeof options === "function") {
                callback = options;
                options = {};
            }
            const html = await this.renderViewFromFile(filePath, options);
            return callback(null, html);
        } catch (error) {
            callback(error, null);
        }
    }

    /**
     *
     * @param {string} string
     * @param {object} context
     * @param {*} [options]
     * @returns {Promise<string>}
     */
    async renderString(string, context, options) {
        const renderOptions = await this.getRenderOptions(options, "string");
        const template = this.compileTemplate(string, renderOptions);
        let html = this.renderTemplate(template, context, renderOptions);
        html = await this.extendWithLayout(
            html,
            context,
            options,
            renderOptions
        );
        return html;
    }

    /**
     *
     * @param {string} filePath
     * @param {*} options
     * @returns {Promise<string>}
     */
    async renderViewFromFile(filePath, options) {
        try {
            const template = await this.getTemplateFromFile(
                filePath,
                {
                    cache: options?.cache ?? false
                },
                "view"
            );
            const t1 = performance.now();
            const renderOptions = await this.getRenderOptions(options, "view");
            const regexRoot = new RegExp(
                `^${path.join(config.app.root, config.app.view.path ?? "", config.app.view.directory)}/`,
                "gm"
            );
            renderOptions.data.engine.view = filePath.replace(regexRoot, "");
            if (options.compile) {
                for (const key in options.compile) {
                    const template = this.compileTemplate(
                        options.compile[key],
                        options
                    );
                    options[key] = this.renderTemplate(
                        template,
                        options,
                        renderOptions
                    );
                }
            }
            let html = this.renderTemplate(template, options, renderOptions);
            html = await this.extendWithLayout(
                html,
                options,
                options,
                renderOptions
            );
            if (
                !options.prevent_callback &&
                this.callbackQueue.has("renderViewFromFile")
            ) {
                for (const callback of this.callbackQueue
                    .get("renderViewFromFile")
                    .values()) {
                    if (callback.constructor.name === "AsyncFunction") {
                        await callback(filePath, options, html);
                    } else {
                        callback(filePath, options, html);
                    }
                }
            }
            return html;
        } catch (error) {
            throw error;
        }
    }

    /**
     *
     * @param {string} html
     * @param {object} context
     * @param {*} options
     * @param {*} renderOptions
     * @returns {Promise<string>}
     */
    async extendWithLayout(html, context, options, renderOptions) {
        try {
            if (!renderOptions.layout) {
                throw "no layout option provided";
            }
            const layoutPath = this.resolveLayoutPath(renderOptions.layout);
            const templateLayout = await this.getTemplateFromFile(
                layoutPath,
                {
                    cache: options.cache
                },
                "layout"
            );
            const htmlExtended = this.renderTemplate(
                templateLayout,
                {
                    ...context,
                    view: html
                },
                renderOptions
            );
            return htmlExtended;
        } catch (error) {
            return html;
        }
    }

    /**
     *
     * @param {string} pathLayout
     * @returns {string}
     */
    resolveLayoutPath(pathLayout) {
        if (!pathLayout) {
            throw "invalid layout path provided";
        }
        if (regexExtension.test(pathLayout) === false) {
            pathLayout += ".hbs";
        }
        return path.resolve(this.config.layout_directory || "", pathLayout);
    }

    /**
     *
     * @param {string} filePath
     * @param {*} options
     * @param {"view" | "layout" | "partial"} type
     * @returns {Promise<function>}
     */
    async getTemplateFromFile(filePath, options, type) {
        try {
            filePath = path.resolve(filePath);
            const cache = this.cache[type].compiled;
            const template =
                options.cache && cache[filePath] ? cache[filePath] : null;
            if (template) {
                return template;
            }
            try {
                await fs.access(filePath);
                const templateString = await fs.readFile(filePath, {
                    encoding: "utf-8"
                });
                const template = this.compileTemplate(templateString, options);
                cache[filePath] = template;
                return cache[filePath];
            } catch (error) {
                delete cache[filePath];
                throw error;
            }
        } catch (error) {
            throw error;
        }
    }

    /**
     * registers a partial at runtime
     * @param {string} id
     * @param {string} [html]
     */
    registerPartial(id, html) {
        if (!id) {
            throw "partial needs an id"
        }
        this.handlebars.registerPartial(id, this.compileTemplate(html ?? ""));
    }

    /**
     * unregisters a partial at runtime
     * @param {string} id 
     */
    unregisterPartial(id) {
        this.handlebars.unregisterPartial(id);
    }

    /**
     *
     * @param {*} options
     * @returns {Promise<object>}
     */
    async getPartials(options) {
        try {
            if (this.config.partial_directory === undefined) {
                throw "no partial directory provided";
            }
            // build the file cache
            if (this.cache.partial.file.size === 0) {
                await getPartialsByPath.bind(this)(
                    this.config.partial_directory
                );

                /**
                 *
                 * @param {string} pathCurrent
                 */
                async function getPartialsByPath(pathCurrent) {
                    const directoryContent = await fs.readdir(pathCurrent);
                    for (const item of directoryContent) {
                        const stat = await fs.lstat(
                            path.join(pathCurrent, item)
                        );
                        if (stat.isDirectory()) {
                            await getPartialsByPath.bind(this)(
                                path.join(pathCurrent, item)
                            );
                            continue;
                        }
                        if (regexExtension.test(item) === false) {
                            continue;
                        }
                        const pathRelative = pathCurrent
                            .replace(this.config.partial_directory, "")
                            .replace(/^\//gm, "");
                        const namespace = path.join(
                            pathRelative,
                            item.replace(regexExtension, "")
                        );
                        this.cache.partial.file.set(
                            namespace,
                            path.join(pathCurrent, item)
                        );
                    }
                }
                await compileAllPartials.bind(this)();
            }

            if (!options.cache) {
                await compileAllPartials.bind(this)();
            }

            return this.cache.partial.compiled;

            /**
             * @returns {Promise<void>}
             */
            async function compileAllPartials() {
                for (const [key, value] of this.cache.partial.file) {
                    this.cache.partial.compiled[key] = this.compileTemplate(
                        await fs.readFile(value, {
                            encoding: "utf-8"
                        }),
                        options
                    );
                }
            }
        } catch (error) {
            throw error;
        }
    }

    /**
     *
     * @returns {Promise<object>}
     */
    async getLayoutsCompiled() {
        try {
            if (this.config.layout_directory === undefined) {
                throw "no layout directroy provided";
            }
            const layouts = {};
            const directory = await fs.readdir(this.config.layout_directory);
            for (const layout of directory) {
                const pathCurrent = path.join(
                    this.config.layout_directory,
                    layout
                );
                if ((await fs.stat(pathCurrent)).isDirectory()) {
                    continue;
                }
                layouts[layout.replace(regexExtension, "")] = await fs.readFile(
                    pathCurrent,
                    {
                        encoding: "utf-8"
                    }
                );
            }
            for (const layout in layouts) {
                layouts[layout] = this.handlebars.precompile(layouts[layout]);
            }
            return layouts;
        } catch (error) {
            throw error;
        }
    }

    /**
     *
     * @param {"pdf" | "webp" | "png" | "jpg"} output
     * @param {object} options
     * @param {object} fileOptions
     * @param {string} fileOptions.html
     * @param {string} [fileOptions.css]
     * @param {string} [fileOptions.header]
     * @param {string} [fileOptions.footer]
     * @param {import("puppeteer").PaperFormat} [fileOptions.format]
     * @param {"portrait" | "landscape"} [fileOptions.orientation]
     * @param {number} [fileOptions.width]
     * @param {number} [fileOptions.height]
     * @param {boolean} [fileOptions.compile_css]
     * @returns {Promise<Buffer | string>}
     */
    async renderToFile(output, options, fileOptions) {
        function isPath(item) {
            const regexPath = /^\//gm;
            return regexPath.test(item);
        }
        for (const key of ["html", "css", "header", "footer"]) {
            if (!fileOptions[key] || !isPath(fileOptions[key])) {
                continue;
            }
            fileOptions[key] = await fs.readFile(fileOptions[key], {
                encoding: "utf-8"
            });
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
        } = fileOptions;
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
        if (css && compile_css) {
            css = await this.renderString(css, options);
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
            pdfRenderOptions.displayHeaderFooter = true;
        }
        if (header) {
            pdfRenderOptions.headerTemplate = header
                ? await this.renderString(header, options)
                : "";
        }
        if (footer) {
            pdfRenderOptions.footerTemplate = footer
                ? await this.renderString(footer, options)
                : "";
        }
        const buffer = await page.pdf(pdfRenderOptions);
        await browser.close();
        switch (output) {
            case "pdf":
                return Buffer.from(buffer);
            case "webp":
            case "png":
            case "jpg":
                return Buffer.from(
                    await resize(Buffer.from(buffer), "pdf", output, width)
                ).toString("base64");
        }
    }

    /**
     * registers a listener for engine events
     * @param {string} listener
     * @param {function} callback
     */
    on(listener, callback) {
        try {
            switch (listener) {
                case "renderViewFromFile":
                    if (!this.callbackQueue.has(listener)) {
                        this.callbackQueue.set(listener, new Set());
                    }
                    this.callbackQueue.get(listener).add(callback);
                    break;
                default:
                    throw `listener "${listener}" invalid`;
            }
        } catch (error) {
            throw error;
        }
    }
}

const backend = new Engine({
    layout_directory: path.join(config.app.root, "views/layouts"),
    partial_directory: path.join(config.app.root, "views/partials"),
    helpers: helperBackend,
    identifier: "backend"
});

backend.on("renderViewFromFile", function (filePath, options, html) {
    const cache = core.cache.session.get(options.session.id, "backend");
    const regex = new RegExp(
        `^${path.join(config.app.root, config.app.view.path ?? "", config.app.view.directory)}/|\.hbs$`,
        "gm"
    );
    if (!cache) {
        return;
    }
    cache._view = filePath.replaceAll(regex, "");
    cache._layout =
        options.layout !== undefined
            ? options.layout
            : backend.config.layout_default;
});

import * as coreCache from "../cache/index.js";
const core = {
    cache: coreCache
};
/** @type {Engine} */
// @ts-ignore
let frontend = null;
let helperFrontend = null;

/**
 * intializes or overwrites the global frontend engine variable
 */
function initializeFrontend() {
    try {
        const themeActive = core.cache.theme.get("data");
        helperFrontend = core.cache.theme.get("helper");
        frontend = new Engine({
            layout_directory: path.join(
                config.app.root,
                config.app.theme.path,
                config.app.theme.directory,
                themeActive.file.name,
                "views/layouts"
            ),
            partial_directory: path.join(
                config.app.root,
                config.app.theme.path,
                config.app.theme.directory,
                themeActive.file.name,
                "views/partials"
            ),
            helpers: {
                ...helperBackend,
                ...helperFrontend
            },
            identifier: "frontend",
            data: {
                theme: {
                    path: path.join(
                        config.app.root,
                        config.app.theme.path,
                        config.app.theme.directory,
                        themeActive.file.name
                    )
                }
            }
        });

        for (const item of core.cache.core
            .get("template")
            ?.filter(
                function (
                    /** @type {import("@hubsome/types").Template} */ item
                ) {
                    return item.type === "partial";
                }
            ) ?? []) {
            frontend.registerPartial(item.code, item.html);
        }

        frontend.on("renderViewFromFile", function (filePath, options, html) {
            if (!options?.data?.theme?.path || !options.session?.id) {
                return;
            }
            const cache = core.cache.session.get(
                options.session.id,
                "frontend"
            );
            const regex = new RegExp(
                `${options.data.theme.path}/extensions/`,
                "gm"
            );
            if (regex.test(filePath)) {
                cache._layout = frontend.config.layout_default;
                return;
            }
            cache._layout =
                options.layout !== undefined
                    ? options.layout
                    : frontend.config.layout_default;
        });
    } catch (error) {
        throw error;
    }
}

export {
    Engine,
    backend,
    frontend,
    helperBackend,
    helperFrontend,
    initializeFrontend
};
