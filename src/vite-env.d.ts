/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_AIS_KEY: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
