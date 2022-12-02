import * as inquiryHasResource from "../inquiry_has_resource/index.js";

const database = {
    inquiryHasResource: inquiryHasResource
}


function extend(inquiryData) {
    return new Promise(async function(resolve, reject) {
        try {
            inquiryData.config = JSON.parse(inquiryData.config);
            inquiryData.member = await database.inquiryHasResource.member.getMember(inquiryData.uuid);
            inquiryData.message = await database.inquiryHasResource.message.getMessage(inquiryData.uuid);
            inquiryData.advisor = await database.inquiryHasResource.advisor.getAdvisor(inquiryData.uuid);
            resolve(inquiryData)
        } catch(error) {
            reject(error)
        }
    })
}

export {extend}