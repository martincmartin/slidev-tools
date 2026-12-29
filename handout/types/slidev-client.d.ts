// The part of @slidev/client that this package uses, for its own type check
// only (../tsconfig.json). The client ships its TypeScript source, which fails
// this project's strict options, so the check reads this declaration
// instead. Vite still bundles the real package. From Slidev 53.5
// (@slidev/client: env.ts, composables/useNav.ts): check it after an upgrade.
import type { ComputedRef, Ref } from "vue";
import type { RoutedSlide } from "../src/view.ts";

export declare const configs: { readonly title: string };
export declare const slideWidth: ComputedRef<number>;
export declare const slideHeight: ComputedRef<number>;
export declare function useNav(): {
  readonly slides: Ref<readonly RoutedSlide[]>;
  readonly clicksTotal: ComputedRef<number>;
  readonly go: (no: number, clicks?: number) => Promise<void>;
  /** vue-router's, as far as this package uses it. */
  readonly router: {
    /** A new object each time that the page's address changes the route. */
    readonly currentRoute: Ref<object>;
    readonly resolve: (to: {
      readonly path: string;
      readonly query: Readonly<Record<string, string>>;
    }) => { readonly href: string };
  };
};
