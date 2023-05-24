import * as database from "../../database/index.js";
const cache = new Map();

function get(key, clone) {
    try {
        const cacheCore = cache.get(key);
        if (cacheCore === undefined) {
            return null
        } else {
            return clone === undefined || clone === true ? structuredClone(cacheCore) : cacheCore
        }
    } catch(error) {
        throw error
    }
}

function getResourceByKey(resource, key, value, clone) {
    try {
        const cacheCore = get(resource, false);
        if (cacheCore === null) {
            throw "cache is null"
        }
        const index = cacheCore.findIndex(function(item) {
            return item[key] === value
        });
        if (index === -1) {
            throw "item not found in cache"
        }
        return clone ? structuredClone(cacheCore[index]) : cacheCore[index]
    } catch(error) {
        console.log(error)
        throw error
    }
}

function clear() {
    try {
        cache.clear();
        return true
    } catch(error) {
        throw error
    }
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
            cache.delete("advisor");
            cache.set("advisor", advisor);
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
            const fieldArticle = await database.field.all.getByResource("article");
            if (article !== null) {
                await Promise.all(article.map(async function(articleItem) {
                    await database.article.shared.extend(articleItem);
                    database.field.shared.segmentField("article", articleItem, fieldArticle);
                }))                
            }
            cache.delete("article");
            cache.set("article", article);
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
                    await database.business.shared.extendResource(businessItem)
                }))
            }
            cache.delete("business");
            cache.set("business", business);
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
                for (const cartItem of cart) {
                    await database.cart.shared.extendResource(cartItem)
                }              
            }
            cache.delete("cart");
            cache.set("cart", cart);
            resolve();
        } catch(error) {
            reject(error)
        }
    })
}

function initializeDatabaseChat() {
    return new Promise(async function(resolve, reject) {
        try {
            const chat = await database.chat.all.get();
            if (chat !== null) {
                for (const chatItem of chat) {
                    await database.chat.shared.extend(chatItem)
                }              
            }
            cache.delete("chat");
            cache.set("chat", chat);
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
            cache.delete("collection");
            cache.set("collection", collection);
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
            cache.delete("cookie");
            cache.set("cookie", cookie);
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
            cache.delete("country");
            cache.set("country", country);
            resolve();
        } catch(error) {
            reject(error)
        }
    })
}

function initializeDatabaseCurrency() {
    return new Promise(async function(resolve, reject) {
        try {
            const currency = await database.currency.all.get();
            cache.delete("currency");
            cache.set("currency", currency);
            resolve();
        } catch(error) {
            reject(error)
        }
    })
}

function initializeDatabaseDivision() {
    return new Promise(async function(resolve, reject) {
        try {
            const division = await database.division.all.get();
            if (division !== null) {
                for (const divisionItem of division) {
                    await database.division.shared.extend(divisionItem)
                }
            }
            cache.delete("division");
            cache.set("division", division);
            resolve();
        } catch(error) {
            reject(error)
        }
    })
}

function initializeDatabaseExtension() {
    return new Promise(async function(resolve, reject) {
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
        } catch(error) {
            reject(error)
        }
    })
}

function initializeDatabaseField() {
    return new Promise(async function(resolve, reject) {
        try {
            const databaseField = await database.field.all.get();
            cache.delete("field");
            cache.set("field", databaseField);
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
                for (const fileItem of databaseFile) {
                    await database.file.shared.extend(fileItem)
                }            
            }
            cache.delete("file");
            cache.set("file", databaseFile);
            resolve();
        } catch(error) {
            reject(error)
        }
    })
}

function initializeDatabaseInquiry() {
    return new Promise(async function(resolve, reject) {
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
        } catch(error) {
            reject(error)
        }
    })
}

function initializeDatabaseLocale() {
    return new Promise(async function(resolve, reject) {
        try {
            const locale = await database.locale.all.get();
            cache.delete("locale");
            cache.set("locale", locale);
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
                for (const memberItem of member) {
                    await database.member.shared.extend(memberItem)
                }              
            }
            cache.delete("member");
            cache.set("member", member);
            resolve();
        } catch(error) {
            reject(error)
        }
    })
}

function initializeDatabaseMembership() {
    return new Promise(async function(resolve, reject) {
        try {
            const membership = await database.membership.all.get();
            cache.delete("membership");
            cache.set("membership", membership);
            resolve();
        } catch(error) {
            reject(error)
        }
    })
}

function initializeDatabaseNavigation() {
    return new Promise(async function(resolve, reject) {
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
            cache.delete("page");
            cache.set("page", page);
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
            if (post !== null) {
                for (const postItem of post) {
                    await database.post.shared.extend(postItem)
                }
            }
            cache.delete("post");
            cache.set("post", post);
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
            const settingThemeView = await database.setting.theme.view.get();
            const setting = {
                core: {
                    article: settingCoreArticle,
                    language: settingCoreLanguageAvailable,
                    link: settingCoreLink
                },
                theme: {
                    view: settingThemeView
                }
            }
            cache.delete("setting");
            cache.set("setting", setting);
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
            cache.delete("script");
            cache.set("script", script);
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
            cache.delete("role");
            cache.set("role", role);
            resolve();
        } catch(error) {
            reject(error)
        }
    })
}

function initializeDatabaseTheme() {
    return new Promise(async function(resolve, reject) {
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
        } catch(error) {
            reject(error)
        }
    })
}

function initializeDatabaseShare() {
    return new Promise(async function(resolve, reject) {
        try {
            const share = await database.share.all.get();
            if (share !== null) {
                for (const shareItem of share) {
                    await database.share.shared.extend(shareItem);
                }           
            }
            cache.delete("share");
            cache.set("share", share);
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
            cache.delete("user");
            cache.set("user", user);
            resolve();
        } catch(error) {
            reject(error)
        }
    })
}

function initialize() {
    return new Promise(async function(resolve, reject) {
        try {
            // setting
            await initializeDatabaseSetting();
            // field
            await initializeDatabaseField();
            // advisor
            await initializeDatabaseAdvisor();
            // article
            await initializeDatabaseArticle();
            // business
            await initializeDatabaseBusiness();
            // cart
            await initializeDatabaseCart();
            // chat
            await initializeDatabaseChat();
            // collection
            await initializeDatabaseCollection();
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
            // theme
            await initializeDatabaseTheme();
            // user
            await initializeDatabaseUser();
            resolve();
        } catch(error) {
            reject(error)
        }
    })
}

export {cache, get, getResourceByKey, clear, initialize, initializeDatabaseAdvisor, initializeDatabaseArticle, initializeDatabaseBusiness, initializeDatabaseCart, initializeDatabaseChat, initializeDatabaseCollection, initializeDatabaseCookie, initializeDatabaseCountry, initializeDatabaseCurrency, initializeDatabaseDivision, initializeDatabaseExtension, initializeDatabaseField, initializeDatabaseFile, initializeDatabaseInquiry, initializeDatabaseLocale, initializeDatabaseMember, initializeDatabaseMembership, initializeDatabaseNavigation, initializeDatabasePage, initializeDatabasePost, initializeDatabaseScript, initializeDatabaseShare, initializeDatabaseSetting, initializeDatabaseTheme, initializeDatabaseUser}