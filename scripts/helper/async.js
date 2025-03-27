import { addSessionCallback } from "../socket/connection.js";
import { getAsyncTag } from "./shared.js";
import * as shared from "../shared/index.js";
import Handlebars from "handlebars";

/**
 *
 * @param {import("@hubsome/types").HelperOptions} options
 * @returns {string}
 */
export default function (options) {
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
