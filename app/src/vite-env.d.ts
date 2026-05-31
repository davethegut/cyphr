/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_BASE: string;
  readonly VITE_CYPHR_API: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
