// AUTOMATICALLY GENERATED TYPES - DO NOT EDIT

export type LookupValue = { key: string; label: string };
export type GeoLocation = { lat: number; long: number; info?: string };

export interface Ausgabenerfassung {
  record_id: string;
  createdat: string;
  updatedat: string | null;
  fields: {
    datum?: string; // Format: YYYY-MM-DD oder ISO String
    betrag?: number;
    kategorie?: LookupValue;
    zahlungsart?: LookupValue;
    beschreibung?: string;
  };
}

export const APP_IDS = {
  AUSGABENERFASSUNG: '69c2a3ce14113627867225ea',
} as const;


export const LOOKUP_OPTIONS: Record<string, Record<string, {key: string, label: string}[]>> = {
  ausgabenerfassung: {
    kategorie: [{ key: "lebensmittel", label: "Lebensmittel" }, { key: "miete_nebenkosten", label: "Miete & Nebenkosten" }, { key: "transport", label: "Transport" }, { key: "gesundheit_pflege", label: "Gesundheit & Pflege" }, { key: "kleidung", label: "Kleidung" }, { key: "unterhaltung_freizeit", label: "Unterhaltung & Freizeit" }, { key: "restaurantbesuche", label: "Restaurantbesuche" }, { key: "haushaltswaren", label: "Haushaltswaren" }, { key: "bildung", label: "Bildung" }, { key: "versicherungen", label: "Versicherungen" }, { key: "elektronik", label: "Elektronik" }, { key: "sonstiges", label: "Sonstiges" }],
    zahlungsart: [{ key: "bargeld", label: "Bargeld" }, { key: "ec_karte", label: "EC-Karte" }, { key: "kreditkarte", label: "Kreditkarte" }, { key: "ueberweisung", label: "Überweisung" }, { key: "paypal", label: "PayPal" }, { key: "lastschrift", label: "Lastschrift" }, { key: "sonstige", label: "Sonstige" }],
  },
};

export const FIELD_TYPES: Record<string, Record<string, string>> = {
  'ausgabenerfassung': {
    'datum': 'date/date',
    'betrag': 'number',
    'kategorie': 'lookup/select',
    'zahlungsart': 'lookup/radio',
    'beschreibung': 'string/textarea',
  },
};

type StripLookup<T> = {
  [K in keyof T]: T[K] extends LookupValue | undefined ? string | undefined
    : T[K] extends LookupValue[] | undefined ? string[] | undefined
    : T[K];
};

// Helper Types for creating new records (lookup fields as plain strings for API)
export type CreateAusgabenerfassung = StripLookup<Ausgabenerfassung['fields']>;