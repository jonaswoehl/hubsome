import { Server } from "../database/setting/core/linkage.js";

/**
 * @typedef {object} LinkageFetchOptions
 * @property {import("@hubsome/types").HTTPMethod} method
 * @property {object} headers
 * @property {string} headers.Authorization
 * @property {string} headers.Cookie
 * @property {string} [body]
 */

/**
 * 
 * @param {Server} serverItem 
 * @param {import("@hubsome/types").HTTPMethod} method 
 * @param {object} [body] 
 * @param {object} [cookie] 
 * @returns {LinkageFetchOptions} 
 */
function getFetchOptions(serverItem, method, body, cookie) {
    const options = {
        method,
        headers: {
            "Authorization": `Bearer ${serverItem.token}`,
            "Cookie": cookie ?? ""
        }
    }
    if (body) {
        options.headers["Content-Type"] = "application/json";
        options.body = JSON.stringify(body);
    }
    return options
}

export {
    getFetchOptions
}