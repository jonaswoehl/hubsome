import type { EngineExtension } from "../engine.js";

import Handlebars from "handlebars";

import { getNonceAttribute, nonceHelperName, withNonce } from "@src/scripts/shared/csp.js";

/**
 * the nonce of the request in the script tags of the templates (see `shared/csp`). for an engine that renders pages - one
 * that renders what is kept must not have it: the nonce of the request that saves would stay in the html, and the page
 * leaves a script tag with a nonce as it is
 */
export const nonceExtension: EngineExtension = {
    helpers: {
        [nonceHelperName]: () => new Handlebars.SafeString(getNonceAttribute())
    },
    source: withNonce
};
