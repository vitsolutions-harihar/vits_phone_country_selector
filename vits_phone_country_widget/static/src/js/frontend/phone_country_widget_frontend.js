/** @odoo-module **/

import publicWidget from "@web/legacy/js/public/public_widget";
import { rpc } from "@web/core/network/rpc";

/**
 * Same emoji-flag trick as the backend widget - no image assets needed,
 * which is exactly what keeps this easy to carry across Odoo versions.
 */
function flagEmoji(isoCode) {
    if (!isoCode || isoCode.length !== 2) {
        return "🏳️";
    }
    return String.fromCodePoint(
        ...isoCode
            .toUpperCase()
            .split("")
            .map((c) => 0x1f1e6 + (c.charCodeAt(0) - 65))
    );
}

let countriesCache = null;

/** Fetch once per browser session; cache in sessionStorage across page loads. */
async function getCountries() {
    if (countriesCache) {
        return countriesCache;
    }
    const stored = sessionStorage.getItem("o_phone_country_list");
    if (stored) {
        countriesCache = JSON.parse(stored);
        return countriesCache;
    }
    countriesCache = await rpc("/phone_country/countries", {});
    sessionStorage.setItem("o_phone_country_list", JSON.stringify(countriesCache));
    return countriesCache;
}
async function getCompanyCountry() {
    const company = await rpc("/phone_country/company_country", {});
    return company?.code || null;
}
publicWidget.registry.PhoneCountrySelector = publicWidget.Widget.extend({
    // Automatically cover standard website/portal phone inputs. Custom
    // fields can opt in with the explicit CSS class. Keep selectors narrow
    // to avoid changing unrelated text inputs.
    //
    // Optional data-attributes read off the same element:
    //   data-country-default="AE"     -> pre-select this ISO country
    //   data-phone-format="digits"    -> combined value has NO "+" and NO
    //                                     space, e.g. "971501234567"
    //                                     (default is "intl": "+971 501234567")
    selector: [
        ".o_phone_country_input",
        'input[name="phone"]:not([type="hidden"])',
        'input[name="mobile"]:not([type="hidden"])',
        'input[name="phone_number"]:not([type="hidden"])',
        'input[name="mobile_number"]:not([type="hidden"])',
        'input[name$=".phone"]:not([type="hidden"])',
        'input[name$=".mobile"]:not([type="hidden"])',
        'input[name$="_phone"]:not([type="hidden"])',
        'input[name$="_mobile"]:not([type="hidden"])',
        'input[autocomplete="tel"]:not([type="hidden"])',
    ].join(", "),

    /**
     * @override
     */
    async start() {
        await this._super(...arguments);
        if (this.el.dataset.phoneCountryReady) {
            return;
        }
        this.el.dataset.phoneCountryReady = "1";
        [this.countries, this.companyCountry] = await Promise.all([
            getCountries(),
            getCompanyCountry(),
        ]);
        this._buildUI();
    },

    _buildUI() {
        const input = this.el;
        const originalName = input.name;
        const originalId = input.id;
        const format = input.dataset.phoneFormat || "intl"; // "intl" | "digits"
        const defaultIso = (input.dataset.countryDefault || this.companyCountry || "").toUpperCase();
        const wasRequired = input.hasAttribute("required");
        const originalPattern = input.getAttribute("pattern");

        // The visible field only ever holds the local number typed by the
        // user (no cursor-jump issues while typing). A hidden field carries
        // the combined value that actually gets submitted / read by your
        // own JS - and it takes over the ORIGINAL name AND id, so any
        // existing code doing document.getElementById('iMobile') or
        // form.querySelector('[name="mobile"]') keeps working unmodified,
        // now returning the combined value instead.
        const hidden = document.createElement("input");
        hidden.type = "hidden";
        if (originalName) {
            hidden.name = originalName;
            input.removeAttribute("name");
        }
        if (originalId) {
            hidden.id = originalId;
            input.id = originalId + "_local";
        }

        const wrapper = document.createElement("div");
        wrapper.className =
            "o_phone_country_field d-inline-flex align-items-stretch position-relative w-100";

        const btn = document.createElement("button");
        btn.type = "button";
        btn.className =
            "btn btn-outline-secondary o_phone_country_btn d-flex align-items-center";
        btn.innerHTML =
            '<span class="o_phone_flag me-1">🌐</span>' +
            '<span class="o_phone_dial">Code</span>' +
            '<i class="fa fa-caret-down ms-1"/>';

        const dropdown = document.createElement("div");
        dropdown.className = "o_phone_country_dropdown shadow-sm d-none";

        const search = document.createElement("input");
        search.type = "text";
        search.className = "form-control o_phone_country_search";
        search.placeholder = "Search country, ISO code or dial code...";

        const list = document.createElement("ul");
        list.className = "o_phone_country_list list-unstyled m-0";

        const errorEl = document.createElement("small");
        errorEl.className = "o_phone_country_error text-danger d-none";
        errorEl.style.cssText = "display:none;font-size:11px;margin-top:4px;";

        let selected = null;

        const applyButton = (country) => {
            btn.querySelector(".o_phone_flag").textContent = flagEmoji(country.code);
            btn.querySelector(".o_phone_dial").textContent = "+" + country.phone_code;
        };

        const syncHidden = () => {
            const digits = input.value.replace(/\D/g, "");
            if (!selected) {
                hidden.value = digits;
            } else if (format === "digits") {
                hidden.value = String(selected.phone_code) + digits;
            } else {
                hidden.value = ("+" + selected.phone_code + " " + digits).trim();
            }
        };

        // Replicates required / pattern validation that the ORIGINAL input
        // used to provide natively. Hidden inputs are always skipped by the
        // browser's built-in constraint validation, so once we move the
        // field off-screen we must re-check this ourselves before submit.
        const validate = () => {
            let msg = "";
            if (wasRequired && !hidden.value) {
                msg = "This field is required.";
            } else if (originalPattern && hidden.value) {
                const re = new RegExp("^(?:" + originalPattern + ")$");
                if (!re.test(hidden.value)) {
                    msg = "Please enter digits only, including the country code.";
                }
            }
            if (msg) {
                errorEl.textContent = msg;
                errorEl.style.display = "block";
                input.classList.add("is-invalid");
            } else {
                errorEl.style.display = "none";
                input.classList.remove("is-invalid");
            }
            return !msg;
        };
        // Exposed so page-level submit handlers can call it explicitly,
        // e.g. window.__phoneCountryValidate('iMobile')
        window.__phoneCountryFields = window.__phoneCountryFields || {};
        if (originalId) {
            window.__phoneCountryFields[originalId] = validate;
        }

        const renderList = (filter = "") => {
            list.innerHTML = "";
            const q = filter.trim().toLowerCase();
            const items = this.countries.filter(
                (c) =>
                    !q ||
                    c.name.toLowerCase().includes(q) ||
                    String(c.phone_code).includes(q) ||
                    (c.code || "").toLowerCase().includes(q)
            );
            if (!items.length) {
                const empty = document.createElement("li");
                empty.className = "o_phone_country_empty text-muted";
                empty.textContent = "No match found";
                list.appendChild(empty);
                return;
            }
            items.forEach((c) => {
                const li = document.createElement("li");
                li.className = "o_phone_country_item d-flex align-items-center";
                li.innerHTML =
                    `<span class="o_phone_flag me-2">${flagEmoji(c.code)}</span>` +
                    `<span class="o_phone_country_name flex-grow-1"></span>` +
                    `<span class="o_phone_country_code text-muted">+${c.phone_code}</span>`;
                li.querySelector(".o_phone_country_name").textContent = c.name;
                li.addEventListener("click", () => {
                    selected = c;
                    applyButton(c);
                    dropdown.classList.add("d-none");
                    syncHidden();
                    validate();
                });
                list.appendChild(li);
            });
        };
        renderList();

        search.addEventListener("input", (ev) => renderList(ev.target.value));
        btn.addEventListener("click", (ev) => {
            ev.stopPropagation();
            dropdown.classList.toggle("d-none");
        });
        document.addEventListener("click", () => dropdown.classList.add("d-none"));
        dropdown.addEventListener("click", (ev) => ev.stopPropagation());
        input.addEventListener("input", syncHidden);
        input.addEventListener("blur", validate);

        dropdown.appendChild(search);
        dropdown.appendChild(list);

        input.parentNode.insertBefore(wrapper, input);
        wrapper.appendChild(btn);
        wrapper.appendChild(input);
        wrapper.appendChild(hidden);
        wrapper.appendChild(dropdown);
        wrapper.parentNode.insertBefore(errorEl, wrapper.nextSibling);
        input.classList.add("o_phone_number_input", "form-control");
        input.removeAttribute("required");
        input.removeAttribute("pattern");
        input.setAttribute("placeholder", "Phone number");

        // Pre-select a default country (e.g. AE) if requested, and try to
        // parse any server-rendered pre-filled value (t-att-value) so
        // editing an existing profile shows the right flag + local number.
        const initial = hidden.value || input.value;
        let matched = null;
        if (initial) {
            const digitsOnly = initial.replace(/\D/g, "");
            matched = [...this.countries]
                .sort((a, b) => String(b.phone_code).length - String(a.phone_code).length)
                .find((c) => digitsOnly.startsWith(String(c.phone_code)));
        }
        if (matched) {
            selected = matched;
            applyButton(matched);
            input.value = initial.replace(/\D/g, "").slice(String(matched.phone_code).length);
        } else if (defaultIso) {
            const def = this.countries.find((c) => c.code === defaultIso);
            if (def) {
                selected = def;
                applyButton(def);
            }
        }

        syncHidden();
    },
});

export default publicWidget.registry.PhoneCountrySelector;
