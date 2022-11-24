import * as database from "../database/index.js";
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
            if (advisor !== null) {
                await Promise.all(advisor.map(async function(advisorItem) {
                    advisorItem.business = null;
                    if (advisorItem.business_uuid !== null) {
                        advisorItem.business = await database.business.data.get(advisorItem.business_uuid)
                    }
                }))                
            }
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
            if (article !== null) {
                await Promise.all(article.map(async function(articleItem) {
                    await database.article.shared.extend(articleItem);
                    await database.article.shared.extendWithResource(articleItem);
                }))                
            }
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
            if (business !== null) {
                await Promise.all(business.map(async function(businessItem) {
                    await database.business.shared.extendResource(businessItem);
                }))                
            }
            cacheCore.del("business");
            cacheCore.set("business", business);
            resolve();
        } catch(error) {
            reject(error)
        }
    })
}

function initializeDatabaseCart() {
    return new Promise(async function(resolve, reject) {
        try {
            const cart = await database.cart.all.get();
            if (cart !== null) {
                await Promise.all(cart.map(async function(cartItem) {
                    await database.cart.shared.extendResource(cartItem)
                }))                
            }
            cacheCore.del("cart");
            cacheCore.set("cart", cart);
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
            if (cookie !== null) {
                await Promise.all(cookie.map(async function(cookieItem) {
                    await database.cookie.shared.extend(cookieItem)
                }));                
            }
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
            if (databaseFile !== null) {
                await Promise.all(databaseFile.map(async function(fileItem) {
                    await database.file.shared.extend(fileItem)
                }))                
            }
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
            if (member !== null) {
                await Promise.all(member.map(async function(memberItem) {
                    await database.member.shared.extend(memberItem)
                }))                
            }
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
            if (navigation !== null) {
                await Promise.all(navigation.map(async function(navigationItem) {
                    await database.navigation.shared.extendNavigaion(navigationItem)
                }))                
            }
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
            if (page !== null) {
                await Promise.all(page.map(async function(pageItem) {
                    await database.page.shared.extend(pageItem);
                    await database.page.shared.extendWithResource(pageItem);
                }))                
            }
            cacheCore.del("page");
            cacheCore.set("page", page);
            resolve();
        } catch(error) {
            reject(error)
        }
    })
}

function initializeDatabasePost() {
    return new Promise(async function(resolve, reject) {
        try {
            const post = await database.post.all.get();
            cacheCore.del("post");
            cacheCore.set("post", post);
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
            const settingCoreArticle = await database.setting.core.article.get();
            const setting = {
                core: {
                    article: settingCoreArticle,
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
            if (script !== null) {
                await Promise.all(script.map(async function(scriptItem) {
                    scriptItem.cookie = await database.scriptHasResource.cookie.getCookie(scriptItem.uuid);
                }))                
            }
            cacheCore.del("script");
            cacheCore.set("script", script);
            resolve();
        } catch(error) {
            reject(error)
        }
    })
}

function initializeDatabaseRole() {
    return new Promise(async function(resolve, reject) {
        try {
            const role = await database.role.all.get();
            if (role !== null) {
                await Promise.all(role.map(async function(roleItem) {
                    await database.role.shared.extendWithResource(roleItem);
                }))                
            }
            cacheCore.del("role");
            cacheCore.set("role", role);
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
            if (user !== null) {
                await Promise.all(user.map(async function(userItem) {
                    await database.user.shared.extend(userItem)
                }))                
            }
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
            // cart
            await initializeDatabaseCart();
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
            // post
            await initializeDatabasePost();
            // role
            await initializeDatabaseRole();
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

export {cacheCore, cacheFrontend, clearCore, clearFrontend, clearFrontendBySession, get, initializeCore, initializeDatabaseAdvisor, initializeDatabaseArticle, initializeDatabaseBusiness, initializeDatabaseCollection, initializeDatabaseCookie, initializeDatabaseCountry, initializeDatabaseFile, initializeDatabaseMember, initializeDatabaseNavigation, initializeDatabasePage, initializeDatabasePost, initializeDatabaseScript, initializeDatabaseSetting, initializeDatabaseUser}