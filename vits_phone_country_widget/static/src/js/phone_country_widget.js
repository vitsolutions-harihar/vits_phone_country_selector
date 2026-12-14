/** @odoo-module **/

import { registry } from "@web/core/registry";
import { standardFieldProps } from "@web/views/fields/standard_field_props";
import { useService } from "@web/core/utils/hooks";
import {
    Component,
    useState,
    onWillStart,
    onWillUpdateProps,
    useRef,
    useExternalListener,
} from "@odoo/owl";

function flagEmoji(isoCode) {
    if (!isoCode || isoCode.length !== 2) {
        return "🏳️";
    }
    const codePoints = isoCode
        .toUpperCase()
        .split("")
        .map((c) => 0x1f1e6 + (c.charCodeAt(0) - 65));
    return String.fromCodePoint(...codePoints);
}

// Many countries share one dial code (+1 = US, Canada, Jamaica...).
// The phone is stored as digits only, so the country cannot be known from
// the digits alone. When a dial code is shared and the user has not picked
// a country, we use this "main country" for that dial code.
const PRIMARY_COUNTRY_BY_DIAL_CODE = {
    "1": "US",
    "7": "RU",
    "44": "GB",
    "47": "NO",
    "61": "AU",
    "212": "MA",
    "262": "RE",
    "358": "FI",
    "590": "GP",
};

let countriesCache = null;

export class PhoneCountryField extends Component {
    static template = "hms_phone_country_widget.PhoneCountryField";
    static props = { ...standardFieldProps };

    setup() {
        this.orm = useService("orm");
        this.rootRef = useRef("root");

        this.companyCountry = null;

        // Only UI state lives here. Phone value is always read
        // directly from the record data.
        this.state = useState({
            open: false,
            search: "",
            countries: [],
            // Country explicitly picked by the user from the dropdown.
            // Needed because many countries share the same dial code.
            selectedCountryId: null,
        });

        onWillStart(async () => {
            if (!countriesCache) {
                countriesCache = await this.orm.searchRead(
                    "res.country",
                    [["phone_code", "!=", false]],
                    ["name", "phone_code", "code"],
                    { order: "name asc" }
                );
            }

            this.state.countries = countriesCache;

            const userData = await this.orm.call(
                "res.users",
                "read",
                [[this.props.record.context.uid], ["company_id"]]
            );

            const companyId = userData[0]?.company_id?.[0];

            if (companyId) {
                const companyData = await this.orm.read(
                    "res.company",
                    [companyId],
                    ["country_id"]
                );

                const countryId = companyData[0]?.country_id?.[0];

                this.companyCountry =
                    this.state.countries.find(
                        (c) => c.id === countryId
                    ) || null;
            }
        });

        // Different record loaded (pager / new record): forget the old pick.
        onWillUpdateProps((nextProps) => {
            if (nextProps.record.resId !== this.props.record.resId) {
                this.state.selectedCountryId = null;
            }
        });

        useExternalListener(window, "click", (ev) => {
            if (
                this.state.open &&
                this.rootRef.el &&
                !this.rootRef.el.contains(ev.target)
            ) {
                this.state.open = false;
            }
        });
    }

    get currentValue() {
        return this.props.record.data[this.props.name] || "";
    }

    get currentDigits() {
        return this.currentValue.replace(/\D/g, "");
    }

    /**
     * Find the best country for the given digits when the user has not
     * picked one. Longest dial code wins; if several countries share it,
     * prefer the company country, then the main country of that dial
     * code, then the first one.
     */
    _matchCountryByDigits(digits) {
        const candidates = this.state.countries.filter((c) =>
            digits.startsWith(String(c.phone_code))
        );
        if (!candidates.length) {
            return null;
        }

        const longest = Math.max(
            ...candidates.map((c) => String(c.phone_code).length)
        );
        const sameCode = candidates.filter(
            (c) => String(c.phone_code).length === longest
        );
        if (sameCode.length === 1) {
            return sameCode[0];
        }

        if (
            this.companyCountry &&
            sameCode.some((c) => c.id === this.companyCountry.id)
        ) {
            return this.companyCountry;
        }

        const primaryIso =
            PRIMARY_COUNTRY_BY_DIAL_CODE[String(sameCode[0].phone_code)];
        const primary = sameCode.find((c) => c.code === primaryIso);
        return primary || sameCode[0];
    }

    get selectedCountry() {
        const digits = this.currentDigits;

        // 1) Country picked by the user wins, as long as it still fits
        //    the number (or the number is still empty).
        if (this.state.selectedCountryId) {
            const picked = this.state.countries.find(
                (c) => c.id === this.state.selectedCountryId
            );
            if (
                picked &&
                (!digits || digits.startsWith(String(picked.phone_code)))
            ) {
                return picked;
            }
        }

        // 2) Otherwise detect it from the digits.
        if (digits && this.state.countries.length) {
            const match = this._matchCountryByDigits(digits);
            if (match) {
                return match;
            }
        }

        // 3) Default to current company's country.
        return this.companyCountry || null;
    }

    get numberPart() {
        const digits = this.currentDigits;
        const country = this.selectedCountry;

        if (
            !country ||
            !digits.startsWith(String(country.phone_code))
        ) {
            return digits;
        }

        return digits.slice(String(country.phone_code).length);
    }

    get filteredCountries() {
        const q = this.state.search.trim().toLowerCase();

        if (!q) {
            return this.state.countries;
        }

        return this.state.countries.filter(
            (c) =>
                c.name.toLowerCase().includes(q) ||
                String(c.phone_code).includes(q) ||
                (c.code || "").toLowerCase().includes(q)
        );
    }

    flagEmoji(code) {
        return flagEmoji(code);
    }

    get currentFlag() {
        const country = this.selectedCountry;
        return country ? flagEmoji(country.code) : "🌐";
    }

    toggleDropdown() {
        this.state.open = !this.state.open;

        if (this.state.open) {
            this.state.search = "";
        }
    }

    selectCountry(country) {
        this.state.open = false;
        // Remember the exact country, so the flag does not jump to another
        // country with the same dial code (e.g. US -> Canada for +1).
        this.state.selectedCountryId = country.id;

        const value = String(country.phone_code) + this.numberPart;

        this.props.record.update({
            [this.props.name]: value,
        });
    }

    onNumberInput(ev) {
        const newDigits = ev.target.value.replace(/\D/g, "");
        const country = this.selectedCountry;
        const dial = country ? String(country.phone_code) : "";

        this.props.record.update({
            [this.props.name]: dial + newDigits,
        });
    }
}

const fieldDefinition = {
    component: PhoneCountryField,
    displayName: "Phone with Country Code",
    supportedTypes: ["char"],
};

// Keep explicit custom widget and override standard Odoo phone widget.
registry.category("fields").add(
    "phone_country_selector",
    fieldDefinition
);

registry.category("fields").add(
    "phone",
    fieldDefinition,
    { force: true }
);
