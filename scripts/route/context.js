import * as database from "../database/index.js";
import * as shared from "../shared/index.js";
import * as inject from "./inject.js";
import * as file from "../file/index.js";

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
            context.session.member = await database.member.data.get(memberUuid);
            context.session.member.business = await database.business.data.get(context.session.member.business_uuid);
            context.session.member.advisor = await database.businessHasResource.advisor.getAdvisor(context.session.member.business_uuid);
            if (context.session.member.advisor !== null && context.session.member.advisor.length > 0) {
                await Promise.all(context.session.member.advisor.map(async function(item) {
                    item.business = await database.business.data.get(item.business_uuid)
                }))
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
            let memberInquiry = await database.inquiryHasResource.member.getInquiry(context.session.member.uuid);
            // make sure there is at least on inquiry to prevent crashes
            if (memberInquiry !== null && memberInquiry.length > 0) {
                // iterate over all the inquiries
                await Promise.all(memberInquiry.map(async function(item) {
                    // extend each conversation item
                    await Promise.all(item.conversation.map(async function(conversationItem) {
                        conversationItem.sender.data = await database[conversationItem.sender.resource].data.get(conversationItem.sender.uuid)
                    }));
                    // get the advisors linked to the inquiry item
                    item.advisor = await database.inquiryHasResource.advisor.getAdvisor({
                    inquiry_uuid: item.uuid
                    });
                }))
            };
            context.session.member.inquiry = memberInquiry;
            // ----------
            // pages
            // ----------
            context.session.member.page = await database.page.all.get(context.connection.request.locale);
            // ----------
            // articles
            // ----------
            // get all articles
            let articleAll = await database.article.all.getActive();
            // initialize the array that will hold all articles visible for the member
            let memberArticle = [];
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
            let articleGroup = await database.setting.core.article.getGroupAll({
                extend: {
                    article: true
                }
            })
            // iterate over the article groups and only keep the articles that where previously marked as available for the member
            articleGroup.forEach(function(articleGroupItem) {
                if (articleGroupItem.article !== null && articleGroupItem.article.length > 0) {
                    articleGroupItem.article = articleGroupItem.article.filter(function(item) {
                        return memberArticle.some(function(memberArticleItem) {
                            return memberArticleItem.uuid == item.uuid
                        })
                    })
                }
            })
            // make the filtered article groups available for the member
            context.session.member.article_group = articleGroup;         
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
            context.session.advisor.article = await database.article.all.get();
            context.session.advisor.article_group = await database.setting.core.article.getGroupAll({
              extend: {
                article: true
              }
            })
            const pageAll = await database.page.all.get(context.connection.request.locale);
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
            context.navigation = await database.navigation.all.getByResourceGroup("frontend", res.locals.connection.request.locale);
            // get the active theme to retreive its config for the frontend
            const themeActive = await database.theme.data.getActive();
            context.theme = {
                setting: {
                    custom: await database.theme.data.getConfigCustom({
                            theme_uuid: themeActive.uuid
                        })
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
            const advisorAll = await database.advisor.all.get();
            await Promise.all(advisorAll.map(async function(advisorItem) {
                if (advisorItem.business_uuid !== null) {
                    advisorItem.business = await database.business.data.get(advisorItem.business_uuid)
                }
            }))
            context.advisor = advisorAll;
            // ----------
            // business
            // ----------
            const businessAll = await database.business.all.get();
            await Promise.all(businessAll.map(async function(businessItem) {
                await database.business.shared.extend(businessItem);
                businessItem.contact = await database.businessHasResource.contact.getMember(businessItem.uuid)
            }))
            context.business = businessAll;
            // ----------
            // country
            // ----------
            context.country = await database.country.all.get();
            // ----------
            // cookie
            // ----------
            const cookie = await database.cookie.all.get();
            await Promise.all(cookie.map(async function(cookieItem) {
                await database.cookie.shared.extend(cookieItem)
            }));
            context.cookie = database.cookie.shared.groupByType(cookie);
            // ----------
            // articles
            // ----------
            // get all articles
            let articleAll = await database.article.all.getActive();
            // initialize the array that will hold all articles visible for the member
            let publicArticle = [];
            // iterate over all article to see if they have membership restrictions and if they are met by the member
            await Promise.all(articleAll.map(async function(articleItem) {
                // get all memberships linked to the article
                const articleMembership = await database.articleHasResource.membership.getMembership(articleItem.uuid);
                // if the article is not restricted to certain memberships, it can be visible for the member
                if (articleMembership == null) {
                    publicArticle.push(articleItem)
                }
            }))
            // make the filtered articles available for the member
            context.article = publicArticle;
            await Promise.all(context.article.map(async function(item) {
                const regex = file.utility.createMediaPathRelative("article", item.uuid, "custom").replaceAll("\/", "\\/");
                item.file = {
                    media: {
                        custom: await database.file.all.getByPathRegex(file.utility.createMediaPathRelative("article", item.uuid, "custom"))
                    }
                }
            }))
            // get all article groups
            let articleGroup = await database.setting.core.article.getGroupAll({
                extend: {
                    article: true
                }
            })
            // iterate over the article groups and only keep the articles that where previously marked as available for the member
            articleGroup.forEach(function(articleGroupItem) {
                if (articleGroupItem.article !== null && articleGroupItem.article.length > 0) {
                    articleGroupItem.article = articleGroupItem.article.filter(function(item) {
                        return publicArticle.some(function(publicArticleItem) {
                            return publicArticleItem.uuid == item.uuid
                        })
                    })
                }
            })
            // make the filtered article groups available for the member
            context.article_group = articleGroup;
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
            context.connection.request.locale = res.locals.connection.request.locale;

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
                    if (resourceItem in context) {
                        context[resourceItem].file = null;
                    }
                })
            }
            // ----------
            // cart
            // ----------
            if (sessionResource !== null) {
                context.session[sessionResource.resource].cart = await database.cart.data.getByResource(sessionResource.resource, sessionResource.uuid);
                if (context.session[sessionResource.resource].cart !== null) {
                    await database.cart.shared.extend(context.session[sessionResource.resource].cart.uuid, context.session[sessionResource.resource].cart)
                }
            }
            // ----------
            // chats
            // ----------
            if (sessionResource !== null) {
                const resourceChat = await database.chat.data.getByResource(context.session[sessionResource.resource].uuid, sessionResource.resource);
                if (resourceChat !== null) {
                    await database.chat.shared.extendConversation(resourceChat.conversation);                    
                }
                context.session[sessionResource.resource].chat = resourceChat;                
            }
            // ----------
            // resource config
            // ----------
            await Promise.all(resource.map(async function(resourceItem) {
                if ("session" in context && resourceItem in context.session) {
                    context.session[resourceItem].config = await database[resourceItem].config.get(context.session[resourceItem].uuid);
                }
            }))
            // ----------
            // cookie consent
            // ----------
            if ("cookie_consent" in req.session === false) {
                // set the essential cookies as accepted by default
                req.session.cookie_consent = {
                    submit: false,
                    consent: null
                }
                const cookieEssential = await database.cookie.all.getByType("essential");
                if (cookieEssential !== null) {
                    req.session.cookie_consent.consent = cookieEssential.map(function(cookieItem) {
                        return cookieItem.uuid
                    })
                }
            }
            // write the currently accepted cookies to res.locals
            context.session.cookie_consent = req.session.cookie_consent;
            resolve(context)
        } catch(error) {
            reject(error)
        }
    })
}

export {getMember, getAdvisor, getPublic, getRequestInformation, ContextRequestInformationConnectionInit}