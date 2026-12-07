# Roles

For administrators of the backend. A role says which parts of the backend a user may open and change. Every user
of the backend has one role, and a role holds **components**. Roles are managed under Roles in the administration;
a user gets their role on their user page. The component that opens each resource is listed in
[resources.md](resources.md).

The navigation shows only the components of the role, and the server enforces them as well: a page or an action the
role holds no component for stays closed, even when its address is typed in or its action is sent by hand.

## Contents

1. [Components](#components)
2. [Open to every signed-in user](#open-to-every-signed-in-user)
3. [The administration](#the-administration)
4. [How the server enforces a role](#how-the-server-enforces-a-role)
5. [Managing users](#managing-users)
6. [Custom resources and groups](#custom-resources-and-groups)

## Components

Each component opens the pages listed for it. A role needs only one of the components a page accepts.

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
| `setting` | The administration - everything, see [The administration](#the-administration) |

Tags open with any of `page`, `post` or `article`, since tags belong to these.

The role created by the setup, `admin`, holds every component. It is a system role and can not be deleted.

## Open to every signed-in user

Whatever the role holds, every user of the backend reaches:

- their own profile: name, password, passkeys, two-factor authentication, their sessions and the preferences of
  their backend
- the signin
- custom resources without a group

A user whose role lacks `dashboard` lands on their profile after the signin.

## The administration

`setting` is the component of the administration. A role with it may do everything, because its pages reach the
whole instance:

- settings, themes and extensions. An extension runs code on the server, so whoever can upload or activate a theme
  can do anything
- API keys, webhooks, scripts, mailboxes, AI instances and payment methods
- backups, including their restore
- roles, resources, fields, templates and member access
- countries, units, tax rates, translations, navigations, collections, cookies, policies and globals

Every page of the backend that is not listed under [Components](#components), is not open to everyone and is not a
custom resource belongs to the administration.

## How the server enforces a role

**Pages.** Before a page of the backend is rendered, the first segment of its address decides which components it
needs - `page` for everything under `/<backend>/page/…`, for example. A page the role holds no component for is not
rendered; the user is sent to their profile instead. Since a page registers its actions while it is rendered, this
keeps the actions of a closed page from the user as well. The item a page shows is named by a `uuid` in its address,
and the server accepts nothing but a uuid there.

**Listeners.** Every action a page sends to the server is checked again when it arrives, including those of the
layout and of partials, which every page has. The actions of the administration (API keys, backups, roles, scripts,
webhooks, mailboxes, AI instances, payment methods, resources, fields, templates, settings, theme upload) need
`setting` wherever they are sent from. Actions on users need `user`, except a user changing the layout of their own
backend. An action that acts on an item of a resource needs the component of that resource. The functions of the AI
need `ai`, and on an item the component of its resource as well. The actions of the setup run only until the setup
is complete. Any other action is open to every signed-in user, but it is only registered on a page the user may
open. The search of the backend returns only the resources whose pages the user may open.

```mermaid
flowchart TD
    A[Page is opened] --> B{Open to everyone?}
    B -- yes --> OK[Rendered]
    B -- no --> C{Role holds setting?}
    C -- yes --> OK
    C -- no --> D{Custom resource?}
    D -- yes --> E{Role holds its group?}
    D -- no --> F{Role holds a component of the page?}
    E -- yes --> OK
    F -- yes --> OK
    E -- no --> R[Sent to the profile]
    F -- no --> R
```

## Managing users

The component `user` lets a role create, change, duplicate and remove users. It does not lead to the administration:

- Only a role with `setting` assigns a role, whether on creating a user or by changing one.
- Only a role with `setting` changes or removes a user whose role holds `setting`. Changing their email would let a
  password reset take over their account.

Both rules are enforced on the server, not only in the form.

## Custom resources and groups

A custom resource is shown in one of the groups of the navigation, `content`, `profile` or `sales`, or in none. The
group is chosen on the page of the resource as its navigation group. The group is its component: a user opens the
resource with the component of its group, or with `setting`.

A custom resource without a group is shown to every user in the navigation and is open to every user.
