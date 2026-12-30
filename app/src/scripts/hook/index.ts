import apiCreate from "./api/create.js";
import apiDelete from "./api/delete.js";
import apiUpdate from "./api/update.js";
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
import articleStockCheck from "./article/stock/check.js";
import articleStockReserve from "./article/stock/reserve.js";
import articleStockRelease from "./article/stock/release.js";
import type { StockItem } from "./article/stock/shared.js";
import backupCreate from "./backup/create.js";
import backupDelete from "./backup/delete.js";
import backupRestore from "./backup/restore.js";
import backupRun from "./backup/run.js";
import backupTargetTest from "./backup/target/test.js";
import settingCoreUpdateCsp from "./setting/core/update-csp.js";
import settingCoreUpdateBackup from "./setting/core/update-backup.js";
import browserScreenshot from "./browser/screenshot.js";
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
import cartRemoveArticle from "./cart/remove-article.js";
import cartGetByOwner from "./cart/get-by-owner.js";
import cartGet from "./cart/get.js";
import cartInitialize from "./cart/initialize.js";
import cartSetAmount from "./cart/set-amount.js";
import cartSetArticle from "./cart/set-article.js";
import cartSetVoucher from "./cart/set-voucher.js";
import collectionCreate from "./collection/create.js";
import collectionDelete from "./collection/delete.js";
import collectionUpdate from "./collection/update.js";
import cookieConsent from "./cookie/consent.js";
import cookieCreate from "./cookie/create.js";
import cookieDelete from "./cookie/delete.js";
import cookieUpdate from "./cookie/update.js";
import eventCreate from "./event/create.js";
import eventDelete from "./event/delete.js";
import eventDeleteByResource from "./event/delete-by-resource.js";
import eventGetByResource from "./event/get-by-resource.js";
import eventUpdate from "./event/update.js";
import countryCreate from "./country/create.js";
import countryDelete from "./country/delete.js";
import countryUpdate from "./country/update.js";
import currencyCreate from "./currency/create.js";
import currencyDelete from "./currency/delete.js";
import currencyUpdate from "./currency/update.js";
import exportResourceCreate from "./export/resource/create.js";
import fieldCreate from "./field/create.js";
import fieldDelete from "./field/delete.js";
import fieldExtract from "./field/extract.js";
import fieldInitialize from "./field/initialize.js";
import fieldMultiMediaCreate from "./field/multi-media/create.js";
import fieldMultiMediaDelete from "./field/multi-media/delete.js";
import fieldMultiMediaGet from "./field/multi-media/get.js";
import fieldUpdate from "./field/update.js";
import memberAccessUpdate from "./member_access/update.js";
import fieldValidateProperty from "./field/validate-property.js";
import fileFileCreateDirectory from "./file/file/create_directory.js";
import fileFileCreateFile from "./file/file/create-file.js";
import fileMediaCreateDirectory from "./file/media/create-directory.js";
import fileMediaCreateFile from "./file/media/create-file.js";
import fileMediaGet from "./file/media/get.js";
import fileMediaGetForResource from "./file/media/get-for-resource.js";
import fileMediaGetOriginal from "./file/media/get-original.js";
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
import orderUpdateStatus from "./order/update-status.js";
import aiChat from "./ai/chat.js";
import aiComplete from "./ai/complete.js";
import aiEmbed from "./ai/embed.js";
import aiInstanceGet from "./ai/instance-get.js";
import aiInstanceList from "./ai/instance-list.js";
import aiStream from "./ai/stream.js";
import aiStructured from "./ai/structured.js";
import aiToolRegister from "./ai/tool-register.js";
import aiInstanceCreate from "./ai_instance/create.js";
import aiInstanceDelete from "./ai_instance/delete.js";
import aiInstanceModels from "./ai_instance/models.js";
import aiInstanceTest from "./ai_instance/test.js";
import aiInstanceUpdate from "./ai_instance/update.js";
import { takeInstanceSnapshot } from "./ai_instance/shared.js";
import mailboxCreate from "./mailbox/create.js";
import mailboxUpdate from "./mailbox/update.js";
import mailboxDelete from "./mailbox/delete.js";
import memberCreate from "./member/create.js";
import memberDelete from "./member/delete.js";
import memberExport from "./member/export.js";
import memberUpdate from "./member/update.js";
import membershipCreate from "./membership/create.js";
import membershipDelete from "./membership/delete.js";
import membershipUpdate from "./membership/update.js";
import navigationCreate from "./navigation/create.js";
import navigationDelete from "./navigation/delete.js";
import navigationInitialize from "./navigation/initialize.js";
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
import paymentMethodPayPalCreatePlan from "./payment_method/paypal/create-plan.js";
import paymentMethodPayPalGetSubscription from "./payment_method/paypal/get-subscription.js";
import paymentMethodPayPalCancelSubscription from "./payment_method/paypal/cancel-subscription.js";
import paymentMethodPayPalVerifyWebhook from "./payment_method/paypal/verify-webhook.js";
import paymentMethodPayPalGetSubscriptionButtonTag from "./payment_method/paypal/get-subscription-button-tag.js";
import policyCreate from "./policy/create.js";
import policyDelete from "./policy/delete.js";
import policyUpdate from "./policy/update.js";
import policyVerify from "./policy/verify.js";
import postCreate from "./post/create.js";
import postDelete from "./post/delete.js";
import postUpdate from "./post/update.js";
import subscriptionCreate from "./subscription/create.js";
import subscriptionUpdate from "./subscription/update.js";
import subscriptionDelete from "./subscription/delete.js";
import subscriptionGet from "./subscription/get.js";
import subscriptionGetByResource from "./subscription/get-by-resource.js";
import subscriptionEnsurePlan from "./subscription/ensure-plan.js";
import subscriptionStart from "./subscription/start.js";
import subscriptionConfirm from "./subscription/confirm.js";
import subscriptionSync from "./subscription/sync.js";
import subscriptionCancel from "./subscription/cancel.js";
import subscriptionHandleWebhook from "./subscription/handle-webhook.js";
import paymentMethodStripeCreateCheckout from "./payment_method/stripe/create-checkout.js";
import paymentMethodStripeCreatePrice from "./payment_method/stripe/create-price.js";
import paymentMethodStripeCreateSubscriptionCheckout from "./payment_method/stripe/create-subscription-checkout.js";
import paymentMethodStripeGetCheckout from "./payment_method/stripe/get-checkout.js";
import paymentMethodStripeGetSubscription from "./payment_method/stripe/get-subscription.js";
import paymentMethodStripeCancelSubscription from "./payment_method/stripe/cancel-subscription.js";
import paymentMethodStripeVerifyWebhook from "./payment_method/stripe/verify-webhook.js";
import voucherCreate from "./voucher/create.js";
import voucherUpdate from "./voucher/update.js";
import voucherDelete from "./voucher/delete.js";
import voucherGet from "./voucher/get.js";
import voucherList from "./voucher/list.js";
import voucherValidate from "./voucher/validate.js";
import voucherRedeem from "./voucher/redeem.js";
import voucherGetRedemptions from "./voucher/get-redemptions.js";
import voucherCalculate from "./voucher/calculate.js";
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
import searchRegister from "./search/register.js";
import sectionCreate from "./section/create.js";
import sectionDelete from "./section/delete.js";
import sectionUpdate from "./section/update.js";
import sessionPrivateValidate from "./session/private/validate.js";
import sessionSigninCode from "./session/signin/code.js";
import sessionSigninExecute from "./session/signin/execute.js";
import sessionSigninRequest from "./session/signin/request.js";
import sessionSigninValidate from "./session/signin/validate.js";
import sessionSigninTwoFactor from "./session/signin/two-factor.js";
import sessionSigninVerify from "./session/signin/verify.js";
import sessionSigninWebauthnOptions from "./session/signin/webauthn/options.js";
import sessionSigninWebauthnVerify from "./session/signin/webauthn/verify.js";
import sessionSignupCode from "./session/signup/code.js";
import sessionSignupExecute from "./session/signup/execute.js";
import sessionSignupRequest from "./session/signup/request.js";
import sessionSignupVerify from "./session/signup/verify.js";
import settingCoreUpdateAccess from "./setting/core/update-access.js";
import settingCoreUpdateArticle from "./setting/core/update-article.js";
import settingCoreUpdateMaintenance from "./setting/core/update-maintenance.js";
import settingCoreUpdateOrder from "./setting/core/update-order.js";
import settingCoreUpdateInvoice from "./setting/core/update-invoice.js";
import backgroundJobCancel from "./background_job/cancel.js";
import backgroundJobGet from "./background_job/get.js";
import backgroundJobList from "./background_job/list.js";
import backgroundJobResume from "./background_job/resume.js";
import backgroundJobRetry from "./background_job/retry.js";
import backgroundJobStart from "./background_job/start.js";
import scheduleJobList from "./schedule_job/list.js";
import scheduleJobRun from "./schedule_job/run.js";
import publicationExecute from "./publication/execute.js";
import publicationSchedule from "./publication/schedule.js";
import revisionCompare from "./revision/compare.js";
import revisionList from "./revision/list.js";
import revisionRestore from "./revision/restore.js";
import { withoutRevision, withRevision } from "./revision/shared.js";
import orderInvoiceCancel from "./order/invoice/cancel.js";
import orderInvoiceCreate from "./order/invoice/create.js";
import orderInvoiceGetPdf from "./order/invoice/get-pdf.js";
import settingCoreUpdateRouter from "./setting/core/update-router.js";
import settingCoreUpdateBrand from "./setting/core/update-brand.js";
import settingCoreUpdateImage from "./setting/core/update-image.js";
import settingCoreUpdateLanguage from "./setting/core/update-language.js";
import settingCoreUpdateLink from "./setting/core/update-link.js";
import settingCoreUpdateLinkage from "./setting/core/update-linkage.js";
import settingCoreUpdateSeo from "./setting/core/update-seo.js";
import settingCoreUpdateSocial from "./setting/core/update-social.js";
import settingThemeUpdateViewMapping from "./setting/theme/update-view-mapping.js";
import settingThemeUpdateEditor from "./setting/theme/update-editor.js";
import settingThemeUpdateConsent from "./setting/theme/update-consent.js";
import settingThemeUpdateConfig from "./setting/theme/update-config.js";
import setupComplete from "./setup/complete.js";
import setupConfirm from "./setup/confirm.js";
import shareCreate from "./share/create.js";
import shareDelete from "./share/delete.js";
import shareDeleteByResource from "./share/delete-by-resource.js";
import shareGetByResource from "./share/get-by-resource.js";
import shareResolve from "./share/resolve.js";
import shareUpdate from "./share/update.js";
import sharedCreate from "./shared/create.js";
import sharedDelete from "./shared/delete.js";
import sharedUpdate from "./shared/update.js";
import sharedPatch from "./shared/patch.js";
import sharedInitialize from "./shared/initialize.js";
import sharedUpdatePassword from "./shared/update-password.js";
import sharedVerifyPassword from "./shared/verify-password.js";
import twoFactorRecoveryRegenerate from "./two-factor/recovery-regenerate.js";
import twoFactorRemove from "./two-factor/remove.js";
import twoFactorSetupConfirm from "./two-factor/setup-confirm.js";
import twoFactorSetupStart from "./two-factor/setup-start.js";
import twoFactorStatus from "./two-factor/status.js";
import twoFactorVerify from "./two-factor/verify.js";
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
import webhookCreate from "./webhook/create.js";
import webhookDelete from "./webhook/delete.js";
import webhookSecretRegenerate from "./webhook/secret-regenerate.js";
import webhookTest from "./webhook/test.js";
import webhookUpdate from "./webhook/update.js";
import eventRun from "./event/run.js";
import { settingEvent, withEvent } from "./event/wrap.js";

/** the member hooks serve the custom resources built on the member template as well */
const memberResource = (args: any[]): string => args[1] ?? "member";

const hook = {
    "ai/chat": aiChat,
    "ai/complete": aiComplete,
    "ai/embed": aiEmbed,
    "ai/instance/get": aiInstanceGet,
    "ai/instance/list": aiInstanceList,
    "ai/stream": aiStream,
    "ai/structured": aiStructured,
    "ai/tool/register": aiToolRegister,
    "ai_instance/create": withEvent("create", { resource: "ai_instance" }, aiInstanceCreate),
    "ai_instance/delete": withEvent("delete", { resource: "ai_instance" }, aiInstanceDelete),
    "ai_instance/models": aiInstanceModels,
    "ai_instance/test": aiInstanceTest,
    "ai_instance/update": withEvent("update", { resource: "ai_instance", snapshot: takeInstanceSnapshot }, aiInstanceUpdate),
    "api/create": withEvent("create", { resource: "api" }, apiCreate),
    "api/delete": withEvent("delete", { resource: "api" }, apiDelete),
    "api/update": withEvent("update", { resource: "api" }, apiUpdate),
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
    "article/create": withEvent("create", { resource: "article" }, articleCreate),
    "article/delete": withEvent("delete", { resource: "article" }, articleDelete),
    "article/update": withEvent("update", { resource: "article" }, articleUpdate),
    "article/stock/check": async (item: StockItem[]) => articleStockCheck(item),
    "article/stock/reserve": articleStockReserve,
    "article/stock/release": articleStockRelease,
    "backup/create": withEvent("create", { resource: "backup" }, backupCreate),
    "backup/delete": withEvent("delete", { resource: "backup" }, backupDelete),
    "backup/restore": backupRestore,
    "backup/run": backupRun,
    "backup/target/test": backupTargetTest,
    "browser/screenshot": browserScreenshot,
    "business/create": withEvent("create", { resource: "business" }, businessCreate),
    "business/delete": withEvent("delete", { resource: "business" }, businessDelete),
    "business/update": withEvent("update", { resource: "business" }, businessUpdate),
    "cache/get-resource": cacheGetResource,
    "cache/get-resource-by-key": cacheGetResourceByKey,
    "cart/add-article": cartAddArticle,
    "cart/checkout": orderCreateFromCart,
    "cart/create": cartCreate,
    "cart/clear": cartClear,
    "cart/delete": cartDelete,
    "cart/delete-by-owner": cartDeleteByOwner,
    "cart/delete-article": cartDeleteArticle,
    "cart/remove-article": cartRemoveArticle,
    "cart/get": cartGet,
    "cart/get-by-owner": cartGetByOwner,
    "cart/initialize": cartInitialize,
    "cart/set-amount": cartSetAmount,
    "cart/set-article": cartSetArticle,
    "cart/set-voucher": cartSetVoucher,
    "collection/create": withEvent("create", { resource: "collection" }, collectionCreate),
    "collection/delete": withEvent("delete", { resource: "collection" }, collectionDelete),
    "collection/update": withEvent("update", { resource: "collection" }, collectionUpdate),
    "cookie/consent": cookieConsent,
    "cookie/create": withEvent("create", { resource: "cookie" }, cookieCreate),
    "cookie/delete": withEvent("delete", { resource: "cookie" }, cookieDelete),
    "cookie/update": withEvent("update", { resource: "cookie" }, cookieUpdate),
    "event/create": eventCreate,
    "event/delete": eventDelete,
    "event/delete-by-resource": eventDeleteByResource,
    "event/get-by-resource": eventGetByResource,
    "event/run": eventRun,
    "event/update": eventUpdate,
    "country/create": withEvent("create", { resource: "country" }, countryCreate),
    "country/delete": withEvent("delete", { resource: "country" }, countryDelete),
    "country/update": withEvent("update", { resource: "country" }, countryUpdate),
    "currency/create": withEvent("create", { resource: "currency" }, currencyCreate),
    "currency/delete": withEvent("delete", { resource: "currency" }, currencyDelete),
    "currency/update": withEvent("update", { resource: "currency" }, currencyUpdate),
    "export/resource/create": exportResourceCreate,
    "field/create": withEvent("create", { resource: "field" }, fieldCreate),
    "field/delete": withEvent("delete", { resource: "field" }, fieldDelete),
    "field/extract": fieldExtract,
    "field/initialize": fieldInitialize,
    "field/multi-media/create": fieldMultiMediaCreate,
    "field/multi-media/delete": fieldMultiMediaDelete,
    "field/multi-media/get": fieldMultiMediaGet,
    "field/update": withEvent("update", { resource: "field" }, fieldUpdate),
    "field/validate-property": fieldValidateProperty,
    "file/file/create-directory": fileFileCreateDirectory,
    "file/file/create-file": fileFileCreateFile,
    "file/media/create-directory": fileMediaCreateDirectory,
    "file/media/create-file": fileMediaCreateFile,
    "file/media/get": fileMediaGet,
    "file/media/get-for-resource": fileMediaGetForResource,
    "file/media/get-original": fileMediaGetOriginal,
    "file/media/delete-for-resource": fileMediaDeleteForResource,
    "file/shared/delete": fileSharedDelete,
    "file/shared/move": fileSharedMove,
    "file/shared/replace": fileSharedReplace,
    "file/shared/update": fileSharedUpdate,
    "file/shared/get-recurring": fileSharedGetRecurring,
    "file/table/create": fileTableCreate,
    "file/table/read": fileTableRead,
    "file/theme/create": fileThemeCreate,
    "global/create": withEvent("create", { resource: "global" }, globalCreate),
    "global/delete": withEvent("delete", { resource: "global" }, globalDelete),
    "global/update": withEvent("update", { resource: "global" }, globalUpdate),
    "guest/create": guestCreate,
    "guest/delete": guestDelete,
    "guest/update": guestUpdate,
    "guest/set-data": guestSetData,
    "import/resource/create": importResourceCreate,
    "import/resource/validate": importResourceValidate,
    "linkage/refresh": linkageRefresh,
    "locale/initialize": localeInitialize,
    "locale/update": localeUpdate,
    "mailbox/create": withEvent("create", { resource: "mailbox" }, mailboxCreate),
    "mailbox/update": withEvent("update", { resource: "mailbox" }, mailboxUpdate),
    "mailbox/delete": withEvent("delete", { resource: "mailbox" }, mailboxDelete),
    "member/create": withEvent("create", { resource: memberResource }, memberCreate),
    "member/delete": withEvent("delete", { resource: memberResource }, memberDelete),
    "member/export": memberExport,
    "member/update": withEvent("update", { resource: memberResource }, memberUpdate),
    "membership/create": withEvent("create", { resource: "membership" }, membershipCreate),
    "membership/delete": withEvent("delete", { resource: "membership" }, membershipDelete),
    "membership/update": withEvent("update", { resource: "membership" }, membershipUpdate),
    "member_access/update": memberAccessUpdate,
    "navigation/create": withEvent("create", { resource: "navigation" }, navigationCreate),
    "navigation/delete": withEvent("delete", { resource: "navigation" }, navigationDelete),
    "navigation/initialize": navigationInitialize,
    "navigation/update": withEvent("update", { resource: "navigation" }, navigationUpdate),
    "order/cancel": orderCancel,
    "order/create": withEvent("create", { resource: "order" }, orderCreate),
    "order/create-from-cart": orderCreateFromCart,
    "order/invoice/cancel": orderInvoiceCancel,
    "order/invoice/create": orderInvoiceCreate,
    "order/invoice/get-pdf": orderInvoiceGetPdf,
    "order/update": withEvent("update", { resource: "order" }, orderUpdate),
    "order/update-status": orderUpdateStatus,
    "passkey/delete": passkeyDelete,
    "passkey/get-by-resource": passkeyGetByResource,
    "passkey/link": passkeyLink,
    "passkey/registration/options": passkeyRegistrationOptions,
    "passkey/registration/verify": passkeyRegistrationVerify,
    "page/create": withEvent("create", { resource: "page" }, pageCreate),
    // the resource code prepares custom resources built on the page template, which are recorded as such
    "page/delete": withoutRevision("page", withEvent("delete", { resource: args => args[1] ?? "page" }, pageDelete)),
    "page/update": withRevision("page", withEvent("update", { resource: "page" }, pageUpdate)),
    "page/initialize": pageInitialize,
    "payment/create": withEvent("create", { resource: "payment", created_by: args => args[1]?.created_by }, paymentCreate),
    "payment/update": paymentUpdate,
    "payment/delete": paymentDelete,
    "payment_method/create": withEvent("create", { resource: "payment_method" }, paymentMethodCreate),
    "payment_method/update": withEvent("update", { resource: "payment_method" }, paymentMethodUpdate),
    "payment_method/delete": withEvent("delete", { resource: "payment_method" }, paymentMethodDelete),
    "payment_method/paypal/get-access-token": paymentMethodPayPalGetAccessToken,
    "payment_method/paypal/create-order": paymentMethodPayPalCreateOrder,
    "payment_method/paypal/get-script-tag": paymentMethodPayPalGetScriptTag,
    "payment_method/paypal/get-article-script-tag":
        paymentMethodPayPalGetArticleScriptTag,
    "payment_method/paypal/get-cart-script-tag":
        paymentMethodPayPalGetCartScriptTag,
    "payment_method/paypal/get-order-confirmation":
        paymentMethodPayPalGetOrderConfirmation,
    // subscriptions - a plan per article, paid every period (see the docs of each hook)
    "payment_method/paypal/create-plan": paymentMethodPayPalCreatePlan,
    "payment_method/paypal/get-subscription": paymentMethodPayPalGetSubscription,
    "payment_method/paypal/cancel-subscription": paymentMethodPayPalCancelSubscription,
    "payment_method/paypal/verify-webhook": paymentMethodPayPalVerifyWebhook,
    "payment_method/paypal/get-subscription-button-tag": paymentMethodPayPalGetSubscriptionButtonTag,
    "payment_method/stripe/create-checkout": paymentMethodStripeCreateCheckout,
    "payment_method/stripe/create-price": paymentMethodStripeCreatePrice,
    "payment_method/stripe/create-subscription-checkout": paymentMethodStripeCreateSubscriptionCheckout,
    "payment_method/stripe/get-checkout": paymentMethodStripeGetCheckout,
    "payment_method/stripe/get-subscription": paymentMethodStripeGetSubscription,
    "payment_method/stripe/cancel-subscription": paymentMethodStripeCancelSubscription,
    "payment_method/stripe/verify-webhook": paymentMethodStripeVerifyWebhook,
    "policy/create": withEvent("create", { resource: "policy" }, policyCreate),
    "policy/delete": withEvent("delete", { resource: "policy" }, policyDelete),
    "policy/update": withEvent("update", { resource: "policy" }, policyUpdate),
    "policy/verify": policyVerify,
    "post/create": withEvent("create", { resource: "post" }, postCreate),
    "post/update": withRevision("post", withEvent("update", { resource: "post" }, postUpdate)),
    "post/delete": withoutRevision("post", withEvent("delete", { resource: "post" }, postDelete)),
    "subscription/create": withEvent("create", { resource: "subscription" }, subscriptionCreate),
    "subscription/update": withEvent("update", { resource: "subscription" }, subscriptionUpdate),
    "subscription/delete": withEvent("delete", { resource: "subscription" }, subscriptionDelete),
    "subscription/get": subscriptionGet,
    "subscription/get-by-resource": subscriptionGetByResource,
    "subscription/ensure-plan": subscriptionEnsurePlan,
    "subscription/start": subscriptionStart,
    "subscription/confirm": subscriptionConfirm,
    "subscription/sync": subscriptionSync,
    "subscription/cancel": subscriptionCancel,
    "subscription/handle-webhook": subscriptionHandleWebhook,
    "voucher/create": withEvent("create", { resource: "voucher" }, voucherCreate),
    "voucher/update": withEvent("update", { resource: "voucher" }, voucherUpdate),
    "voucher/delete": withEvent("delete", { resource: "voucher" }, voucherDelete),
    "voucher/get": voucherGet,
    "voucher/list": voucherList,
    "voucher/validate": voucherValidate,
    "voucher/redeem": voucherRedeem,
    "voucher/get-redemptions": voucherGetRedemptions,
    "voucher/calculate": voucherCalculate,
    "publication/execute": publicationExecute,
    "publication/schedule": publicationSchedule,
    "background_job/cancel": backgroundJobCancel,
    "background_job/get": backgroundJobGet,
    "background_job/list": backgroundJobList,
    "background_job/resume": backgroundJobResume,
    "background_job/retry": backgroundJobRetry,
    "background_job/start": backgroundJobStart,
    "schedule_job/list": scheduleJobList,
    "schedule_job/run": scheduleJobRun,
    "revision/compare": revisionCompare,
    "revision/list": revisionList,
    "revision/restore": revisionRestore,
    "promotion/create": withEvent("create", { resource: "promotion" }, promotionCreate),
    "promotion/delete": withEvent("delete", { resource: "promotion" }, promotionDelete),
    "promotion/update": withEvent("update", { resource: "promotion" }, promotionUpdate),
    "render/site": renderSite,
    "render/barcode": renderBarcode,
    "render/qr-code": renderQrCode,
    "password/reset/execute": passwordResetExecute,
    "password/reset/request": passwordResetRequest,
    "password/reset/verify": passwordResetVerify,
    "resource/create": withEvent("create", { resource: "resource" }, resourceCreate),
    "resource/delete": withEvent("delete", { resource: "resource" }, resourceDelete),
    "resource/initialize": resourceInitialize,
    "resource/update": withEvent("update", { resource: "resource" }, resourceUpdate),
    "role/create": withEvent("create", { resource: "role" }, roleCreate),
    "role/delete": withEvent("delete", { resource: "role" }, roleDelete),
    "role/update": withEvent("update", { resource: "role" }, roleUpdate),
    "script/create": withEvent("create", { resource: "script" }, scriptCreate),
    "script/delete": withEvent("delete", { resource: "script" }, scriptDelete),
    "script/update": withEvent("update", { resource: "script" }, scriptUpdate),
    "search/backend": searchBackend,
    "search/frontend": searchFrontend,
    "search/register": searchRegister,
    "section/create": withEvent("create", { resource: "section" }, sectionCreate),
    "section/delete": withEvent("delete", { resource: "section" }, sectionDelete),
    "section/update": withEvent("update", { resource: "section" }, sectionUpdate),
    "session/private/validate": sessionPrivateValidate,
    "session/signin/code": sessionSigninCode,
    "session/signin/execute": sessionSigninExecute,
    "session/signin/request": sessionSigninRequest,
    "session/signin/validate": sessionSigninValidate,
    "session/signin/two-factor": sessionSigninTwoFactor,
    "session/signin/verify": sessionSigninVerify,
    "session/signin/webauthn/options": sessionSigninWebauthnOptions,
    "session/signin/webauthn/verify": sessionSigninWebauthnVerify,
    "session/signup/code": sessionSignupCode,
    "session/signup/execute": sessionSignupExecute,
    "session/signup/request": sessionSignupRequest,
    "session/signup/verify": sessionSignupVerify,
    "setting/core/update-access": withEvent("update", settingEvent(["core", "access"], args => args[1]), settingCoreUpdateAccess),
    "setting/core/update-brand": withEvent("update", settingEvent(["core", "brand"]), settingCoreUpdateBrand),
    "setting/core/update-image": withEvent("update", settingEvent(["core", "image"], args => args[1]), settingCoreUpdateImage),
    "setting/core/update-language": withEvent("update", settingEvent(["core", "language"]), settingCoreUpdateLanguage),
    "setting/core/update-link": withEvent("update", settingEvent(["core", "link"]), settingCoreUpdateLink),
    "setting/core/update-article": withEvent("update", settingEvent(["core", "article"], args => args[1]), settingCoreUpdateArticle),
    "setting/core/update-router": withEvent("update", settingEvent(["core", "router"], args => args[1]), settingCoreUpdateRouter),
    "setting/core/update-maintenance": withEvent("update", settingEvent(["core", "status"], args => args[1]), settingCoreUpdateMaintenance),
    "setting/core/update-order": withEvent("update", settingEvent(["core", "order"], args => args[1]), settingCoreUpdateOrder),
    "setting/core/update-backup": withEvent("update", settingEvent(["core", "backup"], args => args[1]), settingCoreUpdateBackup),
    "setting/core/update-csp": withEvent("update", settingEvent(["core", "security"], args => args[1]), settingCoreUpdateCsp),
    "setting/core/update-invoice": withEvent("update", settingEvent(["core", "invoice"], args => args[1]), settingCoreUpdateInvoice),
    "setting/core/update-linkage": withEvent("update", settingEvent(["core", "linkage"], args => args[1]), settingCoreUpdateLinkage),
    "setting/core/update-seo": withEvent("update", settingEvent(["core", "seo"], args => args[1]), settingCoreUpdateSeo),
    "setting/core/update-social": withEvent("update", settingEvent(["core", "social"]), settingCoreUpdateSocial),
    "setting/theme/update-view-mapping": withEvent("update", settingEvent(["theme", "view"]), settingThemeUpdateViewMapping),
    "setting/theme/update-editor": withEvent("update", settingEvent(["theme", "editor"]), settingThemeUpdateEditor),
    "setting/theme/update-consent": withEvent("update", settingEvent(["theme", "consent"]), settingThemeUpdateConsent),
    "setting/theme/update-config": withEvent("update", settingEvent(["theme", "config"]), settingThemeUpdateConfig),
    "setup/complete": setupComplete,
    "setup/confirm": setupConfirm,
    "share/create": shareCreate,
    "share/delete": shareDelete,
    "share/delete-by-resource": shareDeleteByResource,
    "share/get-by-resource": shareGetByResource,
    "share/resolve": shareResolve,
    "share/update": shareUpdate,
    "shared/create": sharedCreate,
    "shared/delete": withoutRevision(null, sharedDelete),
    "shared/update": withRevision(null, sharedUpdate),
    "shared/patch": sharedPatch,
    "shared/update-password": sharedUpdatePassword,
    "shared/verify-password": sharedVerifyPassword,
    "two_factor/recovery-regenerate": twoFactorRecoveryRegenerate,
    "two_factor/remove": twoFactorRemove,
    "two_factor/setup-confirm": twoFactorSetupConfirm,
    "two_factor/setup-start": twoFactorSetupStart,
    "two_factor/status": twoFactorStatus,
    "two_factor/verify": twoFactorVerify,
    "shared/initialize": sharedInitialize,
    "tag/create": withEvent("create", { resource: "tag" }, tagCreate),
    "tag/delete": withEvent("delete", { resource: "tag" }, tagDelete),
    "tag/update": withEvent("update", { resource: "tag" }, tagUpdate),
    "tax_rate/create": withEvent("create", { resource: "tax_rate" }, taxRateCreate),
    "tax_rate/delete": withEvent("delete", { resource: "tax_rate" }, taxRateDelete),
    "tax_rate/update": withEvent("update", { resource: "tax_rate" }, taxRateUpdate),
    "template/create": withEvent("create", { resource: "template" }, templateCreate),
    "template/initialize": templateInitialize,
    "template/delete": withoutRevision("template", withEvent("delete", { resource: "template" }, templateDelete)),
    "template/update": withRevision("template", withEvent("update", { resource: "template" }, templateUpdate)),
    "template/validate": templateValidate,
    "token/create": tokenCreate,
    "token/delete": tokenDelete,
    "token/access/create": tokenAccessCreate,
    "token/access/get-by-resource": tokenAccessGetByResource,
    "token/access/verify": tokenAccessVerify,
    "token/generic/create": tokenGenericCreate,
    "token/generic/get-by-resource": tokenGenericGetByResource,
    "token/generic/verify": tokenGenericVerify,
    "unit/create": withEvent("create", { resource: "unit" }, unitCreate),
    "unit/delete": withEvent("delete", { resource: "unit" }, unitDelete),
    "unit/update": withEvent("update", { resource: "unit" }, unitUpdate),
    "theme/set-active": withEvent("update", { resource: "theme", keys: () => ["active"] }, themeSetActive),
    "user/create": withEvent("create", { resource: "user" }, userCreate),
    "user/delete": withEvent("delete", { resource: "user" }, userDelete),
    "user/update": withEvent("update", { resource: "user" }, userUpdate),
    "utility/filter-internal-property": utilityFilterInternalProperty,
    "webhook/create": withEvent("create", { resource: "webhook" }, webhookCreate),
    "webhook/delete": withEvent("delete", { resource: "webhook" }, webhookDelete),
    "webhook/secret-regenerate": webhookSecretRegenerate,
    "webhook/test": webhookTest,
    "webhook/update": withEvent("update", { resource: "webhook" }, webhookUpdate)
};

export default hook;

/**
 * the hooks only the core calls - left out of the hooks listeners and extensions are handed
 */
export const hookInternal = [
    // only the webhook route of the payment methods calls it
    "subscription/handle-webhook",
    "api/route/backup/get",
    "api/route/backup/list",
    "api/route/backup/create",
    "api/route/backup/delete",
    "api/route/order/create",
    "api/route/resource/get",
    "api/route/resource/list",
    "api/route/resource/create",
    "api/route/resource/delete",
    "api/route/status/connection",
    "api/route/status/system",
    "api/route/process-result",
    "api/route/registered",
    "event/run",
    "field/extract",
    "field/validate-property",
    "guest/create",
    // only an admin in the backend sets these rules - an extension declares its own, see utility.memberAccess
    "member_access/update",
    "guest/delete",
    "guest/update",
    "guest/set-data",
    "linkage/refresh",
    "render/site",
    "session/private/validate",
    "session/signin/verify",
    "session/signin/webauthn/options",
    "session/signin/webauthn/verify",
    "session/signup/verify"
] as const satisfies readonly (keyof typeof hook)[];

/** the hooks listeners and extensions are handed - every hook but the internal ones */
export type HookPublic = Omit<typeof hook, (typeof hookInternal)[number]>;

/**
 * the hooks listeners and extensions are handed: a frozen copy without the internal ones, so that
 * neither can call them nor replace a hook of the core by assigning to it
 */
export const hookPublic: HookPublic = Object.freeze(Object.fromEntries(
    Object.entries(hook).filter(([key]) => !(hookInternal as readonly string[]).includes(key))
)) as HookPublic;