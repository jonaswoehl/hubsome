import * as database from "../database/index.js";
import * as shared from "../shared/index.js";
import * as file from "../file/index.js";
import * as route from "../route/index.js";
import NodeCache from "node-cache";
const cacheFrontend = new NodeCache();
const cacheCore = new NodeCache();

function clearCore() {
    return new Promise(function(resolve, reject) {
        try {
            cacheCore.flushAll();
            resolve();
        } catch(error) {
            reject(error)
        }
    })
}

function clearFrontend() {
    return new Promise(function(resolve, reject) {
       try {
            cacheFrontend.flushAll();
            resolve();
        } catch(error) {
            reject(error);
        }
    })
}

function clearFrontendBySession(sessionId) {
    return new Promise(function(resolve, reject) {
        try {
            cacheFrontend.del(sessionId);
            resolve();
        } catch(error) {
            reject(error)
        }
    })
}

function get(sessionId) {
    return new Promise(function(resolve, reject) {
        try {
            const cache = cacheFrontend.get(sessionId);
            if (cache == undefined) {
                throw `no cache for session_id ${sessionId}`
            }
            resolve(cache) 
        } catch(error) {
            reject(error)
        }
    })
}

function initializeDatabaseAdvisor() {
    return new Promise(async function(resolve, reject) {
        try {
            const advisor = await database.advisor.all.get();
            await Promise.all(advisor.map(async function(advisorItem) {
                advisorItem.business = null;
                if (advisorItem.business_uuid !== null) {
                    advisorItem.business = await database.business.data.get(advisorItem.business_uuid)
                }
            }))
            cacheCore.del("advisor");
            cacheCore.set("advisor", advisor);
            resolve();
        } catch(error) {
            reject(error)
        }
    })
}

function initializeDatabaseArticle() {
    return new Promise(async function(resolve, reject) {
        try {
            const article = await database.article.all.get();
            await Promise.all(article.map(async function(articleItem) {
                await database.article.shared.extend(articleItem);
                articleItem.file = await database.articleHasResource.file.getFile(articleItem.uuid);
                if (articleItem.file === null) {
                    articleItem.file = {
                        media: {
                            custom: null
                        }
                    }
                }
                articleItem.file.media = {
                    custom: await database.file.all.getByPathRegex(file.utility.createMediaPathRelative("article", articleItem.uuid, "custom"))
                };
                articleItem.membership = await database.articleHasResource.membership.getMembership(articleItem.uuid);
                articleItem.tag = await database.articleHasResource.tag.getTag(articleItem.uuid);
            }))
            cacheCore.del("article");
            cacheCore.set("article", article);
            resolve();
        } catch(error) {
            reject(error)
        }
    })
}

function initializeDatabaseBusiness() {
    return new Promise(async function(resolve, reject) {
        try {
            const business = await database.business.all.get();
            await Promise.all(business.map(async function(businessItem) {
                await database.business.shared.extend(businessItem);
                businessItem.contact = await database.businessHasResource.contact.getMember(businessItem.uuid);
            }))
            cacheCore.del("business");
            cacheCore.set("business", business);
            resolve();
        } catch(error) {
            reject(error)
        }
    })
}

function initializeDatabaseCollection() {
    return new Promise(async function(resolve, reject) {
        try {
            const collection = await database.setting.core.link.getCollectionAll();
            cacheCore.del("collection");
            cacheCore.set("collection", collection);
            resolve();
        } catch(error) {
            reject(error)
        }
    })
}

function initializeDatabaseCookie() {
    return new Promise(async function(resolve, reject) {
        try {
            const cookie = await database.cookie.all.get();
            await Promise.all(cookie.map(async function(cookieItem) {
                await database.cookie.shared.extend(cookieItem)
            }));
            cacheCore.del("cookie");
            cacheCore.set("cookie", cookie);
            resolve();
        } catch(error) {
            reject(error)
        }
    })
}

function initializeDatabaseCountry() {
    return new Promise(async function(resolve, reject) {
        try {
            const country = await database.country.all.get();
            cacheCore.del("country");
            cacheCore.set("country", country);
            resolve();
        } catch(error) {
            reject(error)
        }
    })
}

function initializeDatabaseFile() {
    return new Promise(async function(resolve, reject) {
        try {
            const databaseFile = await database.file.all.get();
            await Promise.all(databaseFile.map(async function(fileItem) {
                await database.file.shared.extend(fileItem)
            }))
            cacheCore.del("file");
            cacheCore.set("file", databaseFile);
            resolve();
        } catch(error) {
            reject(error)
        }
    })
}

function initializeDatabaseMember() {
    return new Promise(async function(resolve, reject) {
        try {
            const member = await database.member.all.get();
            await Promise.all(member.map(async function(memberItem) {
                await database.member.shared.extend(memberItem)
            }))
            cacheCore.del("member");
            cacheCore.set("member", member);
            resolve();
        } catch(error) {
            reject(error)
        }
    })
}

function initializeDatabaseNavigation() {
    return new Promise(async function(resolve, reject) {
        try {
            const navigation = await database.navigation.all.getByResourceGroup("frontend");
            cacheCore.del("navigation");
            cacheCore.set("navigation", navigation);
            resolve();
        } catch(error) {
            reject(error)
        }
    })
}

function initializeDatabasePage() {
    return new Promise(async function(resolve, reject) {
        try {
            const page = await database.page.all.get();
            await Promise.all(page.map(async function(pageItem) {
                pageItem.division = await database.pageHasResource.division.getDivision(pageItem.uuid);
                pageItem.file = await database.pageHasResource.file.getFile(pageItem.uuid);
                pageItem.membership = await database.pageHasResource.membership.getMembership(pageItem.uuid);
                pageItem.role = await database.pageHasResource.role.getRole(pageItem.uuid);
                pageItem.tag = await database.pageHasResource.tag.getTag(pageItem.uuid);
                pageItem.url = route.site.getUrl(pageItem);
                await database.page.shared.extend(pageItem);
            }))
            cacheCore.del("page");
            cacheCore.set("page", page);
            resolve();
        } catch(error) {
            reject(error)
        }
    })
}

function initializeDatabaseSetting() {
    return new Promise(async function(resolve, reject) {
        try {
            const settingCoreLink = await database.setting.core.link.get();
            const settingCoreLanguageAvailable = await database.setting.core.language.getAvailable();
            const setting = {
                core: {
                    language: settingCoreLanguageAvailable,
                    link: settingCoreLink
                }
            }
            cacheCore.del("setting");
            cacheCore.set("setting", setting);
            resolve();
        } catch(error) {
            reject(error)
        }
    })
}

function initializeDatabaseScript() {
    return new Promise(async function(resolve, reject) {
        try {
            const script = await database.script.all.get();
            await Promise.all(script.map(async function(scriptItem) {
                scriptItem.cookie = await database.scriptHasResource.cookie.getCookie(scriptItem.uuid);
            }))
            cacheCore.del("script");
            cacheCore.set("script", script);
            resolve();
        } catch(error) {
            reject(error)
        }
    })
}

function initializeDatabaseUser() {
    return new Promise(async function(resolve, reject) {
        try {
            const user = await database.user.all.get();
            await Promise.all(user.map(async function(userItem) {
                await database.user.shared.extend(userItem)
            }))
            cacheCore.del("user");
            cacheCore.set("user", user);
            resolve();
        } catch(error) {
            reject(error)
        }
    })
}

function initializeCore() {
    return new Promise(async function(resolve, reject) {
        try {
            // advisor
            await initializeDatabaseAdvisor();
            // article
            await initializeDatabaseArticle();
            // business
            await initializeDatabaseBusiness();
            // collection
            await initializeDatabaseCollection();
            // cookie
            await initializeDatabaseCookie();
            // country
            await initializeDatabaseCountry();
            // file
            await initializeDatabaseFile();
            // member
            await initializeDatabaseMember();
            // navigation
            await initializeDatabaseNavigation();
            // page
            await initializeDatabasePage();
            // setting
            await initializeDatabaseSetting();
            // script
            await initializeDatabaseScript();
            // user
            await initializeDatabaseUser();
            resolve();
        } catch(error) {
            reject(error)
        }
    })
}

export {cacheCore, cacheFrontend, clearCore, clearFrontend, clearFrontendBySession, get, initializeCore, initializeDatabaseAdvisor, initializeDatabaseArticle, initializeDatabaseBusiness, initializeDatabaseCollection, initializeDatabaseCookie, initializeDatabaseCountry, initializeDatabaseFile, initializeDatabaseMember, initializeDatabaseNavigation, initializeDatabasePage, initializeDatabaseScript, initializeDatabaseSetting, initializeDatabaseUser}