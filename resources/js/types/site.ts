export type SiteInfo = {
    name: string;
    tagline: string;
    domain: string;
    company: {
        name: string;
        number: string;
        address: string;
        country: string;
        vat: string | null;
    };
    support: {
        email: string;
        hours: string;
        reply_within: string;
    };
    currency: { code: string; symbol: string; taxes_note: string };
    coin: { name: string; singular: string };
    descriptor: string;
    payment_methods: string[];
    legal_pages: { title: string; href: string }[];
    min_age: number;
    /** Last line of the footer (site.config.php theme.colophon). */
    colophon: string;
    /** Prices, packages and the item catalog may be shown (always true after login). */
    shop_visible: boolean;
};

export type Package = {
    key: string;
    title: string;
    coins: number;
    price: number;
    badge: string | null;
    price_label: string;
};

export type CustomAmount = {
    enabled: boolean;
    min: number;
    max: number;
    min_label: string;
    max_label: string;
    coins_per_unit: number;
};

export type Billing = {
    name: string;
    email: string;
    phone: string | null;
    address_line: string | null;
    city: string | null;
    postal_code: string | null;
    country: string | null;
    country_name: string;
};

export type Country = { code: string; name: string };

export type Paginated<T> = {
    data: T[];
    links: { url: string | null; label: string; active: boolean }[];
    current_page: number;
    last_page: number;
};
