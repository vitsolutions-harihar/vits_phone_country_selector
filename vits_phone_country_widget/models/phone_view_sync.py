"""Create targeted inherited views for phone/mobile fields in installed apps.

The global `phone` field widget handles standard Odoo phone widgets. This
supplement adds our explicit widget to plain Char phone/mobile fields found in
installed backend form/list/kanban primary views, without depending on every
optional Odoo application.
"""

from lxml import etree



AUTO_VIEW_PREFIX = "vits.phone.country.auto."


def sync_phone_country_views(env):
    """Create missing inherited views for installed models' phone/mobile fields."""
    View = env["ir.ui.view"].sudo()
    views = View.search([
        ("active", "=", True),
        ("inherit_id", "=", False),
        ("type", "in", ["form", "list", "kanban"]),
        ("model", "!=", False),
    ])

    for view in views:
        model_name = view.model
        model = env.registry.get(model_name)
        if not model:
            continue

        target_names = [
            name for name, field in model._fields.items()
            if field.type == "char" and ("phone" in name.lower() or "mobile" in name.lower())
        ]
        if not target_names:
            continue

        try:
            arch = etree.fromstring(view.arch_db.encode() if isinstance(view.arch_db, str) else view.arch_db)
        except (etree.XMLSyntaxError, TypeError, AttributeError):
            continue

        present_names = {
            node.get("name")
            for node in arch.xpath(".//field[@name]")
        }
        target_names = [name for name in target_names if name in present_names]
        if not target_names:
            continue

        generated_name = f"{AUTO_VIEW_PREFIX}{view.id}"
        if View.search_count([("name", "=", generated_name), ("inherit_id", "=", view.id)]):
            continue

        data = etree.Element("data")
        for field_name in target_names:
            xpath = etree.SubElement(
                data,
                "xpath",
                expr=f"//field[@name='{field_name}']",
                position="attributes",
            )
            attribute = etree.SubElement(xpath, "attribute", name="widget")
            attribute.text = "phone_country_selector"

        View.create({
            "name": generated_name,
            "model": model_name,
            "inherit_id": view.id,
            "priority": 90,
            "mode": "extension",
            "arch_db": etree.tostring(data, encoding="unicode"),
            "active": True,
        })


def post_init_hook(env):
    """Odoo 18 post-install hook: include views of apps already installed."""
    sync_phone_country_views(env)
