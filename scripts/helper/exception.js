import { Status } from "../shared/status.js"

/**
 * 
 * @param {number} code 
 * @param {string | undefined} message
 * @param {import("@hubsome/types").HelperOptions} options 
 * @throws {Status}
 */
export default function (code, message, options) {
    switch (arguments.length) {
        case 1:
            code = 404;
            message = undefined;
            options = arguments[0];
            break;
        case 2:
            code = 404;
            message = arguments[0];
            options = arguments[1];
            break;
    }
    throw new Status(code, message)
}