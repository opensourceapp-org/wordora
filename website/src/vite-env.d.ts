/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_WORDORA_APP_URL?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
