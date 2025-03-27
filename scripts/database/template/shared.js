import { extend as sharedExtend } from "../shared/data.js";
import { minify as minifyJS } from "terser";
import CleanCss from "clean-css";
import { promises as fs } from "fs";
import path from "path";
import url from "url";
const currentDirectory = url.fileURLToPath(new URL(".", import.meta.url));

const typeValid = ["view", "layout", "partial"];
const kindValid = ["email", "page", "post"];

/** @type {import("@hubsome/types").ExtendableResource[]} */
const extendableResources = [
    {
        resource: "template",
        code: "parent"
    }
];

/**
 *
 * @param {import("@hubsome/types").Template} templateItem
 * @returns
 */
async function extend(templateItem) {
    await sharedExtend(templateItem, "template", extendableResources);
    try {
        const { code } = await minifyJS(templateItem.js);
        templateItem.js_minified = code ?? null;
    } catch (error) {
        templateItem.js_minified = null;
    }
    try {
        const { styles: minified } = new CleanCss().minify(templateItem.css);
        templateItem.css_minified = minified;
    } catch (error) {
        templateItem.css_minified = null;
    }
    templateItem._resource = "template";
    return templateItem;
}

/**
 *
 * @param {import("@hubsome/types").Template["type"]} type
 * @param {import("@hubsome/types").Template["kind"]} kind
 * @param {import("@hubsome/types").Template["code"]} code
 * @returns {Promise<import("@hubsome/types").Template>}
 */
async function getDefault(type, kind, code) {
    const filePathHTML = path.resolve(
        currentDirectory,
        `./default/${type}/${kind}/${code}.hbs`
    );
    const filePathCSS = path.resolve(
        currentDirectory,
        `./default/${type}}/${kind}/${code}.css`
    );
    const filePathJS = path.resolve(
        currentDirectory,
        `./default/${type}}/${kind}/${code}.js`
    );
    try {
        await fs.access(filePathHTML);
    } catch (error) {
        throw `no file found at ${filePathHTML}`;
    }
    const html =
        (await fs.readFile(filePathHTML, { encoding: "utf-8" })) ?? null;
    let css = null;
    let js = null;
    try {
        css = await fs.readFile(filePathCSS, { encoding: "utf-8" });
    } catch (error) {}
    try {
        js = await fs.readFile(filePathJS, { encoding: "utf-8" });
    } catch (error) {}
    let name;
    switch (code) {
        case "signin":
            name = "Anmeldung";
            break;
        case "signup":
            name = "Registrierung";
            break;
        case "password_reset":
            name = "Passwort zurücksetzen";
            break;
        case "order_created":
            name = "Bestellung erstellt";
            break;
        case "order_updated":
            name = "Bestellung aktualisiert";
            break;
        case "order_cancelled":
            name = "Bestellung storniert";
            break;
    }
    return {
        type,
        kind,
        code,
        name,
        html,
        css,
        js,
        parent: null,
        inline_css: false,
        default: true
    };
}

export { typeValid, kindValid, extend, getDefault, extendableResources };
