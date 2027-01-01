import Handlebars, { type TemplateDelegate } from "handlebars";
import path from "path";
import fs from "fs/promises";
import * as puppeteer from "puppeteer";

import * as config from "@src/config.js";
import { minifyAssetCSS, minifyAssetJS } from "@src/scripts/shared/minify.js";
import file from "@src/scripts/file/index.js";

/** the data of a render (`options.data` of a helper) */
export type RenderData = {
    /** the render itself - the same object for everything it renders, also for an async block that comes later */
    engine: {
        identifier?: string | undefined;
        instance: Engine;
        view?: string;
        /** whether a page is rendered, not a part of one or something else (e.g. a mail) */
        document?: boolean;
        /** the css of the file beside the view, minified - null without one */
        css?: string | null;
        /** the js of the file beside the view, minified - null without one */
        js?: string | null;
    };
    partials?: Record<string, { html: string; css?: string | null; js?: string | null }>;
};

/**
 * what is added to an engine from outside, so it need not know it - see `extension/`. each point is optional, several
 * extensions run in their order
 */
export type EngineExtension = {
    /** helpers of every render - given last, so no helper of a theme or of a render replaces them */
    helpers?: Record<string, Function>;
    /** changes the source of a template before it is compiled */
    source?: (source: string) => string;
    /** wraps a compiled partial. `origin`: whether it is a file or was registered at runtime (or given for one render) */
    partial?: (template: TemplateDelegate, partial: { name: string; css: string | null; js: string | null; origin: "file" | "runtime" }) => TemplateDelegate;
    /** changes the html of a rendered page */
    document?: (html: string, data: RenderData) => string;
    /** changes the html a file is made of (`renderToFile`) */
    print?: (html: string) => string;
};

/**
 * the source of a partial in the languages it is translated into
 */
export type PartialLocale = {
    /** the language of a render - null for the one the partial is registered in */
    find: (data: RenderData) => string | null;
    /** the html in a language as it is now - null without one */
    html: (locale: string) => string | null;
};

type RenderOptions = {
    data: RenderData;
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
    /** the css and js of the files beside the views and partials, minified, by their path - `null` for one that is missing */
    asset: Map<string, { source: string | null; code: string | null }>;
};

/**
 * what every template is compiled with: handlebars indents each line of a partial like its tag in the view, also the lines
 * of a value - a text in a textarea would get these spaces, and keep them once it is saved
 */
const compileOptions = { preventIndent: true };

type LayoutCompiledMap = Record<string, TemplateSpecification>;

type ExpressRenderCallback = (error: Error | null, html?: string) => void;

/**
 * renders the views, layouts and partials of a directory with handlebars. what is special to hubsome comes with the
 * extensions it is made with (see `index`)
 */
export class Engine {
    constructor(configuration?: {
        helpers?: Record<string, any>;
        partial_directory?: string;
        layout_directory?: string;
        layout_default?: string;
        view_default?: string;
        cache?: boolean;
        identifier?: string;
        data?: Record<string, any>;
        extension?: EngineExtension[];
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
            extension: [],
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

    private regexExtension = /.hbs$/gm;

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
        },
        asset: new Map()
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
     * the css or js of a view or a partial, minified: the file of the same name beside it, e.g. card/teaser.css and
     * card/teaser.js of card/teaser.hbs - null without one. minified anew only if the file changed. `cache`: whether the
     * file is not even read again, like a compiled view
     */
    private getTemplateAsset = async (filePath: string, type: "css" | "js", cache: boolean = false): Promise<string | null> => {
        const pathAsset = `${path.resolve(filePath).replace(/\.hbs$/, "")}.${type}`;
        const known = this.cache.asset.get(pathAsset);
        if (known && cache) {
            return known.code;
        }
        let source: string | null = null;
        let code: string | null = null;
        try {
            source = await fs.readFile(pathAsset, { encoding: "utf-8" });
            if (known?.source === source) {
                return known.code;
            }
            code = type === "css" ? minifyAssetCSS(source, path.basename(pathAsset)) : await minifyAssetJS(source);
        } catch (error) {
            if ((error as NodeJS.ErrnoException).code !== "ENOENT") {
                console.warn(`unable to read the ${type} of the template ${pathAsset}`, error);
            }
        }
        this.cache.asset.set(pathAsset, { source, code });
        return code;
    };

    /**
     * compiles a view string into a handlebars template
     */
    private compileTemplate = (
        string: string,
        options?: Record<string, any>
    ): TemplateDelegate => {
        const source = this.config.extension.reduce((result, item) => item.source?.(result) ?? result, string);
        return this.handlebars.compile(source, { ...options, ...compileOptions });
    };

    /**
     * compiles a partial - its css and js are up to the extensions
     */
    private compilePartial = (
        name: string,
        html: string,
        css: string | null,
        js: string | null,
        origin: "file" | "runtime",
        locale: PartialLocale | null = null
    ): TemplateDelegate => {
        const template = this.compileTemplate(html);
        return this.config.extension.reduce(
            (template, item) => item.partial?.(template, { name, css, js, origin }) ?? template,
            locale ? this.withPartialLocale(template, locale) : template
        );
    };

    /**
     * a partial in the language of the render. each language is compiled once it is needed, and again once its html
     * changed (a translation edited in the backend)
     */
    private withPartialLocale = (source: TemplateDelegate, locale: PartialLocale): TemplateDelegate => {
        const compiled = new Map<string, { html: string; template: TemplateDelegate }>();
        return (context, options) => {
            const data = (options as { data?: RenderData } | undefined)?.data;
            const target = data ? locale.find(data) : null;
            const html = target ? locale.html(target) : null;
            if (!target || html === null) {
                return source(context, options);
            }
            let known = compiled.get(target);
            if (known?.html !== html) {
                known = { html, template: this.compileTemplate(html) };
                compiled.set(target, known);
            }
            return known!.template(context, options);
        };
    };

    /**
     * a rendered page with what the extensions add to it
     */
    private toDocument = (html: string, renderOptions: RenderOptions): string => {
        return this.config.extension.reduce((result, item) => item.document?.(result, renderOptions.data) ?? result, html);
    };

    /**
     * precompiles a view string into a handlebars template
     */
    private precompileTemplate = (
        string: string,
        options: PrecompileOptions
    ): TemplateSpecification => {
        return this.handlebars.precompile(string, { ...options, ...compileOptions });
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
        Object.assign(renderOptions.helpers, ...this.config.extension.map(item => item.helpers));
        return renderOptions;
    };

    /**
     * extend the renderOptions object with the compiled partials originating from the file system
     * is separated so that the {{render}} helper can get the render options synchronously.
     * `data.partials` holds the source of partials for this render only, by their name - they take the place of the
     * ones of the engine, also of those registered at runtime (e.g. the draft of a partial in the preview of the backend)
     */
    private extendRenderOptionsWithPartials = async (
        renderOptions: RenderOptions
    ): Promise<RenderOptions> => {
        renderOptions.partials = await this.getPartials(renderOptions);
        const own = renderOptions.data.partials;
        if (own) {
            renderOptions.partials = { ...renderOptions.partials };
            for (const name in own) {
                renderOptions.partials[name] = this.compilePartial(name, own[name]!.html, own[name]!.css ?? null, own[name]!.js ?? null, "runtime");
            }
        }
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

        const compileAllPartials = async (): Promise<void> => {
            for (const [key, value] of this.cache.partial.file) {
                this.cache.partial.compiled[key] = this.compilePartial(
                    key,
                    await fs.readFile(value, {
                        encoding: "utf-8"
                    }),
                    await this.getTemplateAsset(value, "css"),
                    await this.getTemplateAsset(value, "js"),
                    "file"
                );
            }
        };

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
            layouts[layout] = this.handlebars.precompile(layouts[layout], compileOptions);
        }
        return layouts;
    };

    /**
     * renders a view provided as a string - with `document` as a page of its own, which gets what the extensions add to one
     */
    public renderString = async (
        string: string,
        context: Record<string, any>,
        options?: Record<string, any>
    ): Promise<string> => {
        const renderOptions = this.getRenderOptions(options, "string");
        await this.extendRenderOptionsWithPartials(renderOptions);
        renderOptions.data.engine.document = Boolean(options?.document);
        const template = this.compileTemplate(string, renderOptions);
        let html = this.renderTemplate(template, context, renderOptions);
        html = await this.extendWithLayout(
            html,
            context,
            options ?? null,
            renderOptions
        );
        return options?.document ? this.toDocument(html, renderOptions) : html;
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
        renderOptions.data.engine.document = true;
        renderOptions.data.engine.view = filePath.replace(regexRoot, "");
        renderOptions.data.engine.css = await this.getTemplateAsset(filePath, "css", options?.cache ?? false);
        renderOptions.data.engine.js = await this.getTemplateAsset(filePath, "js", options?.cache ?? false);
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
        html = this.toDocument(html, renderOptions);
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
     * registers a partial at runtime, with css and js of its own if needed - and its html in other languages (`locale`)
     */
    public registerPartial = (id: string, html?: string, css?: string | null, js?: string | null, locale?: PartialLocale | null) => {
        if (!id) {
            throw "partial needs an id";
        }
        this.handlebars.registerPartial(id, this.compilePartial(id, html ?? "", css ?? null, js ?? null, "runtime", locale ?? null));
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
                const content = this.config.extension.reduce(
                    (result, item) => item.print?.(result) ?? result,
                    await this.renderString(html, options)
                );
                await page.setContent(content, {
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
        extension: EngineExtension[];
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
