import { transform } from "lightningcss";
import { minify } from "terser";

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
