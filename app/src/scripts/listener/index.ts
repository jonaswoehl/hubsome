import apiCreate from "./api/create.js";
import apiDelete from "./api/delete.js";
import apiDuplicate from "./api/duplicate.js";
import apiUpdate from "./api/update.js";
import apiTokenCreate from "./api/token-create.js";
import apiTokenDelete from "./api/token-delete.js";
import apiSetSelectResource from "./api/set-select-resource.js";
import articleCreate from "./article/create.js";
import articleDelete from "./article/delete.js";
import articleDuplicate from "./article/duplicate.js";
import articleImport from "./article/import.js";
import articleUpdate from "./article/update.js";
import backupCreate from "./backup/create.js";
import backupDownload from "./backup/download.js";
import backupInitialize from "./backup/initialize.js";
import backupRestore from "./backup/restore.js";
import backupPlanSave from "./backup/plan-save.js";
import backupRun from "./backup/run.js";
import backupTargetDelete from "./backup/target-delete.js";
import backupTargetSave from "./backup/target-save.js";
import backupTargetTest from "./backup/target-test.js";
import businessCreate from "./business/create.js";
import businessDelete from "./business/delete.js";
import businessDuplicate from "./business/duplicate.js";
import businessUpdate from "./business/update.js";
import collectionCreate from "./collection/create.js";
import collectionDelete from "./collection/delete.js";
import collectionDuplicate from "./collection/duplicate.js";
import collectionUpdate from "./collection/update.js";
import cookieCreate from "./cookie/create.js";
import cookieDelete from "./cookie/delete.js";
import cookieDuplicate from "./cookie/duplicate.js";
import cookieUpdate from "./cookie/update.js";
import coreCacheInitializeResource from "./core/cache/initialize-resource.js";
import countryCreate from "./country/create.js";
import countryDelete from "./country/delete.js";
import countryUpdate from "./country/update.js";
import currencyCreate from "./currency/create.js";
import currencyDelete from "./currency/delete.js";
import currencyUpdate from "./currency/update.js";
import emailCreate from "./email/create.js";
import emailDelete from "./email/delete.js";
import emailUpdate from "./email/update.js";
import fieldCreate from "./field/create.js";
import fieldDelete from "./field/delete.js";
import fieldDuplicate from "./field/duplicate.js";
import fieldUpdate from "./field/update.js";
import fieldFileInitialize from "./field/file/initialize.js";
import fieldMultiMediaDelete from "./field/multi-media/delete.js";
import fileCreateFileDirectory from "./file/create-file-directory.js";
import fileCreateMediaDirectory from "./file/create-media-directory.js";
import fileDelete from "./file/delete.js";
import fileDeleteMedia from "./file/delete-media.js";
import fileUploadFile from "./file/upload-file.js";
import fileUploadMedia from "./file/upload-media.js";
import fileUploadTheme from "./file/upload-theme.js";
import fileNavigateBrowser from "./file/navigate-browser.js";
import fileRenderInformation from "./file/render-information.js";
import fileUpdate from "./file/update.js";
import globalCreate from "./global/create.js";
import globalDelete from "./global/delete.js";
import globalDuplicate from "./global/duplicate.js";
import globalUpdate from "./global/update.js";
import localeUpdate from "./locale/update.js";
import aiAssistant from "./ai/assistant.js";
import aiRefresh from "./ai/refresh.js";
import aiSeoAudit from "./ai/seo-audit.js";
import aiSeoSuggest from "./ai/seo-suggest.js";
import aiText from "./ai/text.js";
import aiTranslateAll from "./ai/translate-all.js";
import aiTranslateLocale from "./ai/translate-locale.js";
import aiTranslateTerm from "./ai/translate-term.js";
import aiInstanceCreate from "./ai_instance/create.js";
import aiInstanceDelete from "./ai_instance/delete.js";
import aiInstanceDuplicate from "./ai_instance/duplicate.js";
import aiInstanceModels from "./ai_instance/models.js";
import aiInstanceTest from "./ai_instance/test.js";
import aiInstanceUpdate from "./ai_instance/update.js";
import mailboxCreate from "./mailbox/create.js";
import mailboxDelete from "./mailbox/delete.js";
import mailboxDuplicate from "./mailbox/duplicate.js";
import mailboxUpdate from "./mailbox/update.js";
import memberCreate from "./member/create.js";
import memberDelete from "./member/delete.js";
import memberDuplicate from "./member/duplicate.js";
import memberExport from "./member/export.js";
import memberUpdate from "./member/update.js";
import membershipCreate from "./membership/create.js";
import membershipDelete from "./membership/delete.js";
import membershipUpdate from "./membership/update.js";
import initializeAdopt from "./initialize/adopt.js";
import initializeCompare from "./initialize/compare.js";
import initializeDismiss from "./initialize/dismiss.js";
import navigationCreate from "./navigation/create.js";
import navigationDelete from "./navigation/delete.js";
import navigationDuplicate from "./navigation/duplicate.js";
import navigationUpdate from "./navigation/update.js";
import orderCancel from "./order/cancel.js";
import publicationSchedule from "./publication/schedule.js";
import backgroundJobCancel from "./background_job/cancel.js";
import backgroundJobRefresh from "./background_job/refresh.js";
import backgroundJobResume from "./background_job/resume.js";
import backgroundJobRetry from "./background_job/retry.js";
import backgroundJobStart from "./background_job/start.js";
import scheduleJobRun from "./schedule_job/run.js";
import revisionCompare from "./revision/compare.js";
import revisionLoad from "./revision/load.js";
import revisionRestore from "./revision/restore.js";
import orderCancelInvoice from "./order/cancel-invoice.js";
import orderCreateInvoice from "./order/create-invoice.js";
import orderDownloadInvoice from "./order/download-invoice.js";
import orderCreate from "./order/create.js";
import orderDelete from "./order/delete.js";
import orderUpdate from "./order/update.js";
import orderUpdateStatus from "./order/update-status.js";
import pageCreate from "./page/create.js";
import pageDelete from "./page/delete.js";
import pageDuplicate from "./page/duplicate.js";
import pageUpdate from "./page/update.js";
import passkeyDelete from "./passkey/delete.js";
import paymentMethodCreate from "./payment_method/create.js";
import paymentMethodUpdate from "./payment_method/update.js";
import paymentMethodDelete from "./payment_method/delete.js";
import paymentMethodDuplicate from "./payment_method/duplicate.js";
import policyCreate from "./policy/create.js";
import policyDelete from "./policy/delete.js";
import policyDuplicate from "./policy/duplicate.js";
import policyUpdate from "./policy/update.js";
import policyUpdateFilterResource from "./policy/update-filter-resource.js";
import postCreate from "./post/create.js";
import postDelete from "./post/delete.js";
import postDuplicate from "./post/duplicate.js";
import postUpdate from "./post/update.js";
import promotionCreate from "./promotion/create.js";
import promotionDelete from "./promotion/delete.js";
import promotionDuplicate from "./promotion/duplicate.js";
import promotionUpdate from "./promotion/update.js";
import subscriptionCreate from "./subscription/create.js";
import subscriptionUpdate from "./subscription/update.js";
import subscriptionDelete from "./subscription/delete.js";
import subscriptionSync from "./subscription/sync.js";
import subscriptionCancel from "./subscription/cancel.js";
import voucherCreate from "./voucher/create.js";
import voucherDelete from "./voucher/delete.js";
import voucherDuplicate from "./voucher/duplicate.js";
import voucherUpdate from "./voucher/update.js";
import resourceCreate from "./resource/create.js";
import resourceCreateItem from "./resource/create-item.js";
import resourceDelete from "./resource/delete.js";
import resourceDuplicate from "./resource/duplicate.js";
import resourceUpdate from "./resource/update.js";
import resourceMemberAccessUpdate from "./resource/member-access-update.js";
import roleCreate from "./role/create.js";
import roleDelete from "./role/delete.js";
import roleDuplicate from "./role/duplicate.js";
import roleUpdate from "./role/update.js";
import scriptCreate from "./script/create.js";
import scriptDelete from "./script/delete.js";
import scriptDuplicate from "./script/duplicate.js";
import scriptUpdate from "./script/update.js";
import settingBackendUpdateTheme from "./setting/backend/update_theme.js";
import settingCoreRefreshLinkage from "./setting/core/refresh-linkage.js";
import settingCoreUpdateAccess from "./setting/core/update-access.js";
import shareDelete from "./share/delete.js";
import shareUpdate from "./share/update.js";
import settingCoreUpdateArticle from "./setting/core/update-article.js";
import settingCoreUpdateMaintenance from "./setting/core/update-maintenance.js";
import settingCoreUpdateOrder from "./setting/core/update-order.js";
import settingCoreUpdateCsp from "./setting/core/update-csp.js";
import settingCoreUpdateInvoice from "./setting/core/update-invoice.js";
import settingCorePreviewOrder from "./setting/core/preview-order.js";
import settingCoreUpdateRouter from "./setting/core/update-router.js";
import settingCoreUpdateBrand from "./setting/core/update_brand.js";
import settingCoreUpdateImage from "./setting/core/update-image.js";
import settingCoreUpdateLanguage from "./setting/core/update_language.js";
import settingCoreUpdateLink from "./setting/core/update_link.js";
import settingCoreUpdateLinkage from "./setting/core/update_linkage.js";
import settingCoreUpdateSeo from "./setting/core/update-seo.js";
import settingCoreUpdateSocial from "./setting/core/update_social.js";
import settingSystemRefreshResourceUsage from "./setting/system/refresh-resource-usage.js";
import settingThemeUpdateViewMapping from "./setting/theme/update-view-mapping.js";
import settingThemeUpdateEditor from "./setting/theme/update-editor.js";
import settingThemeUpdateConsent from "./setting/theme/update-consent.js";
import settingThemeUpdateConfig from "./setting/theme/update-config.js";
import settingThemePreviewConfig from "./setting/theme/preview-config.js";
import settingThemeSetActive from "./setting/theme/set-active.js";
import settingThemeInitialize from "./setting/theme/initialize.js";
import setupCreateMailbox from "./setup/create-mailbox.js";
import setupCreateUser from "./setup/create-user.js";
import setupSetLanguage from "./setup/set-language.js";
import setupSetLink from "./setup/set-link.js";
import sharedCreate from "./shared/create.js";
import sharedDelete from "./shared/delete.js";
import sharedDuplicate from "./shared/duplicate.js";
import sharedUpdate from "./shared/update.js";
import sharedImport from "./shared/import.js";
import sharedExport from "./shared/export.js";
import sharedSearch from "./shared/search.js";
import sharedPaginationSetFilter from "./shared/pagination/set-filter.js";
import sharedPaginationSetSearch from "./shared/pagination/set-search.js";
import sharedPaginationSetView from "./shared/pagination/set-view.js";
import sharedPaginationSetExtended from "./shared/pagination/set-extended.js";
import sharedPaginationSetLimit from "./shared/pagination/set-limit.js";
import sharedPaginationSetPage from "./shared/pagination/set-page.js";
import sharedPreviewContent from "./shared/preview-content.js";
import sharedPreviewItem from "./shared/preview-item.js";
import sharedSet from "./shared/set.js";
import sharedIdentifierValidate from "./shared/identifier/validate.js";
import sharedSlugValidate from "./shared/slug/validate.js";
import signinReset from "./signin/reset.js";
import signinRequest from "./signin/request.js";
import signinTwoFactor from "./signin/two-factor.js";
import mePassword from "./me/password.js";
import meSessionEnd from "./me/session-end.js";
import meUpdate from "./me/update.js";
import meTwoFactor from "./me/two-factor.js";
import twoFactorReset from "./two-factor/reset.js";
import tagCreate from "./tag/create.js";
import tagDelete from "./tag/delete.js";
import tagDuplicate from "./tag/duplicate.js";
import tagUpdate from "./tag/update.js";
import taxRateCreate from "./tax_rate/create.js";
import taxRateDelete from "./tax_rate/delete.js";
import taxRateDuplicate from "./tax_rate/duplicate.js";
import taxRateUpdate from "./tax_rate/update.js";
import templateCreate from "./template/create.js";
import templateDelete from "./template/delete.js";
import templateDuplicate from "./template/duplicate.js";
import templatePreview from "./template/preview.js";
import templateSendTest from "./template/send-test.js";
import templateUpdate from "./template/update.js";
import tokenCreate from "./token/create.js";
import tokenDelete from "./token/delete.js";
import unitCreate from "./unit/create.js";
import unitDelete from "./unit/delete.js";
import unitDuplicate from "./unit/duplicate.js";
import unitUpdate from "./unit/update.js";
import userConigSetLayoutAsideOpen from "./user/config/set-layout-aside-open.js";
import userConigSetLayoutNavigationOpen from "./user/config/set-layout-navigation-open.js";
import userCreate from "./user/create.js";
import userDelete from "./user/delete.js";
import userDuplicate from "./user/duplicate.js";
import userUpdate from "./user/update.js";
import webhookCreate from "./webhook/create.js";
import webhookDelete from "./webhook/delete.js";
import webhookDuplicate from "./webhook/duplicate.js";
import webhookSecretRegenerate from "./webhook/secret-regenerate.js";
import webhookSecretReveal from "./webhook/secret-reveal.js";
import webhookTest from "./webhook/test.js";
import webhookUpdate from "./webhook/update.js";

export default {
    "api/create": apiCreate,
    "api/delete": apiDelete,
    "api/duplicate": apiDuplicate,
    "api/update": apiUpdate,
    "api/token-create": apiTokenCreate,
    "api/token-delete": apiTokenDelete,
    "api/set-select-resource": apiSetSelectResource,
    "article/create": articleCreate,
    "article/delete": articleDelete,
    "article/duplicate": articleDuplicate,
    "article/import": articleImport,
    "article/update": articleUpdate,
    "backup/create": backupCreate,
    "backup/download": backupDownload,
    "backup/initialize": backupInitialize,
    "backup/restore": backupRestore,
    "backup/plan-save": backupPlanSave,
    "backup/run": backupRun,
    "backup/target-delete": backupTargetDelete,
    "backup/target-save": backupTargetSave,
    "backup/target-test": backupTargetTest,
    "business/create": businessCreate,
    "business/delete": businessDelete,
    "business/duplicate": businessDuplicate,
    "business/update": businessUpdate,
    "collection/create": collectionCreate,
    "collection/delete": collectionDelete,
    "collection/duplicate": collectionDuplicate,
    "collection/update": collectionUpdate,
    "cookie/create": cookieCreate,
    "cookie/delete": cookieDelete,
    "cookie/duplicate": cookieDuplicate,
    "cookie/update": cookieUpdate,
    "core/cache/initialize-resource": coreCacheInitializeResource,
    "country/create": countryCreate,
    "country/delete": countryDelete,
    "country/update": countryUpdate,
    "currency/create": currencyCreate,
    "currency/delete": currencyDelete,
    "currency/update": currencyUpdate,
    "email/create": emailCreate,
    "email/delete": emailDelete,
    "email/update": emailUpdate,
    "field/create": fieldCreate,
    "field/delete": fieldDelete,
    "field/duplicate": fieldDuplicate,
    "field/update": fieldUpdate,
    "field/file/initialize": fieldFileInitialize,
    "field/multi-media/delete": fieldMultiMediaDelete,
    "file/upload-file": fileUploadFile,
    "file/upload-media": fileUploadMedia,
    "file/upload-theme": fileUploadTheme,
    "file/create-file-directory": fileCreateFileDirectory,
    "file/create-media-directory": fileCreateMediaDirectory,
    "file/delete": fileDelete,
    "file/delete-media": fileDeleteMedia,
    "file/navigate-browser": fileNavigateBrowser,
    "file/render-information": fileRenderInformation,
    "file/update": fileUpdate,
    "global/create": globalCreate,
    "global/delete": globalDelete,
    "global/duplicate": globalDuplicate,
    "global/update": globalUpdate,
    "locale/update": localeUpdate,
    "ai/assistant": aiAssistant,
    "ai/refresh": aiRefresh,
    "ai/seo-audit": aiSeoAudit,
    "ai/seo-suggest": aiSeoSuggest,
    "ai/text": aiText,
    "ai/translate-all": aiTranslateAll,
    "ai/translate-locale": aiTranslateLocale,
    "ai/translate-term": aiTranslateTerm,
    "ai_instance/create": aiInstanceCreate,
    "ai_instance/delete": aiInstanceDelete,
    "ai_instance/duplicate": aiInstanceDuplicate,
    "ai_instance/models": aiInstanceModels,
    "ai_instance/test": aiInstanceTest,
    "ai_instance/update": aiInstanceUpdate,
    "mailbox/create": mailboxCreate,
    "mailbox/delete": mailboxDelete,
    "mailbox/duplicate": mailboxDuplicate,
    "mailbox/update": mailboxUpdate,
    "member/create": memberCreate,
    "member/delete": memberDelete,
    "member/duplicate": memberDuplicate,
    "member/export": memberExport,
    "member/update": memberUpdate,
    "membership/create": membershipCreate,
    "membership/delete": membershipDelete,
    "membership/update": membershipUpdate,
    "navigation/create": navigationCreate,
    "navigation/delete": navigationDelete,
    "navigation/duplicate": navigationDuplicate,
    "navigation/update": navigationUpdate,
    "initialize/adopt": initializeAdopt,
    "initialize/compare": initializeCompare,
    "initialize/dismiss": initializeDismiss,
    "publication/schedule": publicationSchedule,
    "background_job/cancel": backgroundJobCancel,
    "background_job/refresh": backgroundJobRefresh,
    "background_job/resume": backgroundJobResume,
    "background_job/retry": backgroundJobRetry,
    "background_job/start": backgroundJobStart,
    "schedule_job/run": scheduleJobRun,
    "revision/compare": revisionCompare,
    "revision/load": revisionLoad,
    "revision/restore": revisionRestore,
    "order/cancel": orderCancel,
    "order/cancel-invoice": orderCancelInvoice,
    "order/create-invoice": orderCreateInvoice,
    "order/download-invoice": orderDownloadInvoice,
    "order/create": orderCreate,
    "order/delete": orderDelete,
    "order/update": orderUpdate,
    "order/update-status": orderUpdateStatus,
    "page/create": pageCreate,
    "page/delete": pageDelete,
    "page/duplicate": pageDuplicate,
    "page/update": pageUpdate,
    "passkey/delete": passkeyDelete,
    "payment_method/create": paymentMethodCreate,
    "payment_method/update": paymentMethodUpdate,
    "payment_method/delete": paymentMethodDelete,
    "payment_method/duplicate": paymentMethodDuplicate,
    "policy/create": policyCreate,
    "policy/delete": policyDelete,
    "policy/duplicate": policyDuplicate,
    "policy/update": policyUpdate,
    "policy/update-filter-resource": policyUpdateFilterResource,
    "post/create": postCreate,
    "post/delete": postDelete,
    "post/duplicate": postDuplicate,
    "post/update": postUpdate,
    "promotion/create": promotionCreate,
    "promotion/delete": promotionDelete,
    "promotion/duplicate": promotionDuplicate,
    "promotion/update": promotionUpdate,
    "subscription/create": subscriptionCreate,
    "subscription/update": subscriptionUpdate,
    "subscription/delete": subscriptionDelete,
    "subscription/sync": subscriptionSync,
    "subscription/cancel": subscriptionCancel,
    "voucher/create": voucherCreate,
    "voucher/delete": voucherDelete,
    "voucher/duplicate": voucherDuplicate,
    "voucher/update": voucherUpdate,
    "resource/create": resourceCreate,
    "resource/create-item": resourceCreateItem,
    "resource/delete": resourceDelete,
    "resource/duplicate": resourceDuplicate,
    "resource/update": resourceUpdate,
    "resource/member-access-update": resourceMemberAccessUpdate,
    "role/create": roleCreate,
    "role/delete": roleDelete,
    "role/duplicate": roleDuplicate,
    "role/update": roleUpdate,
    "script/create": scriptCreate,
    "script/delete": scriptDelete,
    "script/duplicate": scriptDuplicate,
    "script/update": scriptUpdate,
    "setting/backend/update-theme": settingBackendUpdateTheme,
    "setting/core/refresh-linkage": settingCoreRefreshLinkage,
    "setting/core/update-access": settingCoreUpdateAccess,
    "setting/core/update-article": settingCoreUpdateArticle,
    "share/delete": shareDelete,
    "share/update": shareUpdate,
    "setting/core/update-maintenance": settingCoreUpdateMaintenance,
    "setting/core/update-order": settingCoreUpdateOrder,
    "setting/core/preview-order": settingCorePreviewOrder,
    "setting/core/update-csp": settingCoreUpdateCsp,
    "setting/core/update-invoice": settingCoreUpdateInvoice,
    "setting/core/update-router": settingCoreUpdateRouter,
    "setting/core/update-brand": settingCoreUpdateBrand,
    "setting/core/update-image": settingCoreUpdateImage,
    "setting/core/update-language": settingCoreUpdateLanguage,
    "setting/core/update-link": settingCoreUpdateLink,
    "setting/core/update-linkage": settingCoreUpdateLinkage,
    "setting/core/update-seo": settingCoreUpdateSeo,
    "setting/core/update-social": settingCoreUpdateSocial,
    "setting/system/refresh-resource-usage": settingSystemRefreshResourceUsage,
    "setting/theme/update-view-mapping": settingThemeUpdateViewMapping,
    "setting/theme/update-editor": settingThemeUpdateEditor,
    "setting/theme/update-consent": settingThemeUpdateConsent,
    "setting/theme/update-config": settingThemeUpdateConfig,
    "setting/theme/preview-config": settingThemePreviewConfig,
    "setting/theme/set-active": settingThemeSetActive,
    "setting/theme/initialize": settingThemeInitialize,
    "setup/create-mailbox": setupCreateMailbox,
    "setup/create-user": setupCreateUser,
    "setup/set-language": setupSetLanguage,
    "setup/set-link": setupSetLink,
    "shared/create": sharedCreate,
    "shared/delete": sharedDelete,
    "shared/duplicate": sharedDuplicate,
    "shared/update": sharedUpdate,
    "shared/import": sharedImport,
    "shared/export": sharedExport,
    "shared/search": sharedSearch,
    "shared/preview-content": sharedPreviewContent,
    "shared/preview-item": sharedPreviewItem,
    "shared/set": sharedSet,
    "shared/pagination/set-limit": sharedPaginationSetLimit,
    "shared/pagination/set-filter": sharedPaginationSetFilter,
    "shared/pagination/set-search": sharedPaginationSetSearch,
    "shared/pagination/set-view": sharedPaginationSetView,
    "shared/pagination/set-extended": sharedPaginationSetExtended,
    "shared/pagination/set-page": sharedPaginationSetPage,
    "shared/identifier/validate": sharedIdentifierValidate,
    "shared/slug/validate": sharedSlugValidate,
    "signin/reset": signinReset,
    "signin/request": signinRequest,
    "signin/two-factor": signinTwoFactor,
    "me/password": mePassword,
    "me/two-factor": meTwoFactor,
    "me/session-end": meSessionEnd,
    "me/update": meUpdate,
    "two-factor/reset": twoFactorReset,
    "tag/create": tagCreate,
    "tag/delete": tagDelete,
    "tag/duplicate": tagDuplicate,
    "tag/update": tagUpdate,
    "tax_rate/create": taxRateCreate,
    "tax_rate/delete": taxRateDelete,
    "tax_rate/duplicate": taxRateDuplicate,
    "tax_rate/update": taxRateUpdate,
    "template/create": templateCreate,
    "template/delete": templateDelete,
    "template/duplicate": templateDuplicate,
    "template/preview": templatePreview,
    "template/send-test": templateSendTest,
    "template/update": templateUpdate,
    "token/create": tokenCreate,
    "token/delete": tokenDelete,
    "unit/create": unitCreate,
    "unit/delete": unitDelete,
    "unit/duplicate": unitDuplicate,
    "unit/update": unitUpdate,
    "user/config/set-layout-aside-open": userConigSetLayoutAsideOpen,
    "user/config/set-layout-navigation-open": userConigSetLayoutNavigationOpen,
    "user/create": userCreate,
    "user/delete": userDelete,
    "user/duplicate": userDuplicate,
    "user/update": userUpdate,
    "webhook/create": webhookCreate,
    "webhook/delete": webhookDelete,
    "webhook/duplicate": webhookDuplicate,
    "webhook/secret-regenerate": webhookSecretRegenerate,
    "webhook/secret-reveal": webhookSecretReveal,
    "webhook/test": webhookTest,
    "webhook/update": webhookUpdate
};
