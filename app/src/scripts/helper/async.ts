import type { HelperScope } from "@types";
import type { HelperOptions } from "@types";

import Handlebars from "handlebars";

import { addSessionCallback } from "@src/scripts/socket/connection.js";
import { getAsyncTag } from "@src/scripts/helper/shared.js";
import shared from "@src/scripts/shared/index.js";

export const scope: HelperScope = "shared";

export default function (this: any, options: HelperOptions): string {
    try {
        const uuid = shared.uuid.create();
        try {
            addSessionCallback(
                options.data.root.session.id,
                uuid,
                options.fn(this),
                "@hubsome/client/render-async"
            );
        } catch (error) {
            throw error;
        }
        if (options.data) {
            const data = Handlebars.createFrame(options.data);
            data.loading = true;
            options.data = data;
        }
        const tag = getAsyncTag(options.hash);
        const body = options.fn(this, options);
        return `<${tag} data-async-uuid="${uuid}">${body}</${tag}>`;
    } catch (error) {
        if (options.data) {
            const data = Handlebars.createFrame(options.data);
            data.loading = false;
            data.error = error;
            options.data = data;
        }
        return options.fn(this, options);
    }
}
