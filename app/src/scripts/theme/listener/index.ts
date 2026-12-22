import set from "./set.js";
import cartAddArticle from "./cart/add-article.js";
import cartCheckout from "./cart/checkout.js";
import cartRemoveArticle from "./cart/remove-article.js";
import cartSetAmount from "./cart/set-amount.js";
import cartSetVoucher from "./cart/set-voucher.js";
import cookieConsent from "./cookie/consent.js";
import memberExport from "./member/export.js";
import orderDownloadInvoice from "./order/download-invoice.js";
import search from "./search.js";
import signinRequest from "./signin/request.js";
import signinRequestPrivateAccess from "./signin/request-private-access.js";
import signinTwoFactor from "./signin/two-factor.js";

export default {
    set: set,
    "cart/add-article": cartAddArticle,
    "cart/checkout": cartCheckout,
    "cart/remove-article": cartRemoveArticle,
    "cart/set-amount": cartSetAmount,
    "cart/set-voucher": cartSetVoucher,
    "cookie/consent": cookieConsent,
    "member/export": memberExport,
    "order/download-invoice": orderDownloadInvoice,
    "search": search,
    "signin/request": signinRequest,
    "signin/request-private-access": signinRequestPrivateAccess,
    "signin/two-factor": signinTwoFactor
};
