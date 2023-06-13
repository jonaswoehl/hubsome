
import * as pageHasResource from "../page_has_resource/index.js";
import * as setting from "../setting/index.js";
import * as route from "../../route/index.js";
import { minify as minifyJS } from "terser";
import { Configuration, OpenAIApi } from "openai";
import CleanCss from "clean-css";


/*
const configuration = new Configuration({
    apiKey: process.env.OPENAI_API_KEY
})
const openai = new OpenAIApi(configuration);
try {
    const response = await openai.createCompletion({
        model: "text-davinci-003",
        prompt: "Wandel die Stichpunkte in einzelne Sätze um: - ausgezeichneter Rost- und Korrosionsschutz, - wirkungsvolle Verschöleißschutzeigenschaften im Betrieb, - Doppelwirkung: Schmierung und Konservierung",
        max_tokens: 500
    })
    console.log(response.data)
    console.log(response.data.choices[0])
} catch(error) {
    if (error.response) {
        console.log(error.response.status);
        console.log(error.response.data);
      } else {
        console.log(error.message);
      }
}
*/


const database = {
    pageHasResource: pageHasResource,
    setting: setting
}

function extend(pageItem) {
    return new Promise(async function(resolve, reject) {
        try {
            if (pageItem.audience !== null) {
                pageItem.audience = JSON.parse(pageItem.audience)
            }
            resolve(pageItem)
        } catch(error) {
            reject(error)
        }
    })
}

async function extendWithResource(pageItem) {
    try {
        pageItem.division = await database.pageHasResource.division.getDivision(pageItem.uuid);
        pageItem.file = await database.pageHasResource.file.getFile(pageItem.uuid);
        pageItem.membership = await database.pageHasResource.membership.getMembership(pageItem.uuid);
        pageItem.role = await database.pageHasResource.role.getRole(pageItem.uuid);
        pageItem.tag = await database.pageHasResource.tag.getTag(pageItem.uuid);
        pageItem.url = await route.site.getUrl(pageItem);
        try {
            const { code } = await minifyJS(pageItem.js)
            pageItem.js_minified = code ?? null;
        } catch(error) {
            pageItem.js_minified = null;
        }
        try {
            const { styles: minified } = new CleanCss().minify(pageItem.css);
            pageItem.css_minified = minified;
        } catch(error) {
            pageItem.css_minified = null;
        }
        return pageItem
    } catch(error) {
        throw error
    }
}

export {extend, extendWithResource}