# Roles

For administrators of the backend. A role says which parts of the backend a user may open and change. Every user
of the backend has one role. A role is either an **administrator**, who may do everything, or it holds
**components**. Roles are managed under Settings → Roles; a user gets their role on their user page. The component
that opens each resource is listed in [resources.md](resources.md).

The navigation shows only the components of the role, and the server enforces them as well: a page or an action the
role holds no component for stays closed, even when its address is typed in or its action is sent by hand.

## Contents

1. [Components](#components)
2. [Permissions](#permissions)
3. [Open to every signed-in user](#open-to-every-signed-in-user)
4. [The administration](#the-administration)
5. [The settings](#the-settings)
6. [How the server enforces a role](#how-the-server-enforces-a-role)
7. [Managing roles](#managing-roles)
8. [Managing users](#managing-users)
9. [Custom resources and groups](#custom-resources-and-groups)

## Components

Each component opens the pages listed for it. A role needs only one of the components a page accepts. On the page
of a role they are chosen in two tiles: **Components** (the navigation) and **Settings** (the entries of the
settings, see [The settings](#the-settings)).

| Component | Opens |
|---|---|
| `dashboard` | The start page of the backend, with the latest events and the active sessions |
| `page` | Pages |
| `post` | Posts |
| `user` | Users, see [Managing users](#managing-users) |
| `member` | Members and memberships |
| `business` | Businesses |
| `article` | Articles |
| `order` | Orders and payments |
| `cart` | Carts |
| `promotion` | Promotions |
| `voucher` | Vouchers |
| `subscription` | Subscriptions |
| `file` | Files, including their download as an archive |
| `ai` | The functions of the AI in the backend: the assistant and the SEO check, SEO suggestions, translations and the writing assistant. What they do to a resource needs the component of that resource as well, see [ai.md](ai.md) |
| `content`, `profile`, `sales` | A group of the navigation, and the custom resources shown in it, see [Custom resources and groups](#custom-resources-and-groups) |
| `setting` | The settings - only together with the entries of the settings the role holds, see [The settings](#the-settings) |
| `setting_…` | One entry of the settings each, see [The settings](#the-settings) |

Tags open with any of `page`, `post` or `article` (or `setting_tag`), since tags belong to these. Memberships open
with `member` (or `setting_membership`).

The role created by the setup, `admin` (Administrator), is an administrator. It is a system role and can not be
deleted.

## Permissions

A component of the content, the profiles, the sales or the files is held with a permission: what the role may do with
its entries. It is set on the page of the role in the tile **Permissions**, one row for each component, and a row on
top that switches a permission for all of them at once. The settings,
the dashboard and the AI are held as a whole. The permissions do not restrict an administrator, so the tile is locked
while that switch is on.

| Permission | Allows |
|---|---|
| View | Always given with the component: the list, the pages of the entries, their versions, the export, the preview and the invoice documents |
| Create | New entries, also as a copy |
| Edit | Saving an entry, and all that belongs to one: publishing and scheduling, restoring a version, its images and files, preview links, resetting the second factor, the status, the cancellation and the invoices of an order, and the suggestions of the AI |
| Delete | Deleting an entry |

An import needs both Create and Edit, as it also writes the entries that exist already. Who may create but not edit
an entry can not fill it in after it was created. The permission of a group (`content`, `profile`, `sales`) applies to
the custom resources shown in it. Tags are changed with the permission on any of `page`, `post` or `article`,
memberships with the one on `member`. The assistant of the AI does only what the role of the user may do.

A component without a stored permission grants everything - a role from before there were permissions keeps what it
could do, and so does a component given by the API or an extension. The permission lies on the link between the role and
the component (`config.permission` in `resource_has_resource`), and on the role as `component[].permission`: `null`, or
an object with `read`, `create`, `update` and `delete`. The hook `role/update` takes it as `permission`, by the uuid of
the component; a component left out keeps what the role has.

A page shows an entry the role may not edit as read only and hides the buttons for what it may not do.

## Open to every signed-in user

Whatever the role holds, every user of the backend reaches:

- their own profile: name, password, passkeys, two-factor authentication, their sessions and the preferences of
  their backend
- the signin
- custom resources without a group

A user whose role lacks `dashboard` lands on their profile after the signin.

## The administration

A role with the switch **Administrator** (Settings → Roles → the role → Access, `role.administrator`) may do
everything in the backend, whatever its components: every page, every action, every setting. Only an administrator

- assigns roles to users, and changes or removes a user whose role is an administrator
- changes, duplicates or deletes an administrator role, and makes a role an administrator
- reaches what no component grants: a page of the backend that is not listed under [Components](#components) or
  [The settings](#the-settings), is not open to everyone and is not a custom resource, and the functions of the AI
  that act on nothing but the instance itself (the writing assistant and the translations aside)

An administrator can not lock the backend out: they can not take the switch from their own role, give themselves a
role that is not an administrator, or delete their own role, and the last administrator role keeps the switch.

The roles list shows an administrator role with the badge Administrator. On an update to this version, every role
that held the component `setting` - which used to mean the administration - and the role of the setup became
administrators (migration `2026-12-22-role-administrator`). It only changes roles while none is an administrator: a
restored backup from before this version gets its administrators back, one from after keeps its roles as they are.

## The settings

The component `setting` opens the overview of the settings, but by itself no entry of it. Each entry is a component
of its own, of the kind `setting`, and grants its pages and actions only together with `setting`. The overview shows
the entries the role holds. An administrator needs none of them.

| Component | Opens |
|---|---|
| `setting_navigation` | Navigations |
| `setting_collection` | Collections, the routes of pages |
| `setting_country` | Countries |
| `setting_locale` | Translations. Translating them with the AI needs `ai` as well |
| `setting_cookie` | Cookies |
| `setting_script` | Scripts: the script tags of the website |
| `setting_api` | API keys, including the switch Administration of a key |
| `setting_share` | Share links |
| `setting_webhook` | Webhooks |
| `setting_payment_method` | Payment methods |
| `setting_unit` | Units |
| `setting_currency` | Currencies |
| `setting_tax_rate` | Tax rates |
| `setting_resource` | Resources, the custom resources of the data model |
| `setting_field` | Fields: the definitions of the fields (not the media of a field, which every page with fields has) |
| `setting_global` | Variables (globals) |
| `setting_template` | Templates, including the templates of the mails |
| `setting_tag` | Tags |
| `setting_membership` | Memberships |
| `setting_role` | Roles, see [Managing roles](#managing-roles) |
| `setting_policy` | Policies |
| `setting_member_access` | Member access: the rules of the resources for members |
| `setting_theme` | Themes and extensions, their upload and activation |
| `setting_mailbox` | Mailboxes |
| `setting_ai_instance` | AI instances |
| `setting_backup` | Data backup: the plan, the targets with their credentials and the connection to Google Drive, making, downloading and restoring backups |
| `setting_core` | Settings → System: general, languages, SEO, redirects, access & connections (incl. the content security policy), media and shop |
| `setting_system` | Settings → System information, and running the jobs of the schedule by hand |

Some entries hand out more than their name says, so give them with care: an extension of a theme runs code on the
server (`setting_theme`), a script runs in the browser of every visitor (`setting_script`), an API key with the switch
Administration reaches the whole instance through the API (`setting_api`), and a restored backup brings back every
role and user it holds (`setting_backup`).

## How the server enforces a role

**Pages.** Before a page of the backend is rendered, its address decides which components it needs - `page` for
everything under `/<backend>/page/…`, for example, and for a page below the settings its first two segments
(`setting/core` needs `setting_core`). A page the role holds no component for is not rendered; the user is sent to
their profile instead. Since a page registers its actions while it is rendered, this keeps the actions of a closed
page from the user as well. The item a page shows is named by a `uuid` in its address, and the server accepts nothing
but a uuid there.

**Listeners.** Every action a page sends to the server is checked again when it arrives, including those of the
layout and of partials, which every page has. Each needs a component and the [permission](#permissions) for what it does
(create, update, delete - or just to view). The actions of an entry of the settings (e.g. `role/…`, `backup/…`,
`setting/core/…`, the definitions of fields) need its component, with `setting`, wherever they are sent from; those of
tags and memberships also open with the components of their resources. Actions on users need `user`, except a user
changing the layout of their own backend. An action that acts on an item of a resource needs the component of that
resource - so do its versions, its scheduled publication, its media and preview links, and the export of the data of a
member (`member`, or the group of a custom resource on the member template); the actions of orders and their invoices
need `order`. The functions of the AI need `ai`, and on an item the component of its resource with the right to edit as
well; the translations of the interface need `setting_locale`. The actions of the setup run only until the setup is
complete. Open to every signed-in user is what concerns their own account and what only changes the view (paging,
filters, the search). An action that is none of these is left to the administrators. An administrator passes every
check. A page does not register an action its user may not trigger in the first place. The search of the backend returns
only the resources whose pages the user may open.

```mermaid
flowchart TD
    A[Page is opened] --> B{Open to everyone?}
    B -- yes --> OK[Rendered]
    B -- no --> C{Administrator?}
    C -- yes --> OK
    C -- no --> D{Custom resource?}
    D -- yes --> E{Role holds its group?}
    D -- no --> S{Page of the settings?}
    S -- yes --> T{Role holds setting and the entry?}
    S -- no --> F{Role holds a component of the page?}
    E -- yes --> OK
    F -- yes --> OK
    T -- yes --> OK
    E -- no --> R[Sent to the profile]
    F -- no --> R
    T -- no --> R
```

## Managing roles

Roles are changed with `setting_role` (and `setting`), or by an administrator. Who manages the roles without being an
administrator gives no one more than they have:

- They do not change, duplicate or delete an administrator role, and do not make a role an administrator.
- They do not change or delete their own role.
- They grant no component they do not hold themselves, and no permission on one that they lack. What the role has
  already stays, whoever holds it.

The page of a role says when it is an administrator; its components do not restrict it then. All of this is enforced
on the server, not only in the form.

## Managing users

The component `user` lets a role create, change, duplicate and remove users. It does not lead to the administration:

- Only an administrator assigns a role, whether on creating or duplicating a user or by changing one.
- Only an administrator changes or removes a user whose role is an administrator. Changing their email would let a
  password reset take over their account.

Both rules are enforced on the server, not only in the form.

## Custom resources and groups

A custom resource is shown in one of the groups of the navigation, `content`, `profile` or `sales`, or in none. The
group is chosen on the page of the resource as its navigation group. The group is its component: a user opens the
resource with the component of its group, or as an administrator.

A custom resource without a group is shown to every user in the navigation and is open to every user.
