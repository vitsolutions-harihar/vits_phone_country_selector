{
    'name': 'Phone Country Code Selector',
    'version': '18.0.1.0.0',
    'category': 'Tools',
    'summary': 'Adds a searchable flag + dial-code selector to every phone/mobile field',
    'description': """
Phone Country Code Selector
============================

Adds a searchable country flag + dial-code selector to phone/mobile fields
across installed Odoo backend views and common website/portal forms. It uses
Odoo's built-in ``res.country.phone_code`` data and requires no external API.

Highlights
----------
* Overrides Odoo's standard ``phone`` field widget.
* At installation, creates targeted inherited views for Char fields whose
  technical names contain ``phone`` or ``mobile`` in installed form, list,
  and kanban primary views.
* Website and portal forms automatically detect common phone/mobile input
  names; custom inputs can opt in with ``o_phone_country_input``.
* Searchable country dropdown (country name, ISO code, or dial code).
* Country data is read from Odoo's own ``res.country`` model.

Website / Portal
----------------
The frontend selector automatically covers common phone/mobile input names
on Contact Us, portal account details, checkout/address forms, and similar
website forms. Custom themes using different input names can add the CSS
class ``o_phone_country_input``.

Compatibility
-------------
This release targets Odoo 18. The installation hook scans applications already
installed in the database. Standard ``widget="phone"`` fields in later-installed
apps are still covered by the registry override; custom Char fields may need
a dedicated integration.
""",
    "author": "Virupaksha IT Solutions",
    "maintainer": "Virupaksha IT Solutions",
    "support": "support@virupakshaitsolutions.in",
    'license': 'OPL-1',
    'depends': ['base', 'web', 'website'],
    'post_init_hook': 'post_init_hook',
    'assets': {
        'web.assets_backend': [
            'vits_phone_country_widget/static/src/scss/phone_country_widget.scss',
            'vits_phone_country_widget/static/src/js/phone_country_widget.js',
            'vits_phone_country_widget/static/src/xml/phone_country_widget.xml',
        ],
        'web.assets_frontend': [
            'vits_phone_country_widget/static/src/scss/phone_country_widget.scss',
            'vits_phone_country_widget/static/src/js/frontend/phone_country_widget_frontend.js',
        ],
    },
    "images": ["static/description/banner.gif"],
    'installable': True,
    'application': False,
    'auto_install': False,
    "price": 4.99,
    "currency": "EUR",
}
