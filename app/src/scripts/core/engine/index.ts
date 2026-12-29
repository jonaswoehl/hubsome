import type { ResourceUUID, Template } from "@src/types/index.js";

import path from "path";

import * as config from "@src/config.js";
import core from "@src/scripts/core/index.js";
import * as clientPage from "@src/scripts/session/client-page.js";
import { helperBackend, helperFrontendDefault } from "@src/scripts/helper/index.js";
import { Engine, type EngineExtension } from "./engine.js";
import { createEditorCardExtension } from "./extension/editor-card.js";
import { nonceExtension } from "./extension/nonce.js";
import { partialStyleExtension } from "./extension/partial-style.js";

/**
 * the name of a partial of the website made in the backend, by its uuid - null for one that is gone or is of another
 * type or kind (any more)
 */
function findPartial(uuid: ResourceUUID): string | null {
    const template = core.cache.core.get<Template>("template")?.find(item => item.uuid === uuid);
    return template?.type === "partial" && template.kind === "site" ? template.code : null;
}

/** the css of the partials comes before the cards take their marks out of the page */
const extension: EngineExtension[] = [nonceExtension, partialStyleExtension, createEditorCardExtension(findPartial)];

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
        },
        extension
    });

    // register all partials defined by the user in the frontends engine instance
    for (const item of core.cache.core
        .get<Template>("template")
        ?.filter((item) => item.type === "partial") ?? []) {
        // a partial of an email or a document is no part of a page
        const asset = item.kind === "site" ? item._inject : null;
        frontend.registerPartial(item.code, item.html ?? "", asset?.css_minified ?? asset?.css, asset?.js_minified ?? asset?.js);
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
