/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_API_BASE_URL?: string;
  readonly VITE_SITE_URL?: string;
  readonly VITE_CONTACT_EMAIL?: string;
  readonly VITE_CONTACT_CORRECTIONS_EMAIL?: string;
  readonly VITE_CONTACT_HOURS?: string;
  readonly VITE_ADS_ENABLED?: string;
  readonly VITE_ADSENSE_CLIENT_ID?: string;
  readonly VITE_ADSENSE_SLOT_HOME?: string;
  readonly VITE_ADSENSE_SLOT_LISTING?: string;
  readonly VITE_ADSENSE_SLOT_DETAIL?: string;
  readonly VITE_AD_PREVIEW_SLOTS?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
