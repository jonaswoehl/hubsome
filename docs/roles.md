# Roles

What a user of the backend may open and do. A user has one role, and a role holds **components**, which an
administrator assigns in the backend under roles.

The navigation shows only the components of the role, and the server enforces them as well. A page or an action the
role has no component for stays closed, even when its address is typed in or its action is sent by hand.

The code lives in `app/src/scripts/session/backend-access.ts`. It is called from `app/src/routes/backend/index.ts`
(pages), `app/src/scripts/socket/connection.ts` (listeners) and `app/src/scripts/socket/backend.ts` (file
download).

## Contents

1. [Components](#components)
2. [The administration](#the-administration)
3. [Pages](#pages)
4. [Listeners](#listeners)
5. [Managing users](#managing-users)
6. [Custom resources](#custom-resources)
7. [Adding a page or a listener](#adding-a-page-or-a-listener)

## Components

Each component unlocks the pages listed for it. The groups (`content`, `profile`, `sales`) are components as well:
they show a group in the navigation and open the custom resources shown in it.

| Component | Opens |
|---|---|
| `dashboard` | The start page of the backend (`/<backend>`), with the latest events and the active sessions |
| `page` | Pages |
| `post` | Posts |
| `user` | Users (see [Managing users](#managing-users)) |
| `member` | Members and memberships |
| `business` | Businesses |
| `article` | Articles |
| `order` | Orders and payments |
| `cart` | Carts |
| `promotion` | Promotions |
| `voucher` | Vouchers |
| `subscription` | Subscriptions |
| `file` | Files, also their download as an archive |
| `ai` | The functions of the AI in the backend: the assistant and the SEO check (`/<backend>/ai`), SEO suggestions, translations and the writing assistant on the items. What they do to a resource needs the component of that resource as well, see [ai.md](ai.md). Roles with `setting` get it with the update |
| `content` / `profile` / `sales` | The group in the navigation, and the custom resources shown in it |
| `setting` | The administration - everything, see below |

`tag` opens with any of `page`, `post` or `article`, since tags belong to these.

**Open to every signed-in user:**

- their own profile (`/<backend>/me`), with password, passkeys, two factors and the layout of their backend
- the signin
- custom resources without a group

A user whose role lacks the dashboard is sent to their profile after the signin.

The role created by the setup, `admin`, holds every component.

## The administration

`setting` is the component of the administration. A role with it may do everything, because its pages reach the
whole instance:

- settings, themes and extensions. An extension runs code on the server, so whoever can upload or activate a theme
  can do anything.
- API keys, webhooks, scripts, mailboxes, AI instances and payment methods
- backups, including their restore
- roles, resources, fields, templates and member access
- countries, units, tax rates, translations, navigations, collections, cookies, policies and globals

Every backend page that is not listed under [Components](#components) and is not a custom resource belongs to the
administration. A new page is closed unless it is listed.

## Pages

Before a page of the backend is rendered, the first segment of its path decides which components it needs
(`getPageComponent`). For example, `/<backend>/page/edit?uuid=…` needs `page`.

Without the component, the user is sent to `/<backend>/me`.

A page registers its listeners while it is rendered, so this check keeps the listeners of a closed page from the
user as well.

The `uuid` query parameter of a page is checked to be a uuid, because the views put it into a filter (`uuid:<uuid>`)
where an operator such as `REGEX:` would otherwise slip in.

## Listeners

Every listener of the backend is checked again when it is triggered (`isBackendListenerAllowed`). This covers the
listeners of the layout and of partials, which every page has.

| Listener | Needs |
|---|---|
| `api/*`, `backup/*`, `role/*`, `script/*`, `webhook/*`, `mailbox/*`, `ai_instance/*`, `payment_method/*`, `resource/*`, `template/*`, `setting/core/*`, `setting/system/*`, `setting/theme/*`, `file/upload-theme` | `setting` |
| `field/*`, except the media of a field (`field/file/*`, `field/multi-media/*`) | `setting` |
| `user/*`, except the layout of one's own backend (`user/config/*`) | `user` |
| `shared/*` with the option `resource` | The component of the page of that resource |
| `setup/*` | Nobody, once the setup is complete |
| Any other | Every signed-in user. It is only registered on a page the user may open |

The search of the backend (`shared/search`) returns only the resources whose pages the user may open.

## Managing users

The component `user` lets a role change and remove users. It does not lead to the administration:

- Only a role with `setting` assigns a role, whether on creating a user or by changing one.
- Only a role with `setting` changes or removes a user whose role holds `setting`. Changing their email would let a
  password reset take over their account.

`assertUserManageable` enforces both rules in the listeners `user/create`, `user/update` and `user/delete`.

## Custom resources

A custom resource is opened by the group it is shown in, which is its `backend_component_type` (`content`, `profile`
or `sales`).

A resource without a group is shown to every user in the navigation, and is open to every user.

## Adding a page or a listener

- **A backend page for everyone or for a component:** add its first path segment to `pageComponent` in
  `backend-access.ts`. Without that entry, it belongs to the administration.
- **A listener of the administration that a page outside of it uses as well:** it must not start with one of the
  prefixes of `listenerAdministration`, or exclude it there as `field/file/*` is.
- **A listener that acts on a resource given as an option:** name the option `resource`, so `shared/*` checks it.
- **Data a page shows besides the cache** (e.g. figures read from the database): compute it in a function of
  `scripts/view/<resource>.ts` and hand its result to `res.render` in the route. A refresh by a listener renders with
  the data the route once gave - a listener that changes it calls the same function and sets the result with
  `setTempValue` before `client.refresh()`.
- **A new component:** add it to the component table (`scripts/database/component/setup.ts`), to the navigation
  (`views/layouts/default.hbs`), and to `pageComponent` for its pages.
