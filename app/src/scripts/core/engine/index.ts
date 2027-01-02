import type { ResourceUUID, Template } from "@src/types/index.js";

import path from "path";

import * as config from "@src/config.js";
import core from "@src/scripts/core/index.js";
import * as clientPage from "@src/scripts/session/client-page.js";
import { helperBackend, helperFrontendDefault } from "@src/scripts/helper/index.js";
import { getDefault, isLocaleSupported } from "@src/scripts/locale/request.js";
import { Engine, type EngineExtension, type PartialLocale, type RenderData } from "./engine.js";
import { createEditorCardExtension } from "./extension/editor-card.js";
import { nonceExtension } from "./extension/nonce.js";
import { partialStyleExtension } from "./extension/partial-style.js";
import { templateScriptExtension } from "./extension/template-script.js";

/**
 * the name of a partial of the website made in the backend, by its uuid - null for one that is gone or is of another
 * type or kind (any more)
 */
function findPartial(uuid: ResourceUUID): string | null {
    const template = core.cache.core.get<Template>("template")?.find(item => item.uuid === uuid);
    return template?.type === "partial" && template.kind === "site" ? template.code : null;
}

/**
 * the translations of a partial made in the backend, by its uuid: looked up with every render, so a translation that is
 * changed is shown right away. a partial without them (yet) is shown in the default language
 */
export function createPartialLocale(uuid: ResourceUUID): PartialLocale {
    return {
        find(data: RenderData): string | null {
            const locale = (data as { root?: { connection?: { request?: { locale?: string } } } }).root?.connection?.request?.locale;
            return locale && locale !== getDefault() && isLocaleSupported(locale) ? locale : null;
        },
        html(locale: string): string | null {
            return core.cache.core.get<Template>("template", locale)?.find(item => item.uuid === uuid)?.html ?? null;
        }
    };
}

/** the css of the partials and the js of the view come before the cards take their marks and places out of the page */
const extension: EngineExtension[] = [
    nonceExtension,
    partialStyleExtension,
    templateScriptExtension,
    createEditorCardExtension(findPartial)
];

const backend = new Engine({
    layout_directory: path.join(config.app.root, "views/layouts"),
    partial_directory: path.join(config.app.root, "views/partials"),
    helpers: helperBackend,
    identifier: "backend",
    extension
});

backend.on(
    "renderViewFromFile",
    (filePath: string, options: Record<string, any>, html: string) => {
        const page = clientPage.get(options.connection?.client_uuid, options.session.id);
        const regex = new RegExp(
            `^${path.join(config.app.root, config.app.view.path ?? "", config.app.view.directory)}/|\.hbs$`,
            "gm"
        );
        if (!page) {
            return;
        }
        page.view = filePath.replaceAll(regex, "");
        page.layout =
            options.layout !== undefined
                ? options.layout
                : backend.config.layout_default;
    }
);

let frontend: Engine;
let helperFrontend = null;

/** the names of the partials made in the backend, which the current frontend engine was given */
const partialTemplate = new Set<string>();

/**
 * intializes or overwrites the global frontend engine variable - a new engine takes the partials over that the extensions
 * registered (`utility.engine.registerPartial`), as they do so once, in their `init`
 */
function initializeFrontend() {
    const themeActive = core.cache.theme.get("data");
    if (!themeActive) {
        throw "unable to find active theme";
    }
    helperFrontend = core.cache.theme.get("helper");
    const partialExtension = Object.entries((frontend as Engine | undefined)?.handlebars.partials ?? {})
        .filter(([name]) => !partialTemplate.has(name));
    partialTemplate.clear();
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
        },
        extension
    });

    for (const [name, template] of partialExtension) {
        frontend.handlebars.registerPartial(name, template);
    }
    // register all partials defined by the user in the frontends engine instance
    for (const item of core.cache.core
        .get<Template>("template")
        ?.filter((item) => item.type === "partial") ?? []) {
        // a partial of an email or a document is no part of a page
        const asset = item.kind === "site" ? item._inject : null;
        partialTemplate.add(item.code);
        frontend.registerPartial(item.code, item.html ?? "", asset?.css_minified ?? asset?.css, asset?.js_minified ?? asset?.js, createPartialLocale(item.uuid));
    }

    frontend.on("renderViewFromFile", (filePath, options, html) => {
        if (!options?.data?.theme?.path || !options.session?.id) {
            return;
        }
        const page = clientPage.get(options.connection?.client_uuid, options.session.id);
        if (!page) {
            return;
        }
        const regex = new RegExp(
            `${options.data.theme.path}/extensions/`,
            "gm"
        );
        if (regex.test(filePath)) {
            page.layout = frontend.config.layout_default;
            return;
        }
        page.layout =
            options.layout !== undefined
                ? options.layout
                : frontend.config.layout_default;
    });
}

export {
    Engine,
    backend,
    extension,
    frontend,
    helperBackend,
    helperFrontend,
    initializeFrontend
};
