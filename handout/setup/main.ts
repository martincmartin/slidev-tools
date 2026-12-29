// In a handout's builds only (`BUILD_VARIABLE`, ../src/deck.ts).
//
// - For the PDF tool: puts what the tool reads on the window, and makes a
//   component's error an error of the page. A production build otherwise only
//   logs it, and the handout would show a broken slide with no error.
// - For the web: puts the deck's nav on the window, where the live page reads
//   it (`navOf`, ../src/view.ts). Slidev does so on the dev server only.
import { reactive } from "vue";
import { configs, slideHeight, slideWidth, useNav } from "@slidev/client";
import type { AppSetup } from "@slidev/types";
import { routeInput } from "../src/view.ts";
import type {} from "../src/deck.ts";

const setup: AppSetup = async ({ app, router }) => {
  const build = import.meta.env.VITE_HANDOUT_BUILD;
  if (build === undefined) return;
  // Slidev's nav reads the page's address as it starts
  await router.isReady();
  const nav = app.runWithContext(useNav);
  if (build === "web") {
    window.__slidev__ = reactive({ nav });
    return;
  }
  app.config.throwUnhandledErrorInProduction = true;
  window.__handout__ = {
    canvas: { width: slideWidth.value, height: slideHeight.value },
    title: configs.title,
    slides: nav.slides.value.map(routeInput),
    go: (no, clicks = 0) => nav.go(no, clicks),
    lastClick: () => nav.clicksTotal.value,
  };
};

export default setup;
