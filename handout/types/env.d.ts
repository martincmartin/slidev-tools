// What Vite gives this package's client files.
interface ImportMetaEnv {
  readonly DEV: boolean;
  readonly BASE_URL: string;
  /** "1" in a handout's build (`BUILD_VARIABLE`, ../src/deck.ts). */
  readonly VITE_HANDOUT_BUILD?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
