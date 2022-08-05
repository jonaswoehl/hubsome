import * as database from "../database/index.js";
import * as shared from "../shared/index.js";
import * as inject from "./inject.js";
import * as file from "../file/index.js";

// --------------------
//  @context is the object that will be extended with the member specific data (typically res.locals)
// --------------------
function getMember(memberUuid, context, options) {
    return new Promise(async function(resolve, reject) {
        try {
            if (typeof options !== "object") {
                options = null
            }
            context.business = await database.business.all.get();
            context.member = await database.member.data.get(memberUuid);
            context.member.business = await database.business.data.get(context.member.business_uuid);
            context.member.advisor = await database.businessHasResource.advisor.getAdvisor(context.member.business_uuid);
            if (context.member.advisor !== null && context.member.advisor.length > 0) {
                await Promise.all(context.member.advisor.map(async function(item) {
                    item.business = await database.business.data.get(item.business_uuid)
                }))
            }
            // ----------
            // membership
            // ----------
            context.member.membership = context.member.business !== null ? await database.membership.data.get(context.member.business.membership_uuid) : null;
            // ----------
            // files
            // ----------
            context.member.file = null;
            if (context.member.membership !== null && options !== null && "file" in options) {
                if ("all" in options.file && options.file.all == true) {
                    context.member.file = await database.fileHasResource.membership.getFile(context.member.business.membership_uuid);
                }
                if ("path" in options.file) {
                    let filePath = "/";
                    if (options.file.path !== null) {
                        filePath = options.file.path
                    }
                    context.member.file = await database.fileHasResource.membership.getFileByPath(context.member.business.membership_uuid, filePath);
                }
            }
            if (context.member.file !== null && context.member.file.length > 0) {
                await Promise.all(context.member.file.map(async function(item) {
                    item.advisor = await database.fileHasResource.advisor.getAdvisor(item.uuid)
                }))
            }
            // ----------
            // posts
            // ----------
            // get only the posts available for the membership
            context.member.post = null;
            if (context.member.membership !== null) {
                context.member.post = await database.postHasResource.membership.getPost(context.member.business.membership_uuid);
            }
            // extend the post data
            if (context.member.post !== null && context.member.post.length > 0) {
                await Promise.all(context.member.post.map(async function(item) {
                    item.tag = await database.postHasResource.tag.getTag(item.uuid);
                    item.user = await database.postHasResource.user.getUser(item.uuid);
                }));
            }
            // ----------
            // inquiries
            // ----------
            // get all inquiries linked to the member
            let memberInquiry = await database.inquiryHasResource.member.getInquiry(context.member.uuid);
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
            context.member.inquiry = memberInquiry;
            // ----------
            // pages
            // ----------
            context.member.page = await database.page.all.get();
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
                    if (context.member.membership !== null && articleMembership.some(function(membershipItem) {
                        return membershipItem.uuid == context.member.business.membership_uuid
                    })) {
                        memberArticle.push(articleItem)
                    }
                }
            }))
            // make the filtered articles available for the member
            context.member.article = memberArticle;
            await Promise.all(context.member.article.map(async function(item) {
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
            context.member.article_group = articleGroup
            resolve(context)
        } catch (error) {
            reject(error)
        }
    })
}

// --------------------
//  @context is the object that will be extended with the member specific data (typically res.locals)
// --------------------
function getAdvisor(advisorUuid, context, options) {
    return new Promise(async function(resolve, reject) {
        try {
            context.advisor = await database.advisor.data.get(advisorUuid);
            context.advisor.business = await database.businessHasResource.advisor.getBusiness(context.advisor.uuid);
            // ----------
            // inquiries
            // ----------
            context.advisor.inquiry = await database.inquiryHasResource.advisor.getInquiry(context.advisor.uuid);
            // ----------
            // articles
            // ----------
            context.advisor.article = await database.article.all.get();
            context.advisor.article_group = await database.setting.core.article.getGroupAll({
              extend: {
                article: true
              }
            })
            context.advisor.page = await database.page.all.get();
            context.advisor.post = await database.post.all.get();
            resolve(context)
        } catch(error) {
            reject(error)
        }
    })
}

// --------------------
//  @context is the object that will be extended with the member specific data (typically res.locals)
// --------------------
function getPublic(context) {
    return new Promise(async function(resolve, reject) {
        try {
            // get the business that runs the plattform and write it to the session for displaying purpose
            let coreBusinessUuid = await database.setting.core.brand.getBusiness();
            let settingCoreLink = await database.setting.core.link.get();
            context.brand = {
                business: await database.business.data.get(coreBusinessUuid),
                social: await database.setting.core.social.get()
            }
            context.navigation = await database.navigation.all.getByResourceGroup("frontend");
            // get the active theme to retreive its config for the frontend
            let themeActive = await database.theme.data.getActive();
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
            context.inject = {};
            context.inject.header = `
                ${await inject.getHeader()}
            `;
            context.inject.footer = `
                ${await inject.getFooter()}
            `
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
                            console.log({
                                public: publicArticleItem.uuid,
                                article_group_item: item.uuid
                            })
                            return publicArticleItem.uuid == item.uuid
                        })
                    })
                }
            })
            // make the filtered article groups available for the member
            context.article_group = articleGroup
            resolve(context)
        } catch(error) {
            reject(error)
        }
    })
}

function getRequestInformation(context, req) {
    return new Promise(async function(resolve, reject) {
        try {
            context.connection = {
                request: {
                    original_url: req.originalUrl,
                    base_url: req.baseUrl,
                    query: req.query
                }
            }
            context.site.url.path = req.path;
            context.site.url.base = req.baseUrl;

            const resource = ["advisor", "member"];
            // ----------
            // files
            // ----------
            if ("path" in req.query) {
                const filePath = "path" in req.query && req.query.path !== "" ? req.query.path : "/";
                await Promise.all(resource.map(async function(resourceItem) {
                    if (resourceItem in req.session) {
                        switch (resourceItem) {
                            case "advisor":
                                context.advisor.file = await database.file.all.getByPath(filePath);
                                if (context.advisor.file !== null && context.advisor.file.length > 0) {
                                    await Promise.all(context.advisor.file.map(async function(item) {
                                      item.advisor = await database.fileHasResource.advisor.getAdvisor(item.uuid)
                                    }))
                                  }
                                break;
                            case "member":
                                context.member.file = null;
                                if (context.member.business !== null && context.member.business.membership_uuid !== null) {
                                    context.member.file = await database.fileHasResource.membership.getFileByPath(context.member.business.membership_uuid, filePath);
                                }
                                if (context.member.file !== null && context.member.file.length > 0) {
                                    await Promise.all(context.member.file.map(async function(item) {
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
            // resource config
            // ----------
            await Promise.all(resource.map(async function(resourceItem) {
                if (resourceItem in context) {
                    context[resourceItem].config = await database[resourceItem].config.get(context[resourceItem].uuid);
                }
            }))
            resolve(context)
        } catch(error) {
            reject(error)
        }
    })
}

export {getMember, getAdvisor, getPublic, getRequestInformation}