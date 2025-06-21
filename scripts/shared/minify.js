import { transform } from "lightningcss";
import { minify } from "terser";

/**
 * 
 * @param {string} css
 * @returns {string} 
 */
function minifyCSS(css) {
    const { code, map } = transform({
        code: Buffer.from(css),
        filename: "test.css",
        minify: true
    });
    return code.toString()
}

/**
 * 
 * @param {string} js 
 * @returns {Promise<string>}
 */
async function minifyJS(js) {
    const { code } = await minify(js);
    return code
}

export { minifyCSS, minifyJS }