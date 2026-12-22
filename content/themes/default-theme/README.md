# hubsome default theme

The reference theme of [hubsome](https://gitlab.jonaswoehl.de/jonaswoehl/hubsome): a simple landing page and the pages every hubsome website needs.

- `config.json`: the manifest with the example options of the theme (accent color, color scheme, font, width, texts, sign in button), set in the backend under Settings → Theme.
- `views/index.hbs`: the start page. It shows the content edited in the backend, or a short introduction until there is any.
- `views/default.hbs`: every other page and post.
- `views/signin.hbs`, `views/share.hbs`, `views/status.hbs`: the pages hubsome creates during setup.
- `views/private.hbs`, `views/maintenance.hbs`: shown while the website is private or in maintenance.
- `views/shop.hbs`, `views/cart.hbs`: an example shop for the pages with the slugs `shop` and `cart` (create them in the backend) - articles with price and stock, the cart with quantities and a voucher, the checkout with PayPal, Stripe or a method without a provider (invoice, pre-payment, cash), all through the listeners of hubsome. `assets/script/shop.js` handles the client events of the checkout.
- `views/search.hbs`: an example search for a page with the slug `search` (create it in the backend), through `@hubsome/search`.
- `views/layouts/`: `default` for the website, `private` for the private-access page.
- `views/partials/`: head, header with navigation, language switch and the cart, footer, and the parts of the shop (`shop-*`).
- `assets/style/main.css`: one stylesheet, light and dark, in the design system of the hubsome backend (palette, Geist and Inter, tiles, buttons).
- `assets/fonts/`: the self-hosted fonts of the stylesheet.

No build step is needed. To build a theme or an extension of your own, start from a copy of this one. [CLAUDE.md](CLAUDE.md) explains how themes and extensions work and what hubsome offers them.
