import apiCreate from "./api/create.js";
import apiDelete from "./api/delete.js";
import apiUpdate from "./api/update.js";
import apiRouteArticleGet from "./api/route/article/get.js";
import apiRouteArticleList from "./api/route/article/list.js";
import apiRouteBackupGet from "./api/route/backup/get.js";
import apiRouteBackupList from "./api/route/backup/list.js";
import apiRouteBackupCreate from "./api/route/backup/create.js";
import apiRouteBackupDelete from "./api/route/backup/delete.js";
import apiRouteOrderCreate from "./api/route/order/create.js";
import apiRouteResourceGet from "./api/route/resource/get.js";
import apiRouteResourceList from "./api/route/resource/list.js";
import apiRouteResourceCreate from "./api/route/resource/create.js";
import apiRouteResourceDelete from "./api/route/resource/delete.js";
import apiRouteProcessResult from "./api/route/process-result.js";
import apiRouteRegistered from "./api/route/registered.js";
import apiRouteStatusAccess from "./api/route/status/access.js";
import apiRouteStatusSystem from "./api/route/status/system.js";
import articleCreate from "./article/create.js";
import articleDelete from "./article/delete.js";
import articleUpdate from "./article/update.js";
import backupCreate from "./backup/create.js";
import backupDelete from "./backup/delete.js";
import backupRestore from "./backup/restore.js";
import businessCreate from "./business/create.js";
import businessDelete from "./business/delete.js";
import businessUpdate from "./business/update.js";
import cacheGetResource from "./cache/get-resource.js";
import cacheGetResourceByKey from "./cache/get-resource-by-key.js";
import cartAddArticle from "./cart/add-article.js";
import cartClear from "./cart/clear.js";
import cartCreate from "./cart/create.js";
import cartDelete from "./cart/delete.js";
import cartDeleteByOwner from "./cart/delete-by-owner.js";
import cartDeleteArticle from "./cart/delete-article.js";
import cartGetByOwner from "./cart/get-by-owner.js";
import cartGet from "./cart/get.js";
import cartInitialize from "./cart/initialize.js";
import cartSetArticle from "./cart/set-article.js";
import collectionCreate from "./collection/create.js";
import collectionDelete from "./collection/delete.js";
import collectionUpdate from "./collection/update.js";
import cookieConsent from "./cookie/consent.js";
import cookieCreate from "./cookie/create.js";
import cookieDelete from "./cookie/delete.js";
import cookieUpdate from "./cookie/update.js";
import countryCreate from "./country/create.js";
import countryDelete from "./country/delete.js";
import countryUpdate from "./country/update.js";
import exportResourceCreate from "./export/resource/create.js";
import fieldCreate from "./field/create.js";
import fieldDelete from "./field/delete.js";
import fieldExtract from "./field/extract.js";
import fieldInitialize from "./field/initialize.js";
import fieldUpdate from "./field/update.js";
import fieldValidateProperty from "./field/validate-property.js";
import fileFileCreateDirectory from "./file/file/create_directory.js";
import fileFileCreateFile from "./file/file/create_file.js";
import fileMediaCreateDirectory from "./file/media/create-directory.js";
import fileMediaCreateFile from "./file/media/create_file.js";
import fileMediaGet from "./file/media/get.js";
import fileMediaGetForResource from "./file/media/get-for-resource.js";
import fileMediaDeleteForResource from "./file/media/delete-for-resource.js";
import fileSharedDelete from "./file/shared/delete.js";
import fileSharedMove from "./file/shared/move.js";
import fileSharedReplace from "./file/shared/replace.js";
import fileSharedUpdate from "./file/shared/update.js";
import fileSharedGetRecurring from "./file/shared/get-recurring.js";
import fileTableCreate from "./file/table/create.js";
import fileTableRead from "./file/table/read.js";
import fileThemeCreate from "./file/theme/create.js";
import globalCreate from "./global/create.js";
import globalDelete from "./global/delete.js";
import globalUpdate from "./global/update.js";
import guestCreate from "./guest/create.js";
import guestDelete from "./guest/delete.js";
import guestUpdate from "./guest/update.js";
import guestSetData from "./guest/set-data.js";
import importResourceCreate from "./import/resource/create.js";
import importResourceValidate from "./import/resource/validate.js";
import linkageRefresh from "./linkage/refresh.js";
import localeInitialize from "./locale/initialize.js";
import localeUpdate from "./locale/update.js";
import orderCancel from "./order/cancel.js";
import orderCreate from "./order/create.js";
import orderCreateFromCart from "./order/create-form-cart.js";
import orderUpdate from "./order/update.js";
import mailboxCreate from "./mailbox/create.js";
import mailboxUpdate from "./mailbox/update.js";
import mailboxDelete from "./mailbox/delete.js";
import memberCreate from "./member/create.js";
import memberDelete from "./member/delete.js";
import memberUpdate from "./member/update.js";
import navigationCreate from "./navigation/create.js";
import navigationDelete from "./navigation/delete.js";
import navigationUpdate from "./navigation/update.js";
import pageCreate from "./page/create.js";
import pageDelete from "./page/delete.js";
import pageUpdate from "./page/update.js";
import pageInitialize from "./page/initialize.js";
import passkeyDelete from "./passkey/delete.js";
import passkeyGetByResource from "./passkey/get-by-resource.js";
import passkeyLink from "./passkey/link.js";
import passwordResetExecute from "./password/reset/execute.js";
import passwordResetRequest from "./password/reset/request.js";
import passwordResetVerify from "./password/reset/verify.js";
import passkeyRegistrationOptions from "./passkey/registration/options.js";
import passkeyRegistrationVerify from "./passkey/registration/verify.js";
import paymentCreate from "./payment/create.js";
import paymentUpdate from "./payment/update.js";
import paymentDelete from "./payment/delete.js";
import paymentMethodCreate from "./payment_method/create.js";
import paymentMethodUpdate from "./payment_method/update.js";
import paymentMethodDelete from "./payment_method/delete.js";
import paymentMethodPayPalGetAccessToken from "./payment_method/paypal/get-access-token.js";
import paymentMethodPayPalCreateOrder from "./payment_method/paypal/create-order.js";
import paymentMethodPayPalGetScriptTag from "./payment_method/paypal/get-script-tag.js";
import paymentMethodPayPalGetArticleScriptTag from "./payment_method/paypal/get-article-script-tag.js";
import paymentMethodPayPalGetCartScriptTag from "./payment_method/paypal/get-cart-script-tag.js";
import paymentMethodPayPalGetOrderConfirmation from "./payment_method/paypal/get-order-confirmation.js";
import policyCreate from "./policy/create.js";
import policyDelete from "./policy/delete.js";
import policyUpdate from "./policy/update.js";
import policyVerify from "./policy/verify.js";
import postCreate from "./post/create.js";
import postDelete from "./post/delete.js";
import postUpdate from "./post/update.js";
import promotionCreate from "./promotion/create.js";
import promotionDelete from "./promotion/delete.js";
import promotionUpdate from "./promotion/update.js";
import renderSite from "./render/site.js";
import renderBarcode from "./render/barcode.js";
import renderQrCode from "./render/qr_code.js";
import resourceCreate from "./resource/create.js";
import resourceDelete from "./resource/delete.js";
import resourceInitialize from "./resource/initialize.js";
import resourceUpdate from "./resource/update.js";
import roleCreate from "./role/create.js";
import roleDelete from "./role/delete.js";
import roleUpdate from "./role/update.js";
import scriptCreate from "./script/create.js";
import scriptDelete from "./script/delete.js";
import scriptUpdate from "./script/update.js";
import searchBackend from "./search/backend.js";
import searchFrontend from "./search/frontend.js";
import sectionCreate from "./section/create.js";
import sectionDelete from "./section/delete.js";
import sectionUpdate from "./section/update.js";
import sessionPrivateValidate from "./session/private/validate.js";
import sessionSigninExecute from "./session/signin/execute.js";
import sessionSigninRequest from "./session/signin/request.js";
import sessionSigninValidate from "./session/signin/validate.js";
import sessionSigninVerify from "./session/signin/verify.js";
import sessionSigninWebauthnOptions from "./session/signin/webauthn/options.js";
import sessionSigninWebauthnVerify from "./session/signin/webauthn/verify.js";
import sessionSignupExecute from "./session/signup/execute.js";
import sessionSignupRequest from "./session/signup/request.js";
import sessionSignupVerify from "./session/signup/verify.js";
import settingCoreUpdateAccess from "./setting/core/update-access.js";
import settingCoreUpdateBrand from "./setting/core/update-brand.js";
import settingCoreUpdateImage from "./setting/core/update-image.js";
import settingCoreUpdateLanguage from "./setting/core/update-language.js";
import settingCoreUpdateLink from "./setting/core/update-link.js";
import settingCoreUpdateLinkage from "./setting/core/update-linkage.js";
import settingCoreUpdateSeo from "./setting/core/update-seo.js";
import settingCoreUpdateSocial from "./setting/core/update-social.js";
import settingThemeUpdateViewMapping from "./setting/theme/update-view-mapping.js";
import setupComplete from "./setup/complete.js";
import shareCreate from "./share/create.js";
import shareDelete from "./share/delete.js";
import shareDeleteByResource from "./share/delete-by-resource.js";
import shareGetByResource from "./share/get-by-resource.js";
import shareResolve from "./share/resolve.js";
import shareUpdate from "./share/update.js";
import sharedCreate from "./shared/create.js";
import sharedDelete from "./shared/delete.js";
import sharedUpdate from "./shared/update.js";
import sharedInitialize from "./shared/initialize.js";
import sharedUpdatePassword from "./shared/update-password.js";
import tagCreate from "./tag/create.js";
import tagDelete from "./tag/delete.js";
import tagUpdate from "./tag/update.js";
import tokenCreate from "./token/create.js";
import tokenDelete from "./token/delete.js";
import tokenAccessCreate from "./token/access/create.js";
import tokenAccessGetByResource from "./token/access/get-by-resource.js";
import tokenAccessVerify from "./token/access/verify.js";
import tokenGenericCreate from "./token/generic/create.js";
import tokenGenericGetByResource from "./token/generic/get-by-resource.js";
import tokenGenericVerify from "./token/generic/verify.js";
import taxRateCreate from "./tax_rate/create.js";
import taxRateDelete from "./tax_rate/delete.js";
import taxRateUpdate from "./tax_rate/update.js";
import templateCreate from "./template/create.js";
import templateInitialize from "./template/initialize.js";
import templateDelete from "./template/delete.js";
import templateUpdate from "./template/update.js";
import templateValidate from "./template/validate.js";
import unitCreate from "./unit/create.js";
import unitDelete from "./unit/delete.js";
import unitUpdate from "./unit/update.js";
import themeSetActive from "./theme/set-active.js";
import userCreate from "./user/create.js";
import userDelete from "./user/delete.js";
import userUpdate from "./user/update.js";
import utilityFilterInternalProperty from "./utility/filter-internal-property.js";

export default {
    "api/create": apiCreate,
    "api/delete": apiDelete,
    "api/update": apiUpdate,
    "api/route/article/get": apiRouteArticleGet,
    "api/route/article/list": apiRouteArticleList,
    "api/route/backup/get": apiRouteBackupGet,
    "api/route/backup/list": apiRouteBackupList,
    "api/route/backup/create": apiRouteBackupCreate,
    "api/route/backup/delete": apiRouteBackupDelete,
    "api/route/order/create": apiRouteOrderCreate,
    "api/route/resource/get": apiRouteResourceGet,
    "api/route/resource/list": apiRouteResourceList,
    "api/route/resource/create": apiRouteResourceCreate,
    "api/route/resource/delete": apiRouteResourceDelete,
    "api/route/status/connection": apiRouteStatusAccess,
    "api/route/status/system": apiRouteStatusSystem,
    "api/route/process-result": apiRouteProcessResult,
    "api/route/registered": apiRouteRegistered,
    "article/create": articleCreate,
    "article/delete": articleDelete,
    "article/update": articleUpdate,
    "backup/create": backupCreate,
    "backup/delete": backupDelete,
    "backup/restore": backupRestore,
    "business/create": businessCreate,
    "business/delete": businessDelete,
    "business/update": businessUpdate,
    "cache/get-resource": cacheGetResource,
    "cache/get-resource-by-key": cacheGetResourceByKey,
    "cart/add-article": cartAddArticle,
    "cart/checkout": orderCreateFromCart,
    "cart/create": cartCreate,
    "cart/clear": cartClear,
    "cart/delete": cartDelete,
    "cart/delete-by-owner": cartDeleteByOwner,
    "cart/delete-article": cartDeleteArticle,
    "cart/get": cartGet,
    "cart/get-by-owner": cartGetByOwner,
    "cart/initialize": cartInitialize,
    "cart/set-article": cartSetArticle,
    "collection/create": collectionCreate,
    "collection/delete": collectionDelete,
    "collection/update": collectionUpdate,
    "cookie/consent": cookieConsent,
    "cookie/create": cookieCreate,
    "cookie/delete": cookieDelete,
    "cookie/update": cookieUpdate,
    "country/create": countryCreate,
    "country/delete": countryDelete,
    "country/update": countryUpdate,
    "export/resource/create": exportResourceCreate,
    "field/create": fieldCreate,
    "field/delete": fieldDelete,
    "field/extract": fieldExtract,
    "field/initialize": fieldInitialize,
    "field/update": fieldUpdate,
    "field/validate-property": fieldValidateProperty,
    "file/file/create-directory": fileFileCreateDirectory,
    "file/file/create-file": fileFileCreateFile,
    "file/media/create-directory": fileMediaCreateDirectory,
    "file/media/create-file": fileMediaCreateFile,
    "file/media/get": fileMediaGet,
    "file/media/get-for-resource": fileMediaGetForResource,
    "file/media/delete-for-resource": fileMediaDeleteForResource,
    "file/shared/delete": fileSharedDelete,
    "file/shared/move": fileSharedMove,
    "file/shared/replace": fileSharedReplace,
    "file/shared/update": fileSharedUpdate,
    "file/shared/get-recurring": fileSharedGetRecurring,
    "file/table/create": fileTableCreate,
    "file/table/read": fileTableRead,
    "file/theme/create": fileThemeCreate,
    "global/create": globalCreate,
    "global/delete": globalDelete,
    "global/update": globalUpdate,
    "guest/create": guestCreate,
    "guest/delete": guestDelete,
    "guest/update": guestUpdate,
    "guest/set-data": guestSetData,
    "import/resource/create": importResourceCreate,
    "import/resource/validate": importResourceValidate,
    "linkage/refresh": linkageRefresh,
    "locale/initialize": localeInitialize,
    "locale/update": localeUpdate,
    "mailbox/create": mailboxCreate,
    "mailbox/update": mailboxUpdate,
    "mailbox/delete": mailboxDelete,
    "member/create": memberCreate,
    "member/delete": memberDelete,
    "member/update": memberUpdate,
    "navigation/create": navigationCreate,
    "navigation/delete": navigationDelete,
    "navigation/update": navigationUpdate,
    "order/cancel": orderCancel,
    "order/create": orderCreate,
    "order/create-from-cart": orderCreateFromCart,
    "order/update": orderUpdate,
    "passkey/delete": passkeyDelete,
    "passkey/get-by-resource": passkeyGetByResource,
    "passkey/link": passkeyLink,
    "passkey/registration/options": passkeyRegistrationOptions,
    "passkey/registration/verify": passkeyRegistrationVerify,
    "page/create": pageCreate,
    "page/delete": pageDelete,
    "page/update": pageUpdate,
    "page/initialize": pageInitialize,
    "payment/create": paymentCreate,
    "payment/update": paymentUpdate,
    "payment/delete": paymentDelete,
    "payment_method/create": paymentMethodCreate,
    "payment_method/update": paymentMethodUpdate,
    "payment_method/delete": paymentMethodDelete,
    "payment_method/paypal/get-access-token": paymentMethodPayPalGetAccessToken,
    "payment_method/paypal/create-order": paymentMethodPayPalCreateOrder,
    "payment_method/paypal/get-script-tag": paymentMethodPayPalGetScriptTag,
    "payment_method/paypal/get-article-script-tag":
        paymentMethodPayPalGetArticleScriptTag,
    "payment_method/paypal/get-cart-script-tag":
        paymentMethodPayPalGetCartScriptTag,
    "payment_method/paypal/get-order-confirmation":
        paymentMethodPayPalGetOrderConfirmation,
    "policy/create": policyCreate,
    "policy/delete": policyDelete,
    "policy/update": policyUpdate,
    "policy/verify": policyVerify,
    "post/create": postCreate,
    "post/update": postUpdate,
    "post/delete": postDelete,
    "promotion/create": promotionCreate,
    "promotion/delete": promotionDelete,
    "promotion/update": promotionUpdate,
    "render/site": renderSite,
    "render/barcode": renderBarcode,
    "render/qr-code": renderQrCode,
    "password/reset/execute": passwordResetExecute,
    "password/reset/request": passwordResetRequest,
    "password/reset/verify": passwordResetVerify,
    "resource/create": resourceCreate,
    "resource/delete": resourceDelete,
    "resource/initialize": resourceInitialize,
    "resource/update": resourceUpdate,
    "role/create": roleCreate,
    "role/delete": roleDelete,
    "role/update": roleUpdate,
    "script/create": scriptCreate,
    "script/delete": scriptDelete,
    "script/update": scriptUpdate,
    "search/backend": searchBackend,
    "search/frontend": searchFrontend,
    "section/create": sectionCreate,
    "section/delete": sectionDelete,
    "section/update": sectionUpdate,
    "session/private/validate": sessionPrivateValidate,
    "session/signin/execute": sessionSigninExecute,
    "session/signin/request": sessionSigninRequest,
    "session/signin/validate": sessionSigninValidate,
    "session/signin/verify": sessionSigninVerify,
    "session/signin/webauthn/options": sessionSigninWebauthnOptions,
    "session/signin/webauthn/verify": sessionSigninWebauthnVerify,
    "session/signup/execute": sessionSignupExecute,
    "session/signup/request": sessionSignupRequest,
    "session/signup/verify": sessionSignupVerify,
    "setting/core/update-access": settingCoreUpdateAccess,
    "setting/core/update-brand": settingCoreUpdateBrand,
    "setting/core/update-image": settingCoreUpdateImage,
    "setting/core/update-language": settingCoreUpdateLanguage,
    "setting/core/update-link": settingCoreUpdateLink,
    "setting/core/update-linkage": settingCoreUpdateLinkage,
    "setting/core/update-seo": settingCoreUpdateSeo,
    "setting/core/update-social": settingCoreUpdateSocial,
    "setting/theme/update-view-mapping": settingThemeUpdateViewMapping,
    "setup/complete": setupComplete,
    "share/create": shareCreate,
    "share/delete": shareDelete,
    "share/delete-by-resource": shareDeleteByResource,
    "share/get-by-resource": shareGetByResource,
    "share/resolve": shareResolve,
    "share/update": shareUpdate,
    "shared/create": sharedCreate,
    "shared/delete": sharedDelete,
    "shared/update": sharedUpdate,
    "shared/update-password": sharedUpdatePassword,
    "shared/initialize": sharedInitialize,
    "tag/create": tagCreate,
    "tag/delete": tagDelete,
    "tag/update": tagUpdate,
    "tax_rate/create": taxRateCreate,
    "tax_rate/delete": taxRateDelete,
    "tax_rate/update": taxRateUpdate,
    "template/create": templateCreate,
    "template/initialize": templateInitialize,
    "template/delete": templateDelete,
    "template/update": templateUpdate,
    "template/validate": templateValidate,
    "token/create": tokenCreate,
    "token/delete": tokenDelete,
    "token/access/create": tokenAccessCreate,
    "token/access/get-by-resource": tokenAccessGetByResource,
    "token/access/verify": tokenAccessVerify,
    "token/generic/create": tokenGenericCreate,
    "token/generic/get-by-resource": tokenGenericGetByResource,
    "token/generic/verify": tokenGenericVerify,
    "unit/create": unitCreate,
    "unit/delete": unitDelete,
    "unit/update": unitUpdate,
    "theme/set-active": themeSetActive,
    "user/create": userCreate,
    "user/delete": userDelete,
    "user/update": userUpdate,
    "utility/filter-internal-property": utilityFilterInternalProperty
};
