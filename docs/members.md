# Members

For administrators who manage members in the backend and for theme developers who build the signup, signin and
member pages of a website. It covers members, businesses and memberships, guests, the ways a member signs up and
signs in, password reset, two-factor authentication, sessions and devices, policies, share links, the mails hubsome
sends to members, what a signed-in member sees in a template, the events an extension can react to, and the
settings. What a member may read and write of the items of a resource, and how an app acts as a member through the
API, is in [member-access.md](member-access.md). Every field of members, businesses and the resources around them is
listed in [resources.md](resources.md#members-and-access).

## Contents

- [Member accounts](#member-accounts)
- [Businesses and memberships](#businesses-and-memberships)
- [Guests](#guests)
- [Sign-up](#sign-up)
- [Sign-in](#sign-in)
- [Password reset](#password-reset)
- [Two-factor authentication](#two-factor-authentication)
- [Sessions and devices](#sessions-and-devices)
- [Deleting an account](#deleting-an-account)
- [Policies](#policies)
- [Share links](#share-links)
- [Emails to members](#emails-to-members)
- [Exporting the data of a member](#exporting-the-data-of-a-member)
- [What a signed-in member sees](#what-a-signed-in-member-sees)
- [Events](#events)
- [Settings](#settings)

## Member accounts

A member is an account of the website: somebody who signs in on the frontend. Users are the accounts of the backend
and are described in [roles.md](roles.md).

| Field | Content |
|---|---|
| `email` | Unique. The address a member signs in with and gets mails at. There is no separate "verified" flag: clicking the link of the signup mail is the proof that the address belongs to the member. |
| `first_name`, `last_name` | Required. |
| `gender_uuid` | Optional. The setup seeds three genders (male, female, diverse, with a formal and an informal salutation each); more can be added in the backend. |
| `business_uuid` | Optional, one business. |
| `password` | Optional. Without one, the member signs in by link, code or passkey. Never shown; `has_password` says whether one is set. |
| `active` | A new member is inactive, unless created by a direct signup. Inactive members get no signin link, no code, no password signin, no password reset, and their app tokens are refused. |
| `slug`, `page_uuid`, `sitemap_exclude` | A member can have a page of their own on the website, like any custom resource. |
| `data` | A JSON value for per-member configuration of extensions. It never reaches a page or the member API. |
| custom fields | Fields defined in the backend for the resource `member`. |

When a member is read, hubsome adds `has_password`, `has_two_factor`, `business`, `gender`, `event` (the last 20
events of the member) and the custom fields.

Two limitations:

- Deactivating a member does not end a browser session that is already signed in; it ends with the cookie, or when
  the member signs out. Changing or removing the password does end every session.
- A signin link that was mailed before the member was deactivated still signs in while it is valid (two hours).

### The member template

A custom resource can be built on the template `member` (see [themes.md](extensions.md#custom-resources-and-addresses)).
Its items behave like members in every respect: they sign up (`/signup?resource=<code>`), sign in with every method,
set up two-factor authentication, get app tokens, and member access rules apply to them. A signed-in item of such a
resource appears as `session.member` in the templates, with `session.issuer.frontend.resource` naming the resource.
An email address that exists in several of these resources signs in to the `member` table first, then to the custom
resources in their order.

## Businesses and memberships

A **business** groups members: a member belongs to at most one business. It has a name, an alias, a reference
number, an address with a country, a website, an email address and a phone number, the tax number and the VAT ID, a
bank account, tags, custom fields, a page of its own and `active`. Contact, taxes and bank account are what an invoice
prints when the business writes it, see [Invoices](commerce.md#invoices). There are no roles within a business. A new business is **inactive**, and an inactive business keeps
all its members from signing in and from keeping their app tokens, and grants nothing through a policy.

A **membership** is a name with an external description (for the website) and an internal one. Policies can list
memberships, and an article bound to a membership is hidden from everybody outside the backend. But nothing in
hubsome links a member or a business to a membership: there is no column and no backend input for it. The policy
check reads a `membership_uuid` value on the member or on their business, which today only a custom field with that
code can fill. Until then, memberships are a list of names.

## Guests

Every visitor who is not signed in is a guest. hubsome creates a guest record per session (name, email, gender and
`data` can be filled by an extension, e.g. at the checkout) and hands it to the templates as `session.guest`, with
its `cart`. The guest is deleted the moment the session signs in or completes a signup; its cart does not carry over to
the member. A guest never passes a policy and reads only what is open to everybody.

## Sign-up

Self-registration is off by default. The settings, in the access settings of the backend:

| Setting | Values | Default | What it does |
|---|---|---|---|
| `core.access.frontend.member.signup.mode` | `disabled`, `approval`, `direct` | `disabled` | `direct` creates an active member and signs them in. `approval` creates an inactive member that an administrator activates. |
| `core.access.frontend.member.signup.domain.mode` | `include`, `exclude` | `exclude` | Whether the list names the only domains allowed, or the ones refused. An empty `include` list lets nobody in. |
| `core.access.frontend.member.signup.domain.list` | domains | empty | The domains, with or without a leading `@`. |
| `core.access.frontend.member.signup.domain.subdomain` | boolean | `false` | Whether a subdomain of a listed domain counts as well. |
| `core.access.frontend.member.signup.block_subaddressing` | boolean | `false` | Refuses addresses with a `+` tag. |
| `core.access.frontend.member.signup.block_role_address` | boolean | `false` | Refuses function addresses such as `info@`, `admin@`, `noreply@`, `postmaster@`. |

The filters are checked when the mail is asked for and again when the link is opened, so a link handed out under an
older configuration does not outlive it. The signup also needs `core.access.frontend.member.active`.

### The flow

```mermaid
sequenceDiagram
    participant Browser
    participant hubsome
    participant Mail
    Browser->>hubsome: POST /signup (email, names, gender)
    hubsome-->>Browser: status page "mail sent"
    hubsome->>Mail: signup mail with the link
    Mail->>Browser: GET /signup?token=…
    hubsome-->>Browser: the signup page of the theme
    Browser->>hubsome: POST /signup/execute (token, names, password)
    alt direct
        hubsome-->>Browser: signed in, redirect
    else approval
        hubsome-->>Browser: status page "pending"
    end
```

1. `POST /signup` with the form field `email`, and optionally `first_name`, `last_name` and `gender_uuid`. The query
   may carry `resource=<code>` for a resource on the member template, `redirect=<path>` for where the completed
   signup sends the browser, and `path=<path>` for the page the mailed link points at (default `/signup`). Paths
   outside the instance are dropped.
   - The answer is the same whether or not the address is taken, so the form does not reveal accounts. Only a
     signup that is switched off answers 403.
   - A new request invalidates the links mailed before.
   - The link is valid as long as a signin link (`core.security.session.signin.token.window`, two hours).
2. The mail carries the link. `GET /signup?token=…` checks the token and then renders the page with the slug
   `signup` of the website; the page reads the token from the query. Without a token the same page is rendered, so
   it can carry the form of step 1 as well.
   - The mail also carries a 6-digit code of the same signup (`signup.code` in the template), for a browser the link
     does not open in, e.g. the browser session of an app. The hook `session/signup/code` takes the address and the
     code instead of the token and creates the account as step 3 does; it signs nothing in. Five wrong codes for an
     address make its open signup mails invalid.
3. `POST /signup/execute` with `token`, `first_name`, `last_name` (required, unless they came with step 1),
   optionally `password` (at least `PASSWORD_LENGTH_MIN` characters, 8 by default) and `gender_uuid`. The address is
   checked against the accounts once more: it may have been taken while the mail was in the mailbox.
   - **direct:** the member is active, the guest of the session is replaced by the member, and the browser is sent to
     `?redirect=` of this request, else the redirect of step 1, else `/`.
   - **approval:** the member is created inactive and the status page is rendered with `signup.completed` and
     `signup.pending`. An administrator switches `active` on in the backend (Members → the member → "Active"). Who is
     told about the signup and the activation is set in the settings, see [Emails to members](#emails-to-members).

The event `signup` is recorded for the member (webhook `member.signup`).

### What the theme renders

The page `signup` is a page of hubsome like `signin`: the setup creates it (an update creates it on the next start,
or takes over the page `signup` a theme created already), and it can neither be deleted nor restricted. While nobody
may sign up (the mode `disabled`, or `core.access.frontend.member.active` off) it sends to the signin, with the query
but without a token. The functional route falls through to it, so the view of the theme decides what to show:

- without `connection.request.query.token`: the form that asks for the mail
- with a token: the form that completes the signup, with the token in a hidden input

The status page (`status_<code>`, else `status`, else `default`) is rendered with `route: "signup"` and:

| Key | When |
|---|---|
| `signup.requested`, `signup.email` | After `POST /signup`, whatever happened to the mail |
| `signup.completed`, `signup.pending`, `signup.resource`, `signup.issuer` | After `POST /signup/execute` in approval mode |
| `status.code`, `status.message` | An error: the token is unknown or expired, the address is refused, the signup is off |

Members can not delete their own account: there is no route and no listener for it. An administrator deletes it in
the backend, or an extension with the hook `member/delete`.

## Sign-in

`core.access.frontend.member.active` (on by default) is the master switch: off, no member signs in by any method,
and the signup and the password reset are off as well. The theme needs the page `signin`, which the setup creates:
a visitor who opens a restricted page without being signed in is sent to `/signin?redirect=<page>`, and once the
session is signed in - by any method, within 15 minutes - the restricted page opens again.

| Method | How | Notes |
|---|---|---|
| Link and code | `POST /signin` with `email` (and `?redirect=<path>`), or the listener `@hubsome/signin/request` with `option-method="email"`. The mail carries a link and a 6-digit code. The link: `GET /signin?token=…`. The code: `POST /signin/code` with `{ email, code }` (JSON or form), answered with `{ data: { redirect } }`. | Link and code are valid for two hours (`core.security.session.signin.token.window`). A used link keeps working for 20 seconds more (`window_offset`), for mail clients that open it twice. A code is used once; five wrong codes invalidate every open code of the account. The link signs in without the password, and the code is for a browser the link would not open in, above all the signin of an app. |
| Password | The listener `@hubsome/signin/request` with `option-method="password"` and the inputs `email` and `password`. No form route of its own. | A wrong address, a wrong password, an account without a password and an inactive account get the same answer. |
| Passkey | `POST /signin/webauthn/options` answers the options for `navigator.credentials.get`; `POST /signin/webauthn/verify` with `{ challenge, credential, redirect? }` signs in and answers `{ redirect }`. | A signed-in member enrols a passkey with `POST /passkey/registration/options`, `navigator.credentials.create` and `POST /passkey/registration/verify` with `{ challenge, credential, name }`. Not yet: the backend does not list the passkeys of a member, and there is no listener or route that removes one from the frontend; an extension uses the hooks `passkey/get-by-resource` and `passkey/delete`. |
| Second factor | After a password that fit, for an account with a second factor: the listener `@hubsome/signin/two-factor` with the inputs `challenge` and `code`. | See [Two-factor authentication](#two-factor-authentication). |
| Private mode | The whole website behind a password: `core.access.private.active` with one or more passwords in `core.access.private.password`. The theme renders the view `private` (and `layouts/private`) until the listener `@hubsome/signin/request-private-access` got the right `password`. | Private access is a flag of the session, not a member. A member signin is a separate step. |

Every signin records the event `signin` for the member (webhook `member.signin`). The signin replaces the guest of
the session with the member; the cart of the guest does not carry over. `GET /signout` ends the frontend signin and sends
the browser to `/` (`GET /signout/backend` does the same for the backend).

### The listeners

| Listener | Inputs (`target`) | Options | What it does |
|---|---|---|---|
| `@hubsome/signin/request` | `email`; with the password also `password` | `option-method="email"` or `"password"` | Email: sends the mail. Password: signs in and opens the start page, or asks for the second factor. |
| `@hubsome/signin/two-factor` | `challenge`, `code` | - | Checks the code of the authenticator app or a recovery code, signs in and opens the start page. |
| `@hubsome/signin/request-private-access` | `password` | - | Opens private mode for the session and reloads the page. |

The temp values a theme reads on the refresh (see [themes.md](themes.md#temp-values)):

| Temp value | Content |
|---|---|
| `signin_loading` | `true` while the listener works |
| `signin_success` | `true` once the mail was sent |
| `signin_issuer` | The member the mail went to |
| `signin_error` | What went wrong: an error object, or a message |
| `signin_two_factor` | `{ challenge }` while the second factor is asked for; `{ challenge, error }` after a wrong code; cleared once the challenge ran out (then `signin_error` is set and the password is asked for again) |
| `private_access_error` | A translated message after a wrong password of private mode |

### The status page

`POST /signin` renders the status page of the theme (`status_<code>`, then `status`, then `default`) with:

| Key | Content |
|---|---|
| `route` | `"signin"` |
| `status` | `{ code, message }`: 200 when the mail went out, 403 for an unknown or inactive account, 429 for too many requests, 502 when the mail could not be sent |
| `signin.resource`, `signin.issuer` | On success: the resource and the member the mail went to |

`GET /signin?token=…` with a link that is used or expired renders the same page with a 403.

### Limits

| What | Limit |
|---|---|
| Signin mails, signup mails and reset mails | 5 per address and 10 per session in 15 minutes. The signin answers 429; the signup and the reset answer as if the mail went out. On top, 20 requests per IP address in 15 minutes, answered 429. |
| Codes of the signin mail | 10 per address in 15 minutes, and 5 wrong codes per account. |
| Passwords | 10 per address and 30 per session in 15 minutes, answered 429. |
| Passkeys, codes, token exchanges of apps | 60 per IP address in 15 minutes. |

## Password reset

A member (or a user, with `?target=backend`) sets a new password by mail:

1. `POST /password-reset` with `email`, optionally `?path=<page>` for the page the link points at (default
   `/password-reset`). The status page is rendered with `route: "password-reset"`, `password_reset.requested` and
   `password_reset.email`, whether or not the address exists or is active. A new request invalidates the earlier
   links; the link is valid for two hours.
2. `GET /password-reset?token=…` checks the token and renders the page with the slug `password-reset` (create it in
   the backend; the setup does not). Without a token the page is rendered as well, for the form of step 1.
3. `POST /password-reset/execute` with `token` and `password` (at least `PASSWORD_LENGTH_MIN` characters). The link
   is used up, the password is set, and the browser is sent to `?redirect=`, else `/signin`. The reset does **not**
   sign in: the new password is used once on the signin page.

Setting a password this way ends every other signin of the account: the sessions in other browsers and the tokens of
its apps and devices.

## Two-factor authentication

A signin with a password can ask for the code of an authenticator app (TOTP: 6 digits, 30 seconds). It covers
every account that signs in with a password: users, members and the items of resources on the member template. The
signin link, the code of the mail and passkeys are not affected by it.

- **Setup:** only an extension can offer it to members. There is no listener and no route for it: the extension
  calls `two_factor/setup-start(resource, uuid, email)`, which answers the secret, the `otpauth://` address and a QR
  code (an svg data url), shows them, and calls `two_factor/setup-confirm(resource, uuid, code)` with the first code.
  That answers the ten recovery codes, the only time they are shown. Users of the backend set it up themselves on
  their own account (tab "Security").
- **Signin:** the password step answers the challenge, the theme asks for the code with `@hubsome/signin/two-factor`.
  A challenge belongs to the session, lasts 5 minutes and allows 5 wrong codes; then the password is asked for
  again. A code counts once: its time step is remembered, and a recovery code is gone after use. 10 codes per
  account in 15 minutes.
- **Other hooks for an extension:** `two_factor/status` (whether it is on, when it was confirmed and last used, how
  many recovery codes are left), `two_factor/verify` (checks and uses up a code, e.g. before the account removes
  the factor), `two_factor/recovery-regenerate`, `two_factor/remove`. `shared/verify-password(resource, uuid,
  password, sessionId)` checks the current password of somebody signed in.
- **Backend:** the member's page shows whether it is on and has a button "Reset two-factor authentication" for a
  lost phone. Removing the password of a member removes the second factor as well and signs out every session.
- **History:** `two_factor/enable` and `two_factor/disable` are recorded for the account.

## Sessions and devices

- **Browser sessions:** the session cookie lives `core.security.session.general.window` milliseconds (8 hours by
  default) and is renewed with every request. A member has no list of their browser sessions. A change of the
  password ends the sessions in other browsers.
- **Devices:** an app or a device a member signed in to holds a **member token** (see
  [member-access.md](member-access.md#member-tokens)). The member lists them with `GET /api/member/<uuid>/device`
  (name, hint, created, last used, whether it is the current one) and revokes one with
  `DELETE /api/member/<uuid>/device/<token>`; the app itself signs out with `DELETE /signin/token`. The backend shows
  them under "Devices" on the member's page, with a button "Sign out" each.
- **Member tokens do not expire.** They end when they are revoked, when the password of the member is changed, reset
  or removed, and they are refused while the member or their business is inactive. When a token was last used is
  noted at most once a minute.

## Deleting an account

An administrator deletes a member in the backend, an extension with the hook `member/delete`, and a member deletes
their own account with `DELETE /api/member/<uuid>` and a member token - an app in the App Store with signup has to
offer this. The request needs `confirm: "delete"` in the body or the query, so a stray `DELETE` deletes nothing; an
API key acting for the member is refused. A theme offers it on its own pages with a listener that calls the hook with
`{ issuer: <uuid>, by: "self", session_keep: utility.session.id }` and then sends the browser to `/signout/frontend`.

Every way runs the same steps:

1. the `check` of every handler of the extensions (`utility.member.onDelete`, see
   [extensions.md](extensions.md#member-access)). One that throws refuses the delete before anything is changed -
   e.g. for the last administrator of the theme.
2. Every subscription of the account is cancelled right away at its provider, so nobody pays for an account that is
   gone. When a provider fails, the account stays.
3. The `delete` of every handler: what the extensions keep of the member, such as items shared with others.
4. What points at the account with `on_delete` (see [member-access.md](member-access.md#delete-behaviour)):
   refused, deleted along or cleared - e.g. the devices of a custom resource with `on_delete: "cascade"` on its
   field `member`.
5. The member tokens of its apps and devices are revoked and its browser sessions end.
6. The account itself, with its passkeys, second factor and images.

The event is `member.delete`. Orders, invoices and the subscriptions themselves stay, as the records of the
business.

## Policies

A policy is an access group, not a consent document: it says who belongs to the group. (hubsome has no feature for
accepting terms; the only consent it keeps is the cookie consent.) In the backend (Settings → Policies) a policy has:

| Field | Content |
|---|---|
| `code` | An identifier, e.g. `order_team` (see [IDs](content.md#ids)). Member access rules name a policy by it. |
| `name` | For the backend. |
| `active` | An inactive policy is ignored: content guarded by it alone becomes open. |
| items | One row per resource: the members, the businesses and the memberships that belong to the group. |
| `inverse` | Per row: the row excludes its entries instead of granting. "Every member of business X, but not members Y and Z." |

What a policy guards:

- **Pages, posts, articles and files** link their policies. A **collection** links policies for its pages and posts,
  so a collection is secured as a whole.
- An item without policies is open to everybody. With policies, a visitor passes when **any** active policy applies.
- A policy applies when the visitor matches one of its granting rows (or it has only excluding rows) and none of
  its excluding rows.
- **Guests never pass** a policy.
- An **inactive business** grants nothing: neither as a business nor through its membership. It still excludes.
- A page or post the visitor does not pass answers 403, unless the page is `restricted` and the visitor is not signed
  in: then they are sent to the signin, and back to the page afterwards. A file the visitor does not pass is not
  downloaded.
- The public context holds only the items a guest passes; `session.member.page`, `session.member.post` and
  `session.member.article` hold what the policies open for the signed-in member, and `@root.page`, `@root.post`,
  `@root.article` and `@root.file` are filtered the same way. A member access rule for one of these resources narrows
  the lists of `session.member` further: they hold what both the policies and the rule let the member read.

A policy opens nothing to the member API by itself. There, a member access rule may use a policy as a condition
(`{ "policy": "<code>" }`), see [member-access.md](member-access.md#policies-and-member-access).

## Share links

A share link opens one item - a page, a post, a file or a directory, or an item of a custom resource - to anybody who
has the link, without a signin. It has a name, an optional message, an optional expiry and a token.

- **Opening:** `GET /share?token=…` renders the page with the slug `share` of the website (the setup creates it,
  published, excluded from the search and the sitemap) with `share` (name, message, expires_at, the shared resource
  and uuid) and `share_resource` (the item) in the context. For a directory, `share_resource` is `null` and the view
  lists the tree with the block helper `{{#file}}…{{/file}}`; `&path=/sub/directory` opens a subdirectory, and the
  path can not leave the shared one. An unknown or expired token renders the status page with 404.
- **Creating:** only an extension creates share links, with the hook
  `share/create({ resource, resource_uuid, name?, message?, expires_at?, created_by? })`, which answers the share
  with its `token` and `url`. `share/update` changes name and message, `share/delete` and `share/delete-by-resource`
  remove, `share/get-by-resource` lists the links of an item.
- **In the backend:** Settings → Share links lists every link with what it shares and its expiry, copies the link,
  changes name, message and expiry (`share/update` takes `expires_at`; empty keeps the link open) and deletes it, which
  closes the link at once. Not yet: an API route for share links; a link is created by an extension only.
- The events `share/create`, `share/update` and `share/delete` are recorded on the shared item (webhook
  `page.share.create`, `<resource>.share.create`, …).

## Emails to members

Every mail to a member goes out from the **default mailbox** (Settings → Mailboxes). It must be active: an inactive
default mailbox fails the mail, it is not replaced by another.

The content comes from the templates of the kind `email` in the backend, rendered with the template context
of the session that asked for the mail, plus the variables below. If the theme has a layout `email`, it wraps the
template; the CSS of the template is added, and inlined when the template says so.

| Template | Variables | When |
|---|---|---|
| `signin` | `signin.url`, `signin.code`, `signin.token`, `signin.issuer` (the account, with `resource`) | A signin link was asked for |
| `signup` | `signup.url`, `signup.code`, `signup.token`, `signup.issuer` (email and names) | A signup was started |
| `password_reset` | `password_reset.url`, `password_reset.token`, `password_reset.issuer` | A new password was asked for |
| `member_welcome` | `member`, `url` (the website) | A signup is complete and the member active right away - off by default |
| `member_activated` | `member`, `url` | An account that signed up is activated by an administrator |
| `member_signup_notice` | `member`, `pending`, `url` (the account in the backend) | A signup is complete - to the address of the settings |

- **Settings** (Settings → System → Access & connections, "Mails about a sign-up", `core.access.frontend.member.mail`): `welcome` (off),
  `activated` (on) and `notify`, the address that is told about new sign-ups (none).
- **Language:** a mail is written in the language of the request that asked for it, otherwise in the one the member signed up in
  (`mail_locale` of the member), else in the default one. hubsome brings its texts in English and German; any other
  language is translated on the Translations page, like the terms of the website.
- A template that is left empty uses the one hubsome brings. The subject and the plain-text part are terms of their own.
- An account made in the backend or by the API gets no mail when it is activated - only one that signed up.

## Exporting the data of a member

Everything the instance keeps of a member as one JSON file, for a request under Art. 15 or 20 GDPR: the account with its fields
and images, orders with their items, payments and invoices, subscriptions, redeemed vouchers, what the member created in
custom resources, the ways to sign in and the history of the account. Passwords, tokens and keys are left out.

- **The member** gets it with `@hubsome/member/export` in a theme, or an app with `GET /api/member/<uuid>/export` and a member
  token - five times per hour.
- **A user of the backend** whose role holds `member` gets it with "Export data" on the page of the member (tab Access).
- **An extension** adds what it keeps of the member with `utility.member.onExport`.

## What a signed-in member sees

In every view, layout and partial (see [themes.md](themes.md#session)):

| Key | Content |
|---|---|
| `session.signin.frontend` | `true` once a member is signed in |
| `session.signin.private` | `true` once the session passed private mode |
| `session.issuer.frontend` | `{ resource, uuid }`: `member`, the code of a resource on the member template, or `guest` |
| `session.member` | The member: their fields, `business`, `gender`, `has_password`, `has_two_factor`, the custom fields, `event`; plus `page`, `post` and `article` (what their policies open), `cart` and `subscription`. Without `password`, `data` and the fields the member access rule of the member hides. |
| `session.guest` | For a visitor who is not signed in: the guest, with `cart` |
| `@root.<resource>` | Every resource with member access rules, filtered to what the member may read, with the fields they may read. `@root.member` holds the member themselves by default. |

What a member may change of their own record through the member API: `first_name`, `last_name`, `gender_uuid` and
`email`, unless a rule says otherwise. A theme changes a member on the server with the hook `member/update` in a
listener.

## Events

An extension reacts with `event.on(pattern, handler)` (see [themes.md](extensions.md#events-for-extensions)),
a webhook subscribes to the keys:

| Key | When |
|---|---|
| `member.create`, `member.update`, `member.delete` | Also for a resource on the member template, under its own code |
| `member.signin` | Every signin: link, code, password, passkey, second factor |
| `member.signup` | A completed signup, active or pending |
| `member.media.create`, `member.media.delete` | The images of a member |
| `member.token.create`, `member.token.delete` | An app signed in or was signed out (a member token). Recorded, but not offered in the catalog of the backend; subscribe to `member.*` or type the key. |
| `business.create`, `business.update`, `business.delete` | |
| `membership.create`, `membership.update`, `membership.delete` | Recorded and sent, but not offered in the catalog of the backend. |
| `policy.create`, `policy.update`, `policy.delete` | |
| `<resource>.share.create`, `.share.update`, `.share.delete` | On the shared item |

Recorded in the history of the account only, not sent to webhooks: `two_factor/enable`, `two_factor/disable`,
`member_access/update` (a rule saved in the backend). Passkeys record no events.

## Settings

| Setting | Default | What it does |
|---|---|---|
| `core.access.frontend.member.active` | `true` | Members can sign in, sign up and reset their password. |
| `core.access.frontend.member.signup.mode` | `disabled` | `disabled`, `approval` or `direct`, see [Sign-up](#sign-up). |
| `core.access.frontend.member.signup.domain.*` | `exclude`, empty list, no subdomains | The domain filter of the signup. |
| `core.access.frontend.member.signup.block_subaddressing` | `false` | Refuses `+` tags in the address. |
| `core.access.frontend.member.signup.block_role_address` | `false` | Refuses function addresses. |
| `core.access.private.active`, `core.access.private.password` | `false`, none | Private mode and its passwords. |
| `core.security.session.general.window` | 28800000 (8 h) | Lifetime of the session cookie in milliseconds, renewed with every request. |
| `core.security.session.signin.token.window` | 7200000 (2 h) | Validity of the links of the signin, signup and reset mails, and of the signin code. |
| `core.security.session.signin.token.window_offset` | 20000 (20 s) | How long a used signin link keeps working. |
| `core.security.token.length` | 32 | Length of the tokens in the links. |
| `PASSWORD_LENGTH_MIN` (env) | 8 | Shortest password accepted at signup, reset and in the backend. |
| `API_MEMBER_REQUEST_PER_WINDOW` (env) | 300 | Requests per minute and member token. |

The limits of the signin (attempts per address and session, the lifetime of the challenge of the second factor, the
times of the app signin) are fixed; see [Limits](#limits) and [member-access.md](member-access.md#member-tokens).
