import { refreshBrowser, tracePath } from "./navigate-browser.js";
import * as file from "../../file/index.js";

export default async function(target, options, utitlity) {
    try {
        const { client, setTempValue } = utitlity;
        const values = {};
        for (const item of target) {
            values[item.attributes.name] = item.value;
        }
        await refreshBrowser(client, setTempValue, ".file-browser", null, values.path);
        client.execute("toggleBlurElements", false)
    } catch(error) {
        throw error
    }
}