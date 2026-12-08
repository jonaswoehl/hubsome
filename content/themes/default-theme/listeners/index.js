/**
 * the listeners of the theme, by the name the `on` helper binds them with: `{{on "click" "area/action"}}`.
 *
 * the theme needs none of its own: signin and private access use the listeners hubsome ships
 * (`@hubsome/signin/request`, `@hubsome/signin/request-private-access`). a listener of the theme is
 * `export default async function (target, options, context, utility) { … }` - see CLAUDE.md
 */
export default {};
