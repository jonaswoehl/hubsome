import * as inquiry_has_resource from "../inquiry_has_resource/index.js";

const database = {
    inquiry_has_resource
}


function extend(inquiryData) {
    return new Promise(async function(resolve, reject) {
        try {
            inquiryData.config = JSON.parse(inquiryData.config);
            inquiryData.member = await database.inquiry_has_resource.member.getMember(inquiryData.uuid);
            inquiryData.message = await database.inquiry_has_resource.message.getMessage(inquiryData.uuid);
            inquiryData.advisor = await database.inquiry_has_resource.advisor.getAdvisor(inquiryData.uuid);
            resolve(inquiryData)
        } catch(error) {
            reject(error)
        }
    })
}

export {extend}