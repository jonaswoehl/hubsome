import * as database from "../database/index.js";
import * as shared from "../shared/index.js";

// --------------------
//  @context is the object that will be extended with the member specific data (typically res.locals)
// --------------------
function getMember(memberUuid, context, options) {
    return new Promise(async function(resolve, reject) {
        try {
            context.business = await database.business.all.get();
            shared.debug("context after business", context)
            context.member = await database.member.data.get(memberUuid);
            shared.debug("context after member", context)
            context.member.business = await database.business.data.get(context.member.business_uuid);
            context.member.advisor = await database.businessHasResource.advisor.getAdvisor(context.member.business_uuid);
            shared.debug("context after advisor", context)
            if (context.member.advisor !== null && context.member.advisor.length > 0) {
                await Promise.all(context.member.advisor.map(async function(item) {
                    item.business = await database.business.data.get(item.business_uuid)
                }))
            }
            // ----------
            // membership
            // ----------
            context.member.membership = await database.membership.data.get(context.member.business.membership_uuid);
            let filePath = "/";
            if (typeof options == "object" && "file_path" in options && options.file_path !== null) {
                filePath = options.file_path
            }
            // ----------
            // files
            // ----------
            context.member.file = await database.fileHasResource.membership.getFileByPath(context.member.business.membership_uuid, filePath);
            if (context.member.file !== null && context.member.file.length > 0) {
                await Promise.all(context.member.file.map(async function(item) {
                    item.advisor = await database.fileHasResource.advisor.getAdvisor(item.uuid)
                }))
            }
            // ----------
            // posts
            // ----------
            // get only the posts available for the membership
            context.member.post = await database.postHasResource.membership.getPost(context.member.business.membership_uuid);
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
            context.member.article = await database.article.all.get();
            context.member.article_group = await database.setting.core.article.getGroupAll({
                extend: {
                    article: true
                }
            })
            resolve(context)
        } catch (error) {
            shared.debug("rejected", error)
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
            // files
            // ----------
            let filePath = "/";
            if (typeof options == "object" && "file_path" in options && options.file_path !== null) {
              filePath = options.file_path
            }
            context.advisor.file = await database.file.all.getByPath(filePath);
            if (context.advisor.file !== null && context.advisor.file.length > 0) {
              await Promise.all(context.advisor.file.map(async function(item) {
                item.advisor = await database.fileHasResource.advisor.getAdvisor(item.uuid)
              }))
            }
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
        } catch(error) {
            reject(error)
        }
    })
}

export {getMember, getAdvisor}