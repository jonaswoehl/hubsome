import fs from "fs";

/**
 * writes an input into a json file for debugging purposes
 */
export default function (filename: string, content: any): void {
    fs.writeFileSync(
        "debug/" + filename + ".json",
        JSON.stringify(content, null, "\t")
    );
}
