from odoo import http
from odoo.http import request


class PhoneCountryController(http.Controller):
    """Serves the country dial-code list to website (frontend) pages.

    Kept as a tiny JSON endpoint (instead of embedding data straight into
    every QWeb template) so it works identically on ANY page - Contact Us,
    eCommerce checkout, Portal forms, custom snippets - without needing to
    inherit each one individually. The frontend JS widget calls this once
    and caches the result in sessionStorage for the rest of the browsing
    session.
    """

    @http.route(
        "/phone_country/countries",
        type="json",
        auth="public",
        website=True,
        csrf=False,
    )
    def get_countries(self):
        countries = (
            request.env["res.country"]
            .sudo()
            .search_read(
                [("phone_code", "!=", False)],
                ["name", "phone_code", "code"],
                order="name asc",
            )
        )
        return countries

    @http.route('/phone_country/company_country', type='json', auth='user')
    def get_company_country(self):
        company = request.env.company
        return {
            'code': company.country_id.code or False,
        }
