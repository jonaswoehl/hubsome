import type { Template } from "@src/types/index.js";

import Handlebars, { type TemplateDelegate } from "handlebars";
import path from "path";
import fs from "fs/promises";
import * as puppeteer from "puppeteer";

import * as config from "@src/config.js";
import { getNonceAttribute, nonceHelperName, withNonce } from "@src/scripts/shared/csp.js";
import file from "@src/scripts/file/index.js";
import core from "@src/scripts/core/index.js";

import { helperBackend, helperFrontendDefault } from "@src/scripts/helper/index.js";

type RenderOptions = {
    data: {
        engine: {
            identifier?: string | undefined;
            instance: Engine;
            view?: string;
        };
    };
    helpers: Record<string, Function>;
    partials: Record<string, TemplateDelegate>;
    layout?: string | null;
    cache: Record<string, any>;
};

type EngineCache = {
    view: {
        compiled: Record<string, TemplateDelegate>;
    };
    layout: {
        compiled: Record<string, TemplateDelegate>;
    };
    partial: {
        compiled: Record<string, TemplateDelegate>;
        file: Map<string, any>;
    };
};

type LayoutCompiledMap = Record<string, TemplateSpecification>;

type ExpressRenderCallback = (error: Error | null, html?: string) => void;

class Engine {
    constructor(configuration?: {
        helpers?: Record<string, any>;
        partial_directory?: string;
        layout_directory?: string;
        layout_default?: string;
        view_default?: string;
        cache?: boolean;
        identifier?: string;
        data?: Record<string, any>;
    }) {
        this.config = {
            helpers: undefined,
            partial_directory: undefined,
            layout_directory: undefined,
            layout_default: "default",
            view_default: "default",
            cache: process.env.NODE_ENV === "production",
            identifier: undefined,
            data: undefined,
            ...(configuration ?? {})
        };

        // Handlebars' built-in "inline" decorator only makes a local
        // ({{#*inline}}) partial available for the synchronous render pass:
        // it temporarily overlays it on `container.partials` and reverts
        // once the surrounding template body has finished executing. Any
        // deferred re-render of a block (e.g. the `{{#api}}` helper calling
        // `options.fn` again once its async data has arrived) runs after
        // that revert and would no longer find the partial. Overriding the
        // decorator to write directly onto `container.partials` instead
        // makes the registration stick for the lifetime of the render, so
        // it also survives later async re-renders of the same template.
        this.handlebars.registerDecorator(
            "inline",
            (fn: TemplateDelegate, _props: unknown, container: { partials: Record<string, TemplateDelegate> }, options: { args: string[]; fn: TemplateDelegate }) => {
                const name = options.args[0];
                if (name) {
                    container.partials = container.partials || {};
                    container.partials[name] = options.fn;
                }
                return fn;
            }
        );
    }

    /**
     * the nonce of the request in the script tags of the templates (see `withNonce` of shared/csp.ts) - given last on
     * every render, so no helper of a theme or of a render replaces it
     */
    private nonceHelper = (): Handlebars.SafeString => new Handlebars.SafeString(getNonceAttribute());

    private regexExtension = /.hbs$/gm;

    // create the handlebars instance
    public handlebars = Handlebars.create();

    private callbackQueue = new Map();

    private cache: EngineCache = {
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

    /**
     * creates a template function from a local file
     */
    private getTemplateFromFile = async (
        filePath: string,
        options: Record<string, any>,
        type: "view" | "layout" | "partial"
    ): Promise<TemplateDelegate> => {
        filePath = path.resolve(filePath);
        const renderCache = this.cache[type].compiled;
        const template =
            options.cache && renderCache[filePath]
                ? renderCache[filePath]
                : null;
        if (template) {
            return template;
        }
        try {
            await fs.access(filePath);
            const templateString = await fs.readFile(filePath, {
                encoding: "utf-8"
            });
            const template = this.compileTemplate(templateString, options);
            renderCache[filePath] = template;
            return template;
        } catch (error) {
            delete renderCache[filePath];
            throw error;
        }
    };

    /**
     * compiles a view string into a handlebars template
     */
    private compileTemplate = (
        string: string,
        options?: Record<string, any>
    ): TemplateDelegate => {
        return this.handlebars.compile(withNonce(string), options);
    };

    /**
     * precompiles a view string into a handlebars template
     */
    private precompileTemplate = (
        string: string,
        options: PrecompileOptions
    ): TemplateSpecification => {
        return this.handlebars.precompile(string, options);
    };

    /**
     * renders a handlebars template
     */
    private renderTemplate = (
        template: TemplateDelegate,
        context: Record<string, any> | null,
        options: RenderOptions
    ): string => {
        return template(context, options);
    };

    /**
     * builds the render options object that may be extended with additional runtime render options
     */
    private getRenderOptions = (
        options?: Record<string, any> | null,
        type?: "view" | "string"
    ): RenderOptions => {
        const cache = options?.cache ?? this.config.cache;

        const renderOptions: RenderOptions = {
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
            partials: {}, // is extended via extendRenderOptionsWithPartials to allow getting renderOptions synchronously
            cache,
            layout: options?.layout === true ? this.config.layout_default : null
        };
        if (options) {
            renderOptions.data = Object.assign(
                renderOptions.data,
                options.data
            );
            renderOptions.helpers = Object.assign(
                renderOptions.helpers ?? {},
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
        renderOptions.helpers[nonceHelperName] = this.nonceHelper;
        return renderOptions;
    };

    /**
     * extend the renderOptions object with the compiled partials originating from the file system
     * is separated so that the {{render}} helper can get the render options synchronously
     */
    private extendRenderOptionsWithPartials = async (
        renderOptions: RenderOptions
    ): Promise<RenderOptions> => {
        renderOptions.partials = await this.getPartials(renderOptions);
        return renderOptions;
    };

    /**
     * renders a view string inside a layout
     * the view content is insert via {{{view}}} into the layout
     */
    private extendWithLayout = async (
        html: string,
        context: Record<string, any> | null,
        options: Record<string, any> | null,
        renderOptions: RenderOptions
    ): Promise<string> => {
        try {
            if (!renderOptions.layout) {
                throw "no layout option provided";
            }
            const layoutPath = this.resolveLayoutPath(renderOptions.layout);
            const templateLayout = await this.getTemplateFromFile(
                layoutPath,
                {
                    cache: options?.cache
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
    };

    /**
     * creates the absolute file system path for a layout identifier
     * (e.g. only the name of the layout without any extension or path)
     */
    private resolveLayoutPath = (pathLayout: string): string => {
        if (!pathLayout) {
            throw "invalid layout path provided";
        }
        if (!this.regexExtension.test(pathLayout)) {
            pathLayout += ".hbs";
        }
        return path.resolve(this.config.layout_directory || "", pathLayout);
    };

    /**
     * creates a map of all compiled partials for this instance
     */
    private getPartials = async (
        options: RenderOptions
    ): Promise<EngineCache["partial"]["compiled"]> => {
        /**
         *
         */
        const getPartialsByPath = async (pathCurrent: string) => {
            const directoryContent = await fs.readdir(pathCurrent);
            for (const item of directoryContent) {
                const stat = await fs.lstat(path.join(pathCurrent, item));
                if (stat.isDirectory()) {
                    await getPartialsByPath.bind(this)(
                        path.join(pathCurrent, item)
                    );
                    continue;
                }
                if (this.regexExtension.test(item) === false) {
                    continue;
                }
                if (!this.config.partial_directory) {
                    throw "no partials directory defined";
                }
                const pathRelative = pathCurrent
                    .replace(this.config.partial_directory, "")
                    .replace(/^\//gm, "");
                const namespace = path.join(
                    pathRelative,
                    item.replace(this.regexExtension, "")
                );
                this.cache.partial.file.set(
                    namespace,
                    path.join(pathCurrent, item)
                );
            }
        };

        /**
         *
         */
        const compileAllPartials = async (): Promise<void> => {
            for (const [key, value] of this.cache.partial.file) {
                this.cache.partial.compiled[key] = this.compileTemplate(
                    await fs.readFile(value, {
                        encoding: "utf-8"
                    }),
                    options
                );
            }
        };

        // build the file cache
        if (this.config.partial_directory && this.cache.partial.file.size === 0) {
            await getPartialsByPath(this.config.partial_directory);

            await compileAllPartials();
        }

        if (!options.cache) {
            await compileAllPartials();
        }

        return this.cache.partial.compiled;
    };

    /**
     * returns a map of precompiled layouts in the /views/layouts directory of the theme
     */
    private getLayoutsCompiled = async (): Promise<LayoutCompiledMap> => {
        if (!this.config.layout_directory) {
            throw "no layout directory provided";
        }
        const layouts: LayoutCompiledMap = {};
        const directory = await fs.readdir(this.config.layout_directory);
        for (const layout of directory) {
            const pathCurrent = path.join(this.config.layout_directory, layout);
            if ((await fs.stat(pathCurrent)).isDirectory()) {
                continue;
            }
            layouts[layout.replace(this.regexExtension, "")] =
                await fs.readFile(pathCurrent, {
                    encoding: "utf-8"
                });
        }
        for (const layout in layouts) {
            layouts[layout] = this.handlebars.precompile(layouts[layout]);
        }
        return layouts;
    };

    /**
     * renders a view provided as a string
     */
    public renderString = async (
        string: string,
        context: Record<string, any>,
        options?: Record<string, any>
    ): Promise<string> => {
        const renderOptions = this.getRenderOptions(options, "string");
        await this.extendRenderOptionsWithPartials(renderOptions);
        const template = this.compileTemplate(string, renderOptions);
        let html = this.renderTemplate(template, context, renderOptions);
        html = await this.extendWithLayout(
            html,
            context,
            options ?? null,
            renderOptions
        );
        return html;
    };

    /**
     * renders a view provided by a file path
     */
    public renderViewFromFile = async (
        filePath: string,
        options?: Record<string, any> | null
    ): Promise<string> => {
        const template = await this.getTemplateFromFile(
            filePath,
            {
                cache: options?.cache ?? false
            },
            "view"
        );
        const renderOptions = this.getRenderOptions(options, "view");
        await this.extendRenderOptionsWithPartials(renderOptions);
        const regexRoot = new RegExp(
            `^${path.join(config.app.root, config.app.view.path ?? "", config.app.view.directory)}/`,
            "gm"
        );
        renderOptions.data.engine.view = filePath.replace(regexRoot, "");
        if (options?.compile) {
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
        let html = this.renderTemplate(
            template,
            options ?? null,
            renderOptions
        );
        html = await this.extendWithLayout(
            html,
            options ?? null,
            options ?? null,
            renderOptions
        );
        if (
            options &&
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
    };

    /**
     * registers a partial at runtime
     */
    public registerPartial = (id: string, html?: string) => {
        if (!id) {
            throw "partial needs an id";
        }
        this.handlebars.registerPartial(id, this.compileTemplate(html ?? ""));
    };

    /**
     * unregisters a partial at runtime
     */
    public unregisterPartial = (id: string): void => {
        this.handlebars.unregisterPartial(id);
    };

    /**
     * renders an html string into a specific file format
     */
    public renderToFile = async (
        output: "pdf" | "webp" | "png" | "jpg",
        options: Record<string, any>,
        fileOptions: {
            html: string;
            css?: string;
            header?: string;
            footer?: string;
            format?: puppeteer.PaperFormat;
            orientation: "portrait" | "landscape";
            width?: number;
            height?: number;
            compile_css?: boolean;
            /**
             * whether `html`, `css`, `header` and `footer` may be paths of files - true by default. false for templates
             * that come from people who must not read the files of the server, e.g. one edited in a backend
             */
            read_files?: boolean;
        }
    ): Promise<Buffer | string> => {
        /**
         * whether a string is the absolute path of a file rather than a template: one line that starts with a slash -
         * not a comment (`/* … *\/`), and not a template with a line that starts with one, e.g. css of a card
         */
        const isPath = (item: string): boolean => /^\/(?!\*)[^\n]*$/.test(item);

        for (const key of ["html", "css", "header", "footer"] as const) {
            if (fileOptions.read_files === false || !fileOptions[key] || !isPath(fileOptions[key])) {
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
            // with the web security of a browser: script in a document can not read what it fetches from elsewhere,
            // e.g. a service of the internal network. fonts and images are embedded as data uris or loaded as any
            // page loads them. no sandbox of chromium's own - the container has none to offer it
            args: [
                "--font-render-hinting=none",
                "--no-sandbox"
            ]
        });
        // closed whatever happens - an error would otherwise leave the chromium process running
        const buffer = await (async () => {
            try {
                const page = await browser.newPage();
                await page.setContent(await this.renderString(html, options), {
                    waitUntil: "domcontentloaded"
                });
                if (css) {
                    if (compile_css) {
                        css = await this.renderString(css, options);
                    }
                    await page.addStyleTag({
                        content: css
                    });
                }
                await page.evaluateHandle("document.fonts.ready");
                const pdfRenderOptions: puppeteer.PDFOptions = {
                    printBackground: true
                };
                if (width && height) {
                    pdfRenderOptions.width = `${width}mm`;
                    pdfRenderOptions.height = `${height}mm`;
                } else {
                    if (!format) {
                        throw "if no width and height are provided, the format must be specified";
                    }
                    pdfRenderOptions.format = format;
                    pdfRenderOptions.landscape = orientation === "landscape";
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
                return await page.pdf(pdfRenderOptions);
            } finally {
                await browser.close();
            }
        })();
        switch (output) {
            case "pdf":
                return Buffer.from(buffer);
            case "webp":
            case "png":
            case "jpg":
                if (!width) {
                    throw "width must be provided";
                }
                return Buffer.from(
                    await file.image.resize(
                        Buffer.from(buffer),
                        "pdf",
                        output,
                        width
                    )
                ).toString("base64");
        }
    };

    /**
     * render hook for the express engine
     */
    private expressRenderView = async (
        filePath: string,
        options: Record<string, any> | null,
        callback: ExpressRenderCallback
    ): Promise<void> => {
        try {
            if (typeof options === "function") {
                callback = options as ExpressRenderCallback;
                options = {};
            }
            const html = await this.renderViewFromFile(filePath, options);
            return callback(null, html);
        } catch (error) {
            return callback(error as Error);
        }
    };

    public config: {
        helpers: Record<string, any> | undefined;
        partial_directory: string | undefined;
        layout_directory: string | undefined;
        layout_default: string;
        view_default: string;
        cache: boolean;
        identifier: string | undefined;
        data: Record<string, any> | undefined;
    };

    public engine = this.expressRenderView;

    /**
     * registers a listener for engine events
     */
    public on(
        event: "renderViewFromFile",
        callback: (
            filePath: string,
            options: Record<string, any>,
            html: string
        ) => void
    ): void;
    public on(
        event: "partialRegistered",
        callback: (name: string, html: string) => void
    ): void;
    public on(
        event: "partialUnregistered",
        callback: (name: string, html: string) => void
    ): void;
    public on(
        event:
            | "renderViewFromFile"
            | "partialRegistered"
            | "partialUnregistered",
        callback: Function
    ): void {
        switch (event) {
            case "renderViewFromFile":
                if (!this.callbackQueue.has(event)) {
                    this.callbackQueue.set(event, new Set());
                }
                this.callbackQueue.get(event)!.add(callback);
                break;
            case "partialRegistered":
            case "partialUnregistered":
                break;
            default:
                throw new Error(`Invalid event "${event}"`);
        }
    }
}

const backend = new Engine({
    layout_directory: path.join(config.app.root, "views/layouts"),
    partial_directory: path.join(config.app.root, "views/partials"),
    helpers: helperBackend,
    identifier: "backend"
});

backend.on(
    "renderViewFromFile",
    (filePath: string, options: Record<string, any>, html: string) => {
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
    }
);

let frontend: Engine;
let helperFrontend = null;

/**
 * intializes or overwrites the global frontend engine variable
 */
function initializeFrontend() {
    const themeActive = core.cache.theme.get("data");
    if (!themeActive) {
        throw "unable to find active theme";
    }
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
        // the helpers marked as shared (and, for a transition, the ones of the backend with a warning),
        // the helpers of the theme on top
        helpers: {
            ...helperFrontendDefault,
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

    // register all partials defined by the user in the frontends engine instance
    for (const item of core.cache.core
        .get<Template>("template")
        ?.filter((item) => item.type === "partial") ?? []) {
        frontend.registerPartial(item.code, item.html ?? "");
    }

    frontend.on("renderViewFromFile", (filePath, options, html) => {
        if (!options?.data?.theme?.path || !options.session?.id) {
            return;
        }
        const cache = core.cache.session.get(options.session.id, "frontend");
        if (!cache) {
            return;
        }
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
}

export {
    Engine,
    backend,
    frontend,
    helperBackend,
    helperFrontend,
    initializeFrontend
};
