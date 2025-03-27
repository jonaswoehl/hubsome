import fs from "fs";

/**
 * writes an input into a json file for debugging purposes
 * @param {string} filename
 * @param {*} content
 */
export default function (filename, content) {
    fs.writeFileSync(
        "debug/" + filename + ".json",
        JSON.stringify(content, null, "\t")
    );
}
