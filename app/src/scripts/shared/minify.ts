import { transform } from "lightningcss";
import { minify, type MinifyOptions } from "terser";

export function minifyCSS(css: string): string {
    const { code } = transform({
        code: Buffer.from(css),
        filename: "test.css",
        minify: true
    });
    return code.toString();
}

export async function minifyJS(js: string): Promise<string> {
    const { code } = await minify(js);
    if (!code) {
        throw "error minifying the js";
    }
    return code;
}

/**
 * the stylesheet of a file of the backend or a theme (see scripts/shared/asset-version.ts) - whitespace, comments and safe
 * shortenings only: without `targets`, its syntax stays as it is (nesting, relative colors ...), and what can not be
 * parsed is kept instead of failing the whole file
 */
export function minifyAssetCSS(css: string, filename: string): string {
    const { code } = transform({
        code: Buffer.from(css),
        filename,
        minify: true,
        errorRecovery: true
    });
    return code.toString();
}

/**
 * a script of the backend or a theme is minified without renaming what other code may reach: no names of the top scope
 * (a classic script shares them with the page, e.g. a function called by `onclick`), no properties (e.g. `window.x`,
 * called by `client.execute`) and the names of functions and classes are kept (`.name`). license comments stay
 */
const assetJsOptions: MinifyOptions = {
    module: false,
    toplevel: false,
    compress: {
        keep_fnames: true,
        keep_classnames: true
    },
    mangle: {
        keep_fnames: true,
        keep_classnames: true,
        properties: false
    },
    format: {
        comments: /^!|@license|@preserve/i
    }
};

/** a script of a file of the backend or a theme, see `assetJsOptions` */
export async function minifyAssetJS(js: string): Promise<string> {
    const { code } = await minify(js, assetJsOptions);
    if (code === undefined) {
        throw "error minifying the js";
    }
    return code;
}
