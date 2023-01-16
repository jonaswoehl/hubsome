import * as database from "../database/index.js";
import * as shared from "../shared/index.js";
import * as inject from "./inject.js";
import * as file from "../file/index.js";
import * as locale from "../locale/index.js";
import * as route from "../route/index.js";
import * as core from "../core/index.js";
import { cache as cacheCore } from "../core/cache/core.js";
import { cache as cacheSession } from "../core/cache/session.js";

// --------------------
//  @context is the object that will be extended with the member specific data (typically res.locals)
// --------------------
function getMember(memberUuid, context, req, options) {
    return new Promise(async function(resolve, reject) {
        try {
            if (typeof options !== "object") {
                options = null
            }
            context.session = {};
            // ----------
            // member
            // ----------
            context.session.member = null;
            const cacheCoreMember = cacheCore.get("member");
            if (cacheCoreMember !== null) {
                const memberIndex = cacheCoreMember.findIndex(function(memberItem) {
                    return memberItem.uuid === memberUuid
                })
                if (memberIndex !== -1) {
                    context.session.member = cacheCoreMember[memberIndex]
                }
            }
            // ----------
            // membership
            // ----------
            context.session.member.membership = context.session.member.business !== null ? await database.membership.data.get(context.session.member.business.membership_uuid) : null;
            // ----------
            // files
            // ----------
            context.session.member.file = null;
            if (context.session.member.membership !== null && options !== null && "file" in options) {
                if ("all" in options.file && options.file.all == true) {
                    context.session.member.file = await database.fileHasResource.membership.getFile(context.session.member.business.membership_uuid);
                }
                if ("path" in options.file) {
                    let filePath = "/";
                    if (options.file.path !== null) {
                        filePath = options.file.path
                    }
                    context.session.member.file = await database.fileHasResource.membership.getFileByPath(context.session.member.business.membership_uuid, filePath);
                }
            }
            if (context.session.member.file !== null && context.session.member.file.length > 0) {
                await Promise.all(context.session.member.file.map(async function(item) {
                    item.advisor = await database.fileHasResource.advisor.getAdvisor(item.uuid)
                }))
            }
            // ----------
            // posts
            // ----------
            // get only the posts available for the membership
            context.session.member.post = null;
            if (context.session.member.membership !== null) {
                context.session.member.post = await database.postHasResource.membership.getPost(context.session.member.business.membership_uuid);
            }
            // extend the post data
            if (context.session.member.post !== null && context.session.member.post.length > 0) {
                await Promise.all(context.session.member.post.map(async function(item) {
                    item.tag = await database.postHasResource.tag.getTag(item.uuid);
                    item.user = await database.postHasResource.user.getUser(item.uuid);
                }));
            }
            // ----------
            // inquiries
            // ----------
            // get all inquiries linked to the member
            let memberInquiry = null;
            const memberInquiryUuid = await database.inquiryHasResource.member.getInquiryUuid(context.session.member.uuid);
            // make sure there is at least on inquiry to prevent crashes
            if (memberInquiryUuid !== null) {
                memberInquiry = [];
                const inquiry = cacheCore.get("inquiry");
                for (const cacheInquiryItem of inquiry) {
                    if (memberInquiryUuid.includes(cacheInquiryItem.uuid)) {
                        memberInquiry.push(cacheInquiryItem)
                    }
                }
            };
            context.session.member.inquiry = memberInquiry;
            // ----------
            // pages
            // ----------
            context.session.member.page = cacheCore.get("page");
            // ----------
            // posts
            // ----------
            context.session.member.post = cacheCore.get("post");
            // ----------
            // articles
            // ----------
            // get all articles
            const articleAll = await database.article.all.getActive();
            await Promise.all(articleAll.map(async function(articleItem) {
                await database.article.shared.extend(articleItem)
            }))
            // initialize the array that will hold all articles visible for the member
            const memberArticle = [];
            // iterate over all article to see if they have membership restrictions and if they are met by the member
            await Promise.all(articleAll.map(async function(articleItem) {
                // get all memberships linked to the article
                let articleMembership = await database.articleHasResource.membership.getMembership(articleItem.uuid);
                // if the article is not restricted to certain memberships, it can be visible for the member
                if (articleMembership == null) {
                    memberArticle.push(articleItem)
                } else {
                    // if the article has membership restrictions, check if the member meets them
                    if (context.session.member.membership !== null && articleMembership.some(function(membershipItem) {
                        return membershipItem.uuid == context.session.member.business.membership_uuid
                    })) {
                        memberArticle.push(articleItem)
                    }
                }
            }))
            // make the filtered articles available for the member
            context.session.member.article = memberArticle;
            await Promise.all(context.session.member.article.map(async function(item) {
                const regex = file.utility.createMediaPathRelative("article", item.uuid, "custom").replaceAll("\/", "\\/");
                item.file = {
                    media: {
                        custom: await database.file.all.getByPathRegex(file.utility.createMediaPathRelative("article", item.uuid, "custom"))
                    }
                }
            }))
            // get all article groups
            const articleGroup = await database.setting.core.article.getGroupAll({
                extend: {
                    article: true
                }
            })
            if (articleGroup !== null) {
                // iterate over the article groups and only keep the articles that where previously marked as available for the member
                for (const articleGroupItem of articleGroup) {
                    if (articleGroupItem.article !== null && articleGroupItem.article.length > 0) {
                        articleGroupItem.article = articleGroupItem.article.filter(function(item) {
                            return memberArticle.some(function(memberArticleItem) {
                                return memberArticleItem.uuid == item.uuid
                            })
                        })
                    }                    
                }                 
            }
   
            // make the filtered article groups available for the member
            context.session.member.article_group = articleGroup;          
            // ----------
            // cart
            // ----------
            context.session.member.cart = null;
            const cacheCoreCart = cacheCore.get("cart");
            const cacheCoreCartIndex = cacheCoreCart.findIndex(function(cartItem) {
                return cartItem.resource == "member" && cartItem.resource_uuid == context.session.member.uuid
            })
            if (cacheCoreCartIndex !== -1) {
                context.session.member.cart = cacheCoreCart[cacheCoreCartIndex]
            }
            // ----------
            // chat
            // ----------
            context.session.member.chat = null;
            const cacheCoreChat = cacheCore.get("chat");
            if (cacheCoreChat !== null) {
                context.session.member.chat = cacheCoreChat.filter(function(item) {
                    return item.resource === "member" && item.resource_uuid === context.session.member.uuid
                })
            }
            resolve(context)
        } catch (error) {
            reject(error)
        }
    })
}

// --------------------
//  @context is the object that will be extended with the member specific data (typically res.locals)
// --------------------
function getAdvisor(advisorUuid, context, req, options) {
    return new Promise(async function(resolve, reject) {
        try {
            context.session = {};
            context.session.advisor = await database.advisor.data.get(advisorUuid);
            // context.session.advisor.business = await database.businessHasResource.advisor.getBusiness(context.session.advisor.uuid);
            context.session.advisor.business = await database.business.data.get(context.session.advisor.business_uuid);
            // ----------
            // inquiries
            // ----------
            context.session.advisor.inquiry = await database.inquiryHasResource.advisor.getInquiry(context.session.advisor.uuid);
            // ----------
            // articles
            // ----------
            const articleAll = await database.article.all.get();
            await Promise.all(articleAll.map(async function(articleItem) {
                await database.article.shared.extend(articleItem)
            }))
            context.session.advisor.article = articleAll;
            context.session.advisor.article_group = await database.setting.core.article.getGroupAll({
              extend: {
                article: true
              }
            })
            const pageAll = cacheCore.get("page");
            context.session.advisor.page = pageAll;
            context.page = pageAll;
            context.session.advisor.post = await database.post.all.get();
            resolve(context)
        } catch(error) {
            reject(error)
        }
    })
}

class PublicInjectInit {
    constructor() {
        this.header = null;
        this.footer = null;
    }
}

// --------------------
//  @context is the object that will be extended with the member specific data (typically res.locals)
// --------------------
function getPublic(context, req, res) {
    return new Promise(async function(resolve, reject) {
        try {
            // get the business that runs the plattform and write it to the session for displaying purpose
            const coreBusinessUuid = await database.setting.core.brand.getBusiness();
            const settingCoreLink = await database.setting.core.link.get();
            context.brand = {
                business: await database.business.data.get(coreBusinessUuid),
                social: await database.setting.core.social.get()
            }
            const coreCacheNavigation = cacheCore.get("navigation");
            if (coreCacheNavigation !== null) {
                for (const navigationItem of coreCacheNavigation) {
                    if (navigationItem.section !== null) {
                        for (const sectionItem of navigationItem.section) {
                            if (sectionItem.item !== null) {
                                await Promise.all(sectionItem.item.map(async function(resourceItem, index) {
                                    const cacheCorePage = cacheCore.get("page");
                                    const cacheCorePageIndex = cacheCorePage.findIndex(function(pageItem) {
                                        return pageItem.uuid == resourceItem.uuid
                                    })
                                    if (cacheCorePageIndex !== -1) {
                                        resourceItem = {...resourceItem, ...cacheCorePage[cacheCorePageIndex]}
                                    }
                                    resourceItem.url = route.site.getUrl(resourceItem, res.locals.connection.request.locale);
                                    try {
                                        await locale.localize.resource(cacheItem, "page", res.locals.connection.request.locale)
                                    } catch(error) {}
                                    sectionItem.item[index] = resourceItem
                                }))                                
                            }                            
                        }                     
                    }                    
                }
            }
            context.navigation = coreCacheNavigation;
            // get the active theme to retreive its config for the frontend
            const themeActive = await database.theme.data.getActive();
            const themeConfigCustom = themeActive !== null ? await database.theme.data.getConfigCustom(themeActive.uuid) : null;
            context.theme = {
                setting: {
                    custom: themeConfigCustom
                }
            }
            context.site = {
                name: settingCoreLink.root.name,
                url: {
                    root: settingCoreLink.root
                }
            }
            context.inject = new PublicInjectInit();
            context.inject.header = `
                ${await inject.getHeader()}
            `;
            context.inject.footer = `
                ${await inject.getFooter()}
            `
            // ----------
            // advisor
            // ----------
            context.advisor = cacheCore.get("advisor");
            // ----------
            // business
            // ----------
            context.business = cacheCore.get("business");
            // ----------
            // country
            // ----------
            context.country = cacheCore.get("country");
            // ----------
            // cookie
            // ----------
            const cookie = cacheCore.get("cookie");
            context.cookie = cookie !== undefined && cookie !== null ? database.cookie.shared.groupByType(cookie) : null;
            if (context.cookie !== null) {
                context.cookie.all = cookie;
            }
            // ----------
            // file
            // ----------
            const file = cacheCore.get("file");
            context.file = null;
            if (file !== null) {
                context.file = [];
                for (const fileItem of file) {
                    if (fileItem.kind === "file") {
                        context.file.push(fileItem)
                    }
                }
            }
            // ----------
            // member
            // ----------
            context.member = core.cache.core.get("member");
            // ----------
            // pages
            // ----------
            context.page = null;
            const page = cacheCore.get("page");
            if (page !== null) {
                const pagePublic = page.filter(function(pageItem) {
                    return pageItem.published == true && pageItem.restricted == false
                });
                context.page = pagePublic;                
            }
            // ----------
            // posts
            // ----------
            context.post = null;
            const post = cacheCore.get("post");
            if (post !== null) {
                const postPublic = post.filter(function(postItem) {
                    return postItem.published == true && postItem.restricted == false
                });
                context.post = postPublic;                
            }
            // ----------
            // articles
            // ----------
            // get all articles
            context.article = null;
            context.article_group = null;
            const article = cacheCore.get("article");
            if (article !== null) {
                const articlePublic = article.filter(function(articleItem) {
                    return articleItem.active == true && articleItem.membership == null
                })
                context.article = articlePublic;
                // get all article groups
                const articleGroup = await database.setting.core.article.getGroupAll({
                    extend: {
                        article: true
                    }
                })
                if (articleGroup !== null) {
                    // iterate over the article groups and only keep the articles that where previously marked as available for the member
                    for (const articleGroupItem of articleGroup) {
                        if (articleGroupItem.article !== null && articleGroupItem.article.length > 0) {
                            articleGroupItem.article = articleGroupItem.article.filter(function(item) {
                                return articlePublic.some(function(publicArticleItem) {
                                    return publicArticleItem.uuid == item.uuid
                                })
                            })
                        }                        
                    }
                }
                // make the filtered article groups available for the member
                context.article_group = articleGroup;
            }
            // ----------
            // properties
            // ----------
            context.setting = cacheCore.get("setting");
            resolve(context)
        } catch(error) {
            reject(error)
        }
    })
}

class ContextRequestInformationConnectionInit {
    constructor() {
        this.request = {
            original_url: null,
            base_url: null,
            path: null,
            query: null,
            locale: null
        }
    }
}

function getRequestInformation(context, req, res) {
    return new Promise(async function(resolve, reject) {
        try {
            context.connection.request.original_url = req.originalUrl;
            context.connection.request.base_url = req.baseUrl;
            context.connection.request.path = req.path;
            context.connection.request.query = req.query;
            context.connection.request.locale = res !== undefined ? res.locals.connection.request.locale : null;

            context.site.url.path = req.path;
            context.site.url.base = req.baseUrl;

            const resource = ["advisor", "member"];
            let sessionResource = null;
            resource.forEach(function(resourceItem) {
                if (resourceItem in req.session && "session" in context && resourceItem in context.session) {
                    sessionResource = {
                        resource: resourceItem,
                        uuid: req.session[resourceItem].uuid
                    }
                }
            })
            // ----------
            // files
            // ----------
            if ("path" in req.query) {
                const filePath = "path" in req.query && req.query.path !== "" ? req.query.path : "/";
                await Promise.all(resource.map(async function(resourceItem) {
                    if (resourceItem in req.session && "session" in context && resourceItem in context.session) {
                        switch (resourceItem) {
                            case "advisor":
                                context.session.advisor.file = await database.file.all.getByPath(filePath);
                                if (context.session.advisor.file !== null && context.session.advisor.file.length > 0) {
                                    await Promise.all(context.session.advisor.file.map(async function(item) {
                                      item.advisor = await database.fileHasResource.advisor.getAdvisor(item.uuid)
                                    }))
                                  }
                                break;
                            case "member":
                                context.session.member.file = null;
                                if (context.session.member.business !== null && context.session.member.business.membership_uuid !== null) {
                                    context.session.member.file = await database.fileHasResource.membership.getFileByPath(context.session.member.business.membership_uuid, filePath);
                                }
                                if (context.session.member.file !== null && context.session.member.file.length > 0) {
                                    await Promise.all(context.session.member.file.map(async function(item) {
                                        item.advisor = await database.fileHasResource.advisor.getAdvisor(item.uuid)
                                    }))
                                }
                                break;
                        }
                    }
                }))
            } else {
                resource.forEach(function(resourceItem) {
                    if (resourceItem in context.session) {
                        context.session[resourceItem].file = null;
                    }
                })
            }
            // ----------
            // resource config
            // ----------
            await Promise.all(resource.map(async function(resourceItem) {
                if ("session" in context && resourceItem in context.session) {
                    context.session[resourceItem].config = await database[resourceItem].config.get(context.session[resourceItem].uuid);
                }
            }))
            // // ----------
            // cookie consent
            // ----------
            if ("cookie_consent" in req.session === false) {
                // set the essential cookies as accepted by default
                req.session.cookie_consent = {
                    submit: false,
                    consent: null
                }
                const cookie = cacheCore.get("cookie");
                const cookieEssential = cookie !== null ? cookie.filter(function(cookieItem) {
                    return cookieItem.type === "essential"
                }) : null;
                // write the essential cookies as consented into the session
                if (cookieEssential !== null) {
                    req.session.cookie_consent.consent = cookieEssential.map(function(cookieItem) {
                        return cookieItem.uuid
                    })
                }
            }
            // write the currently accepted cookies to res.locals
            context.session.cookie_consent = req.session.cookie_consent;
            // ----------
            // scripts depending on cookie consent
            // ----------
            const scriptCache = cacheCore.get("script");
            context.session.script = null;
            if (scriptCache !== null) {
                context.session.script = [...scriptCache].filter(function(scriptItem) {
                    try {
                        if (scriptItem.cookie !== null) {
                            scriptItem.cookie.forEach(function(cookieItem) {
                                if (context.session.cookie_consent.consent.includes(cookieItem.uuid) === false) {
                                    throw "cookie permission missing"
                                }
                            })
                        }
                        return true
                    } catch(error) {
                        return false
                    }
                });      
            }
            resolve(context)
        } catch(error) {
            reject(error)
        }
    })
}

export {getMember, getAdvisor, getPublic, getRequestInformation, ContextRequestInformationConnectionInit}