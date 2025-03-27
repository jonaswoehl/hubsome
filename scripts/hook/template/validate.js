import { create } from "../../shared/token.js";
import * as engine from "../../core/engine/index.js";
import { create as createSigninURL } from "../../session/signinUrl.js";

/**
 *
 * @param {import("@hubsome/types").Template} templateData
 */
export default async function (templateData) {
    switch (templateData.code) {
        case "signin": {
            const testToken = create(20);
            const rendered = await engine.backend.renderString(
                templateData.html,
                {
                    signin: {
                        url: createSigninURL(testToken),
                        token: testToken
                    }
                },
                { layout: false }
            );
            if (!rendered.includes(testToken)) {
                throw `signin token not part of rendered template`;
            }
            break;
        }
    }
}
