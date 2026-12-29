// What Vite gives this package's client files.
interface ImportMetaEnv {
  readonly DEV: boolean;
  /** Only in a handout's build (`BUILD_VARIABLE`, ../src/deck.ts). */
  readonly VITE_HANDOUT_BUILD?: import("../src/deck.ts").HandoutBuild;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
