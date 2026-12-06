const APP_CONFIG = {
    // CSV pubblico della scheda recap sito (solo date)
    googleSheetUrl: "https://docs.google.com/spreadsheets/d/e/2PACX-1vSpD5qP7GCu4Gc5kSygFxcVFDzwELlnZjGynvvkNJeW4gVPScMT08xxxSRwjSC9cLSaW9xZmK2cFuEi/pub?gid=1250803372&single=true&output=csv",

    // EmailJS (da configurare nel tuo account)
    emailjs: {
        publicKey: "TUA_PUBLIC_KEY",
        serviceId: "TUO_SERVICE_ID",
        templateId: "TUO_TEMPLATE_ID"
    },

    prices: { standard: 150, winter: 220 },
    markup: { 3: 1.15, 4: 1.30, 5: 1.45, 6: 1.60 },
    childExtra: 0.03,
    marketingMultiplier: 1.13 
};
