import * as database from "../../database/index.js";
import * as config from "../../../config.js";

import path from "path";

const cache = new Map();

function get(key, clone) {
    try {
        const t0 = performance.now();
        const cacheCore = cache.get(key);
        if (!cacheCore) {
            return null
        }
        const result = clone ? structuredClone(cacheCore) : cacheCore;
        // console.log(`got ${key} from cache core within ${performance.now() - t0} ms`)
        return result
    } catch (error) {
        throw error
    }
}

function getResourceByKey(resource, key, value, clone) {
    try {
        const cacheCore = get(resource, false);
        if (cacheCore === null) {
            throw "cache is null"
        }
        const data = cacheCore.find(function (item) {
            return item[key] === value
        });
        if (!data) {
            throw "item not found in cache"
        };
        return clone ? structuredClone(data) : data
    } catch (error) {
        console.log(error)
        throw error
    }
}

function addToResource(resource, data) {
    try {
        let cacheCore = get(resource, false);
        if (!cacheCore) {
            console.log(`initializing cache for resource ${resource}`)
            cacheCore = [];
        }
        cacheCore.push(data);
        cache.set(resource, cacheCore)
        return true
    } catch (error) {
        throw error
    }
}

function clear() {
    try {
        cache.clear();
        return true
    } catch (error) {
        throw error
    }
}

async function initializeDatabaseAdvisor() {
    try {
        const advisor = await database.advisor.all.get();
        if (advisor) {
            for (const item of advisor) {
                await database.advisor.shared.extend(item);
            }
        }
        cache.delete("advisor");
        cache.set("advisor", advisor);
        return advisor
    } catch (error) {
        throw error
    }
}

async function initializeDatabaseArticle() {
    try {
        const article = await database.article.all.get();
        const fieldArticle = await database.field.all.getByResource("article");
        if (article) {
            for (const item of article) {
                await database.article.shared.extend(item);
                database.field.shared.segmentField("article", item, fieldArticle);
            }
        }
        cache.delete("article");
        cache.set("article", article);
        return article
    } catch (error) {
        throw error
    }
}

async function initializeDatabaseApi() {
    try {
        const api = await database.api.all.get();
        if (api) {
            for (const item of api) {
                await database.api.shared.extend(item)
            }
        }
        cache.delete("api");
        cache.set("api", api);
        return api
    } catch (error) {
        throw error
    }
}

function initializeDatabaseBusiness() {
    return new Promise(async function (resolve, reject) {
        try {
            const business = await database.business.all.get();
            if (business !== null) {
                for (const item of business) {
                    await database.business.shared.extendResource(item)
                }
            }
            cache.delete("business");
            cache.set("business", business);
            resolve();
        } catch (error) {
            reject(error)
        }
    })
}

function initializeDatabaseCart() {
    return new Promise(async function (resolve, reject) {
        try {
            const cart = await database.cart.all.get();
            if (cart !== null) {
                for (const cartItem of cart) {
                    await database.cart.shared.extendResource(cartItem)
                }
            }
            cache.delete("cart");
            cache.set("cart", cart);
            resolve();
        } catch (error) {
            reject(error)
        }
    })
}

async function initializeDatabaseChat() {
    try {
        const chat = await database.chat.all.get();
        if (chat !== null) {
            for (const chatItem of chat) {
                await database.chat.shared.extend(chatItem)
            }
        }
        cache.delete("chat");
        cache.set("chat", chat);
        return chat
    } catch (error) {
        throw error
    }
}

async function initializeDatabaseCookie() {
    try {
        const cookie = await database.cookie.all.get();
        if (cookie !== null) {
            for (const cookieItem of cookie) {
                await database.cookie.shared.extend(cookieItem)
            }
        }
        cache.delete("cookie");
        cache.set("cookie", cookie);
        return cookie
    } catch (error) {
        throw error
    }
}

async function initializeDatabaseCountry() {
    try {
        const country = await database.country.all.get();
        cache.delete("country");
        cache.set("country", country);
        const setting = cache.get("setting");
        const languageAvailable = [];
        for (const uuid of setting.core.language.available) {
            languageAvailable.push(getResourceByKey("country", "uuid", uuid, false))
        }
        setting.core.language.available = languageAvailable;
        return country
    } catch (error) {
        throw error
    }
}

function initializeDatabaseCurrency() {
    return new Promise(async function (resolve, reject) {
        try {
            const currency = await database.currency.all.get();
            cache.delete("currency");
            cache.set("currency", currency);
            resolve();
        } catch (error) {
            reject(error)
        }
    })
}

function initializeDatabaseDivision() {
    return new Promise(async function (resolve, reject) {
        try {
            const division = await database.division.all.get();
            if (division) {
                for (const divisionItem of division) {
                    await database.division.shared.extend(divisionItem)
                }
            }
            cache.delete("division");
            cache.set("division", division);
            resolve();
        } catch (error) {
            reject(error)
        }
    })
}

function initializeDatabaseExtension() {
    return new Promise(async function (resolve, reject) {
        try {
            const extension = await database.extension.all.get();
            if (extension !== null) {
                for (const extensionItem of extension) {
                    await database.extension.shared.extend(extensionItem)
                }
            }
            cache.delete("extension");
            cache.set("extension", extension);
            resolve();
        } catch (error) {
            reject(error)
        }
    })
}

function initializeDatabaseField() {
    return new Promise(async function (resolve, reject) {
        try {
            const databaseField = await database.field.all.get();
            cache.delete("field");
            cache.set("field", databaseField);
            resolve();
        } catch (error) {
            reject(error)
        }
    })
}

function initializeDatabaseFile() {
    return new Promise(async function (resolve, reject) {
        try {
            const databaseFile = await database.file.all.get();
            if (databaseFile !== null) {
                for (const fileItem of databaseFile) {
                    await database.file.shared.extend(fileItem)
                }
            }
            cache.delete("file");
            cache.set("file", databaseFile);
            resolve();
        } catch (error) {
            reject(error)
        }
    })
}

function initializeDatabaseInquiry() {
    return new Promise(async function (resolve, reject) {
        try {
            const databaseInquiry = await database.inquiry.all.get();
            if (databaseInquiry !== null) {
                for (const inquiryItem of databaseInquiry) {
                    await database.inquiry.shared.extend(inquiryItem)
                }
            }
            cache.delete("inquiry");
            cache.set("inquiry", databaseInquiry);
            resolve();
        } catch (error) {
            reject(error)
        }
    })
}

function initializeDatabaseLocale() {
    return new Promise(async function (resolve, reject) {
        try {
            const locale = await database.locale.all.get();
            cache.delete("locale");
            cache.set("locale", locale);
            resolve();
        } catch (error) {
            reject(error)
        }
    })
}

function initializeDatabaseMember() {
    return new Promise(async function (resolve, reject) {
        try {
            const member = await database.member.all.get();
            if (member !== null) {
                for (const memberItem of member) {
                    await database.member.shared.extend(memberItem)
                }
            }
            cache.delete("member");
            cache.set("member", member);
            resolve();
        } catch (error) {
            reject(error)
        }
    })
}

function initializeDatabaseMembership() {
    return new Promise(async function (resolve, reject) {
        try {
            const membership = await database.membership.all.get();
            cache.delete("membership");
            cache.set("membership", membership);
            resolve();
        } catch (error) {
            reject(error)
        }
    })
}

function initializeDatabaseNavigation() {
    return new Promise(async function (resolve, reject) {
        try {
            const navigation = await database.navigation.all.getByType("frontend");
            if (navigation !== null) {
                for (const navigationItem of navigation) {
                    await database.navigation.shared.extend(navigationItem)
                }
            }
            cache.delete("navigation");
            cache.set("navigation", navigation);
            resolve();
        } catch (error) {
            reject(error)
        }
    })
}

async function initializeDatabasePage() {
    try {
        const page = await database.page.all.get();
        if (page) {
            for (const pageItem of page) {
                await database.page.shared.extend(pageItem);
                await database.page.shared.extendWithResource(pageItem);
            }
        }
        cache.delete("page");
        cache.set("page", page);
        return page
    } catch (error) {
        throw error
    }
}

async function initializeDatabasePost() {
    try {
        const post = await database.post.all.get();
        if (post) {
            for (const postItem of post) {
                await database.post.shared.extend(postItem);
                await database.post.shared.extendWithResource(postItem);
            }
        }
        cache.delete("post");
        cache.set("post", post);
        return post
    } catch (error) {
        throw error
    }
}

async function initializeDatabaseSetting() {
    try {
        const settingCoreAccess = await database.setting.core.access.get();
        const settingCoreLink = await database.setting.core.link.get();
        const settingCoreLanguage = await database.setting.core.language.get();
        const settingCoreArticle = await database.setting.core.article.get();
        const settingCoreLinkage = await database.setting.core.linkage.get();
        const settingThemeView = await database.setting.theme.view.get();
        const setting = {
            core: {
                access: settingCoreAccess,
                article: settingCoreArticle,
                language: settingCoreLanguage,
                link: settingCoreLink,
                linkage: settingCoreLinkage
            },
            theme: {
                view: settingThemeView
            }
        }
        cache.delete("setting");
        cache.set("setting", setting);
        return setting
    } catch (error) {
        throw error
    }
}

function initializeDatabaseScript() {
    return new Promise(async function (resolve, reject) {
        try {
            const script = await database.script.all.get();
            if (script) {
                for (const scriptItem of script) {
                    scriptItem.cookie = await database.scriptHasResource.cookie.getCookie(scriptItem.uuid);
                }
            }
            cache.delete("script");
            cache.set("script", script);
            resolve();
        } catch (error) {
            reject(error)
        }
    })
}

function initializeDatabaseRole() {
    return new Promise(async function (resolve, reject) {
        try {
            const role = await database.role.all.get();
            if (role) {
                for (const roleItem of role) {
                    await database.role.shared.extendWithResource(roleItem);
                }
            }
            cache.delete("role");
            cache.set("role", role);
            resolve();
        } catch (error) {
            reject(error)
        }
    })
}

async function initializeDatabaseTag() {
    try {
        const tag = await database.tag.all.get();
        cache.delete("tag");
        cache.set("tag", tag);
        return tag
    } catch (error) {
        throw error
    }
}

function initializeDatabaseTheme() {
    return new Promise(async function (resolve, reject) {
        try {
            const theme = await database.theme.all.get();
            if (theme !== null) {
                for (const themeItem of theme) {
                    await database.theme.shared.extend(themeItem)
                }
            }
            cache.delete("theme");
            cache.set("theme", theme);
            resolve();
        } catch (error) {
            reject(error)
        }
    })
}

async function initalizeDatabaseToken() {
    try {
        const token = await database.token.all.get();
        cache.delete("token");
        cache.set("token", token);
        return token
    } catch (error) {
        throw error
    }
}

async function initializeDatabaseShare() {
    try {
        const share = await database.share.all.get();
        if (share !== null) {
            for (const shareItem of share) {
                await database.share.shared.extend(shareItem);
            }
        }
        cache.delete("share");
        cache.set("share", share);
        return share
    } catch (error) {
        throw error
    }
}

async function initializeDatabaseUser() {
    try {
        const user = await database.user.all.get();
        if (user) {
            for (const userItem of user) {
                await database.user.shared.extend(userItem)
            }
        }
        cache.delete("user");
        cache.set("user", user);
        return user
    } catch (error) {
        throw error
    }
}

async function initializeDatabaseVacancy() {
    try {
        const vacancy = await database.vacancy.all.get();
        if (vacancy) {
            for (const item of vacancy) {
                database.vacancy.shared.extend(item)
            }
        }
        cache.delete("vacancy");
        cache.set("vacancy", vacancy);
        return vacancy
    } catch (error) {
        throw error
    }
}

async function initializeListener(themeData) {
    try {
        const pathDirectory = path.join(config.app.root, `scripts/listener/index.js`);
        const listener = await import(pathDirectory);
        if (!listener.default) {
            throw "listener index.js is missing default export"
        }
        cache.delete("listener");
        cache.set("listener", listener.default);
        return listener.default
    } catch(error) {
        throw error
    }
}

async function initialize() {
    try {
        await initializeListener();
        // setting
        await initializeDatabaseSetting();
        // field
        await initializeDatabaseField();
        // advisor
        await initializeDatabaseAdvisor();
        // article
        await initializeDatabaseArticle();
        // api
        await initializeDatabaseApi();
        // business
        await initializeDatabaseBusiness();
        // cart
        await initializeDatabaseCart();
        // chat
        await initializeDatabaseChat();
        // cookie
        await initializeDatabaseCookie();
        // country
        await initializeDatabaseCountry();
        // currency
        await initializeDatabaseCurrency();
        // division
        await initializeDatabaseDivision();
        // extension
        await initializeDatabaseExtension();
        // file
        await initializeDatabaseFile();
        // inquiry
        await initializeDatabaseInquiry();
        // locale
        await initializeDatabaseLocale();
        // member
        await initializeDatabaseMember();
        // membership
        await initializeDatabaseMembership();
        // navigation
        await initializeDatabaseNavigation();
        // page
        await initializeDatabasePage();
        // post
        await initializeDatabasePost();
        // role
        await initializeDatabaseRole();
        // script
        await initializeDatabaseScript();
        // share
        await initializeDatabaseShare();
        // tag
        await initializeDatabaseTag();
        // theme
        await initializeDatabaseTheme();
        // token
        await initalizeDatabaseToken();
        // user
        await initializeDatabaseUser();
        // vacancy
        await initializeDatabaseVacancy();
        return
    } catch (error) {
        throw error
    }
}

export {
    cache,
    addToResource,
    get,
    getResourceByKey,
    clear,
    initialize,
    initializeDatabaseAdvisor,
    initializeDatabaseApi,
    initializeDatabaseArticle,
    initializeDatabaseBusiness,
    initializeDatabaseCart,
    initializeDatabaseChat,
    initializeDatabaseCookie,
    initializeDatabaseCountry,
    initializeDatabaseCurrency,
    initializeDatabaseDivision,
    initializeDatabaseExtension,
    initializeDatabaseField,
    initializeDatabaseFile,
    initializeDatabaseInquiry,
    initializeDatabaseLocale,
    initializeDatabaseMember,
    initializeDatabaseMembership,
    initializeDatabaseNavigation,
    initializeDatabasePage,
    initializeDatabasePost,
    initializeDatabaseScript,
    initializeDatabaseShare,
    initializeDatabaseSetting,
    initializeDatabaseTag,
    initializeDatabaseTheme,
    initalizeDatabaseToken,
    initializeDatabaseUser,
    initializeDatabaseVacancy,
    initializeListener
}