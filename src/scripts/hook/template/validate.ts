import type { Template } from "@src/types/index.js";

import core from "@src/scripts/core/index.js";
import shared from "@src/scripts/shared/index.js";
import session from "@src/scripts/session/index.js";

/**
 *
 * @param {import("@hubsome/types").Template} templateData
 */
export default async function (templateData: Template): Promise<void> {
    switch (templateData.code) {
        case "signin": {
            if (!templateData.html) {
                throw "template has no content";
            }
            const testToken = shared.token.create(20);
            const rendered = await core.engine.backend.renderString(
                templateData.html,
                {
                    signin: {
                        url: session.signinUrl.create(testToken),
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
