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
 * the stylesheet of a file of the backend or a theme - whitespace, comments and safe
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
 * (a classic script shares them with the page, e.g. a function called by `onclick`; a module keeps them as well), no
 * properties (e.g. `window.x`, called by `client.execute`) and the names of functions and classes are kept (`.name`).
 * license comments stay. `module` parses the script as a module (strict, `await` at the top level) - compress and mangle
 * get `module: false`, so it does not switch on the renaming of top-level names. built anew per call: terser writes into the options
 */
function getAssetJsOptions(module: boolean): MinifyOptions {
    return {
        module,
        toplevel: false,
        compress: {
            module: false,
            toplevel: false,
            keep_fnames: true,
            keep_classnames: true
        },
        mangle: {
            module: false,
            toplevel: false,
            keep_fnames: true,
            keep_classnames: true,
            properties: false
        },
        format: {
            comments: /^!|@license|@preserve/i
        }
    };
}

/**
 * a script of a file of the backend or a theme, see `getAssetJsOptions` - parsed as a classic script first, and as a
 * module only if that fails (e.g. for `await` at the top level)
 */
export async function minifyAssetJS(js: string): Promise<string> {
    let result;
    try {
        result = await minify(js, getAssetJsOptions(false));
    } catch (error) {
        try {
            result = await minify(js, getAssetJsOptions(true));
        } catch {
            throw error;
        }
    }
    if (result.code === undefined) {
        throw "error minifying the js";
    }
    return result.code;
}
