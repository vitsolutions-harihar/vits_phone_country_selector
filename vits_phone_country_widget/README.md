# Phone Country Code Selector (Odoo 18)

Searchable flag + dial-code selector for every phone / mobile field in
Odoo — no external API, no internet call, no image assets. Uses Odoo's
own `res.country.phone_code` data, fetched once per browser session.

## Install

1. Copy the `custom_phone_country_widget` folder into your Odoo `addons`
   path (e.g. `/mnt/extra-addons/`).
2. Update the apps list: Settings → Activate developer mode → Apps →
   Update Apps List.
3. Search for **"Phone Country Code Selector"** and install it.
4. Hard refresh the browser (Ctrl+Shift+R) so the new JS assets load.

## How it works

- `res.country` already stores each country's **dial code** in the
  `phone_code` field — nothing to fetch from outside Odoo.
- The widget registers itself under the key `phone` in the Odoo field
  registry, with `{ force: true }`. Odoo's own `widget="phone"` (the
  default for phone-type Char fields on `res.partner`, `hr.employee`,
  `crm.lead`, etc.) is overridden globally — so the selector shows up
  everywhere phone/mobile fields already exist, **without editing any
  existing views**.
- To use it explicitly on a custom field, add
  `widget="phone_country_selector"` to that field in your XML view.
- Stored value stays a normal string, e.g. `+91 9876543210` — fully
  compatible with existing search, export, and reporting.

## Website / Portal pages

The frontend widget automatically enhances common phone/mobile input names:
`phone`, `mobile`, `phone_number`, `mobile_number`, names ending in `_phone`
or `_mobile`, and inputs with `autocomplete="tel"`. This covers matching
fields on Contact Us, portal account details, checkout/address forms, and
other website forms. Custom themes using a different field name can add the
CSS class `o_phone_country_input`.

A small JSON controller (`/phone_country/countries`) serves Odoo's country
calling codes. The list is cached in the browser session.

## Important compatibility note

This release targets Odoo 18. The global override affects every backend field that uses Odoo's standard
`phone` widget. During installation, the module also creates inherited views
for Char fields whose technical names contain `phone` or `mobile` in installed
form, list, and kanban primary views. The hook runs at installation time; applications installed afterwards are
still covered when they use Odoo's standard `phone` widget, while custom Char
fields may need a dedicated integration. Website/portal pages automatically enhance common input names
(`phone`, `mobile`, `phone_number`, `mobile_number`); custom themes with other
field names can add `o_phone_country_input`. Because the widget replaces the
native phone renderer, verify readonly display and native call/WhatsApp actions
in your exact Odoo build before production deployment.

## Migrating to Odoo 16 / 17 / 19

The Owl component + field-registry pattern used here (`registry.category
("fields").add(...)`, `standardFieldProps`, `useService`) has been stable
since Odoo 16 and continues into 19, so migration is mostly mechanical:

1. Copy the module folder into the target version's addons path.
2. Bump `version` in `__manifest__.py` (e.g. `17.0.1.0.0`).
3. Re-check import paths — occasionally a helper moves between
   `@web/core/...` and `@web/views/...` between major versions; the
   browser console will point to any broken import immediately.
4. Re-test: open a form with a phone field, confirm the dropdown renders
   and the value saves as `+<code> <number>`.

No Python model changes are required for any version, since `phone_code`
on `res.country` has been present since long before Odoo 16.
