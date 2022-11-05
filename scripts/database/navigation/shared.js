// --------------------------------------------------
// needs to be defined as object in order to be able to call the scripts the same way as inside the routes
// e.g. database
// --------------------------------------------------
import * as page from "../page/index.js";
import * as post from "../post/index.js";
import * as locale from "../../locale/index.js";
import * as shared from "../../shared/index.js";
const database = {
  page: page,
  post: post
}

function extendNavigaion(navigationItem) {
    return new Promise(async function(resolve, reject) {
        try {
        if (navigationItem.section !== null) {
            navigationItem.section = JSON.parse(navigationItem.section);
            if (navigationItem.section.length > 0) {
                await Promise.all(navigationItem.section.map(async function(sectionItem) {
                    await extendSection(sectionItem);
                }))
            }
        }
        resolve(navigationItem)
        } catch(error) {
            reject(error)
        }
    })
}
let counter = 0;

function extendSection(sectionData) {
    return new Promise(async function(resolve, reject) {
        try {
            if (sectionData.subsection == true) {
                // has a subsection assigned
                if (sectionData.resource.length > 0) {
                    await Promise.all(sectionData.resource.map(async function(subsectionItem, index) {
                        const pageData = await database[subsectionItem.group].data.get(subsectionItem.uuid);
                        if (pageData !== null) {
                            try {
                                await locale.localize.resource(pageData, "page");
                            } catch(error) {}
                            sectionData.resource[index] = {...subsectionItem, ...pageData};        
                        }
                        shared.debug("subsection extended", subsectionItem)
                    }))
                } else {
                    sectionData.resource = null;
                }
            } else {
                // is a singular item
                if (sectionData.resource[0].uuid !== null) {
                    const pageData = await database[sectionData.resource[0].group].data.get(sectionData.resource[0].uuid);
                    if (pageData !== null) {
                        try {
                            await locale.localize.resource(pageData, "page");
                        } catch(error) {}
                        sectionData.resource[0] = {...sectionData.resource[0], ...pageData};
                    }
                } else {
                    // overwrite the array as null so the multi select does not detect is as item
                    sectionData.resource = null;
                }
            }
            shared.debug("navigation section extended " + counter, sectionData)
            counter++
            resolve();
        } catch(error) {
            reject(error)
        }
    })
  }

  export {extendNavigaion, extendSection}