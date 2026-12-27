// In a handout's build only (`BUILD_VARIABLE`, ../src/deck.ts): puts what the
// PDF tool reads on the window, and makes a component's error an error of the
// page. A production build otherwise only logs it, and the handout would show
// a broken slide with no error.
import { configs, slideHeight, slideWidth, useNav } from "@slidev/client";
import type { AppSetup } from "@slidev/types";
import { routeInput } from "../src/view.ts";
import type {} from "../src/deck.ts";

const setup: AppSetup = async ({ app, router }) => {
  if (import.meta.env.VITE_HANDOUT_BUILD !== "1") return;
  app.config.throwUnhandledErrorInProduction = true;
  // Slidev's nav reads the page's address as it starts
  await router.isReady();
  const nav = app.runWithContext(useNav);
  window.__handout__ = {
    canvas: { width: slideWidth.value, height: slideHeight.value },
    title: configs.title,
    slides: nav.slides.value.map(routeInput),
    go: (no, clicks = 0) => nav.go(no, clicks),
    lastClick: () => nav.clicksTotal.value,
  };
};

export default setup;
