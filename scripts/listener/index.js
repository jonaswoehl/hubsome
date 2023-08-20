import advisorCreate from "./advisor/create.js";
import advisorDelete from "./advisor/delete.js";
import advisorUpdate from "./advisor/update.js";
import apiCreate from "./api/create.js";
import apiDelete from "./api/delete.js";
import apiUpdate from "./api/update.js";
import articleCreate from "./article/create.js";
import articleDelete from "./article/delete.js";
import articleUpdate from "./article/update.js";
import businessCreate from "./business/create.js";
import businessDelete from "./business/delete.js";
import businessUpdate from "./business/update.js";
import emailCreate from "./email/create.js";
import emailDelete from "./email/delete.js";
import emailUpdate from "./email/update.js";
import fileCreateDirectory from "./file/create-directory.js";
import fileCreateFile from "./file/create-file.js";
import fileNavigateBrowser from "./file/navigate-browser.js";
import inquiryCreate from "./inquiry/create.js";
import inquiryDelete from "./inquiry/delete.js";
import inquiryUpdate from "./inquiry/update.js";
import membershipCreate from "./membership/create.js";
import membershipDelete from "./membership/delete.js";
import membershipUpdate from "./membership/update.js";
import orderCreate from "./order/create.js";
import orderDelete from "./order/delete.js";
import orderUpdate from "./order/update.js";
import pageCreate from "./page/create.js";
import pageDelete from "./page/delete.js";
import pageUpdate from "./page/update.js";
import postCreate from "./post/create.js";
import postDelete from "./post/delete.js";
import postUpdate from "./post/update.js";
import promotionCreate from "./promotion/create.js";
import promotionDelete from "./promotion/delete.js";
import promotionUpdate from "./promotion/update.js";
import settingCoreUpdateAccess from "./setting/core/update_access.js";
import settingCoreUpdateBrand from "./setting/core/update_brand.js";
import settingCoreUpdateImage from "./setting/core/update_image.js";
import settingCoreUpdateLanguage from "./setting/core/update_language.js";
import settingCoreUpdateLink from "./setting/core/update_link.js";
import settingCoreUpdateLinkage from "./setting/core/update_linkage.js";
import settingCoreUpdateSocial from "./setting/core/update_social.js";
import settingCoreUpdateTerminology from "./setting/core/update_terminology.js";
import sharedSearch from "./shared/search.js";
import vacancyCreate from "./vacancy/create.js";
import vacancyDelete from "./vacancy/delete.js";
import vacancyUpdate from "./vacancy/update.js";

export default {
    "advisor/create": advisorCreate,
    "advisor/delete": advisorDelete,
    "advisor/update": advisorUpdate,
    "api/create": apiCreate,
    "api/delete": apiDelete,
    "api/update": apiUpdate,
    "article/create": articleCreate,
    "article/delete": articleDelete,
    "article/update": articleUpdate,
    "business/create": businessCreate,
    "business/delete": businessDelete,
    "business/update": businessUpdate,
    "email/create": emailCreate,
    "email/delete": emailDelete,
    "email/update": emailUpdate,
    "file/create-file": fileCreateFile,
    "file/create-directory": fileCreateDirectory,
    "file/navigate-browser": fileNavigateBrowser,
    "inquiry/create": inquiryCreate,
    "inquiry/delete": inquiryDelete,
    "inquiry/update": inquiryUpdate,
    "membership/create": membershipCreate,
    "membership/delete": membershipDelete,
    "membership/update": membershipUpdate,
    "order/create": orderCreate,
    "order/delete": orderDelete,
    "order/update": orderUpdate,
    "page/create": pageCreate,
    "page/delete": pageDelete,
    "page/update": pageUpdate,
    "post/create": postCreate,
    "post/delete": postDelete,
    "post/update": postUpdate,
    "promotion/create": promotionCreate,
    "promotion/delete": promotionDelete,
    "promotion/update": promotionUpdate,
    "setting/core/update-access": settingCoreUpdateAccess,
    "setting/core/update-brand": settingCoreUpdateBrand,
    "setting/core/update-image": settingCoreUpdateImage,
    "setting/core/update-language": settingCoreUpdateLanguage,
    "setting/core/update-link": settingCoreUpdateLink,
    "setting/core/update-linkage": settingCoreUpdateLinkage,
    "setting/core/update-social": settingCoreUpdateSocial,
    "setting/core/update-terminology": settingCoreUpdateTerminology,
    "shared/search": sharedSearch,
    "vacancy/create": vacancyCreate,
    "vacancy/delete": vacancyDelete,
    "vacancy/update": vacancyUpdate
}