import type { DatabaseModule } from "@src/types/index.js";

import * as ai_chat from "@src/scripts/database/ai_chat/index.js";
import * as ai_instance from "@src/scripts/database/ai_instance/index.js";
import * as api from "@src/scripts/database/api/index.js";
import * as article from "@src/scripts/database/article/index.js";
import * as backup from "@src/scripts/database/backup/index.js";
import * as business from "@src/scripts/database/business/index.js";
import * as cart from "@src/scripts/database/cart/index.js";
import * as collection from "@src/scripts/database/collection/index.js";
import * as component from "@src/scripts/database/component/index.js";
import * as cookie from "@src/scripts/database/cookie/index.js";
import * as country from "@src/scripts/database/country/index.js";
import * as currency from "@src/scripts/database/currency/index.js";
import * as extension from "@src/scripts/database/extension/index.js";
import * as field from "@src/scripts/database/field/index.js";
import * as file from "@src/scripts/database/file/index.js";
import * as gender from "@src/scripts/database/gender/index.js";
import * as global from "@src/scripts/database/global/index.js";
import * as guest from "@src/scripts/database/guest/index.js";
import * as event from "@src/scripts/database/event/index.js";
import * as invoice from "@src/scripts/database/invoice/index.js";
import * as locale from "@src/scripts/database/locale/index.js";
import * as mailbox from "@src/scripts/database/mailbox/index.js";
import * as member from "@src/scripts/database/member/index.js";
import * as member_access from "@src/scripts/database/member_access/index.js";
import * as membership from "@src/scripts/database/membership/index.js";
import * as migration from "@src/scripts/database/migration/index.js";
import * as navigation from "@src/scripts/database/navigation/index.js";
import * as order from "@src/scripts/database/order/index.js";
import * as page from "@src/scripts/database/page/index.js";
import * as passkey from "@src/scripts/database/passkey/index.js";
import * as two_factor from "@src/scripts/database/two_factor/index.js";
import * as payment from "@src/scripts/database/payment/index.js";
import * as payment_method from "@src/scripts/database/payment_method/index.js";
import * as policy from "@src/scripts/database/policy/index.js";
import * as post from "@src/scripts/database/post/index.js";
import * as promotion from "@src/scripts/database/promotion/index.js";
import * as publication from "@src/scripts/database/publication/index.js";
import * as revision from "@src/scripts/database/revision/index.js";
import * as background_job from "@src/scripts/database/background_job/index.js";
import * as background_task from "@src/scripts/database/background_task/index.js";
import * as schedule_job from "@src/scripts/database/schedule_job/index.js";
import * as resource from "@src/scripts/database/resource/index.js";
import * as resource_has_resource from "@src/scripts/database/resource_has_resource/index.js";
import * as resource_initialize from "@src/scripts/database/resource_initialize/index.js";
import * as role from "@src/scripts/database/role/index.js";
import * as script from "@src/scripts/database/script/index.js";
import * as setting from "@src/scripts/database/setting/index.js";
import * as setup from "@src/scripts/database/setup/index.js";
import * as share from "@src/scripts/database/share/index.js";
import * as shared from "@src/scripts/database/shared/index.js";
import * as section from "@src/scripts/database/section/index.js";
import * as session from "@src/scripts/database/session/index.js";
import * as tag from "@src/scripts/database/tag/index.js";
import * as tax_rate from "@src/scripts/database/tax_rate/index.js";
import * as template from "@src/scripts/database/template/index.js";
import * as theme from "@src/scripts/database/theme/index.js";
import * as token from "@src/scripts/database/token/index.js";
import * as unit from "@src/scripts/database/unit/index.js";
import * as user from "@src/scripts/database/user/index.js";
import * as stock_reservation from "@src/scripts/database/stock_reservation/index.js";
import * as subscription from "@src/scripts/database/subscription/index.js";
import * as subscription_plan from "@src/scripts/database/subscription_plan/index.js";
import * as voucher from "@src/scripts/database/voucher/index.js";
import * as voucher_redemption from "@src/scripts/database/voucher_redemption/index.js";
import * as webhook from "@src/scripts/database/webhook/index.js";
import * as webhook_delivery from "@src/scripts/database/webhook_delivery/index.js";

const databases = {
    ai_chat,
    ai_instance,
    api,
    article,
    backup,
    business,
    cart,
    collection,
    component,
    cookie,
    country,
    currency,
    event,
    extension,
    field,
    file,
    gender,
    global,
    guest,
    invoice,
    locale,
    mailbox,
    member,
    member_access,
    membership,
    migration,
    navigation,
    order,
    page,
    passkey,
    payment,
    payment_method,
    policy,
    post,
    promotion,
    publication,
    resource,
    background_job,
    background_task,
    schedule_job,
    revision,
    resource_has_resource,
    resource_initialize,
    role,
    script,
    section,
    session,
    setting,
    setup,
    share,
    shared,
    tag,
    tax_rate,
    template,
    theme,
    token,
    two_factor,
    unit,
    user,
    stock_reservation,
    subscription,
    subscription_plan,
    voucher,
    voucher_redemption,
    webhook,
    webhook_delivery
};

/**
 * the module of a resource as far as it follows the conventions of `DatabaseModule` - null for a code that has none
 * (a custom resource). checked against every module here, so a module that breaks a convention does not compile.
 * `shared` is left out: it is no resource but the template of the custom ones, read with their code
 */
const { shared: _template, ...databaseResource } = databases;
const databaseModule: Record<string, DatabaseModule> = databaseResource;

export function getDatabaseModule(code: string): DatabaseModule | null {
    return Object.hasOwn(databaseModule, code) ? databaseModule[code] ?? null : null;
}

export default databases;
