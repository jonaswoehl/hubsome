import type { EditorContent, ExtendableResource, Template, TemplateRaw } from "@types";

import fs from "fs/promises";
import path from "path";
import url from "url";
const currentDirectory = url.fileURLToPath(new URL(".", import.meta.url));

import { extend as sharedExtend } from "@src/scripts/database/shared/data.js";
import shared from "@src/scripts/shared/index.js";

export const typeValid: Template["type"][] = ["view", "layout", "partial"];
export const kindValid: Template["kind"][] = ["document", "email", "page", "post"];

export const extendableResources: ExtendableResource[] = [
    {
        resource: "template",
        code: "parent"
    }
];

export async function extend(templateItem: TemplateRaw): Promise<Template> {
    await sharedExtend(templateItem, "template", extendableResources);
    const { html, css, js } = await shared.convert.compileEditorContent(
        templateItem.content
    );
    templateItem.html = html;
    templateItem.css = css;
    templateItem.js = js;
    try {
        if (!templateItem.js) {
            throw "no js found";
        }
        templateItem.js_minified =
            (await shared.minify.minifyJS(templateItem.js)) ?? null;
    } catch (error) {
        templateItem.js_minified = null;
    }
    try {
        if (!templateItem.css) {
            throw "no css found";
        }
        templateItem.css_minified = shared.minify.minifyCSS(templateItem.css);
    } catch (error) {
        templateItem.css_minified = null;
    }
    templateItem._resource = "template";
    return templateItem as Template;
}

export async function getDefault(
    type: Template["type"],
    kind: Template["kind"],
    code: Template["code"]
): Promise<{
    type: Template["type"];
    kind: Template["kind"];
    code: Template["code"];
    name: Template["name"];
    content: Template["content"];
    parent: null;
    inline_css: Template["inline_css"];
    default: Template["default"];
}> {
    const filePathHTML = path.resolve(
        currentDirectory,
        `./default/${type}/${kind}/${code}.hbs`
    );
    const filePathCSS = path.resolve(
        currentDirectory,
        `./default/${type}/${kind}/${code}.css`
    );
    const filePathJS = path.resolve(
        currentDirectory,
        `./default/${type}/${kind}/${code}.js`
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
            name = "Signin";
            break;
        case "signup":
            name = "Signup";
            break;
        case "password_reset":
            name = "Password reset";
            break;
        case "invoice":
            name = "Invoice";
            break;
        case "member_welcome":
            name = "Welcome";
            break;
        case "member_activated":
            name = "Account activated";
            break;
        case "member_signup_notice":
            name = "Signup notice";
            break;
        case "order_created":
            name = "Order created";
            break;
        case "order_updated":
            name = "Order updated";
            break;
        case "order_cancelled":
            name = "Order cancelled";
            break;
        case "index":
            name = "Index";
            break;
        default:
            throw `${code} is no default template identifier`;
    }
    const content: EditorContent[] = [
        { type: "html", data: html },
        ...(css ? [{ type: "css" as const, data: css }] : []),
        ...(js ? [{ type: "js" as const, data: js }] : [])
    ];
    return {
        type,
        kind,
        code,
        name,
        content,
        parent: null,
        inline_css: false,
        default: true
    };
}
