// The live page (../views/HandoutPage.vue), at /handout/<slide>, with the
// slide's click in `clicks`, as a slide's address has it; /handout goes to
// the first slide. On the dev server, and in the web build (`buildWeb`,
// ../src/build.ts), where the site's own address goes there too.
//
// The slide's parameter is not `no`, the name in Slidev's routes: Slidev sends
// a route whose `no` names no slide, such as /handout/100, to the deck's last
// slide, out of the live page.
import type { RoutesSetup } from "@slidev/types";

const handoutRoutes: Parameters<RoutesSetup>[0] = [
  { path: "/handout", redirect: "/handout/1" },
  {
    name: "handout",
    path: "/handout/:slide(\\d+)",
    component: () => import("../views/HandoutPage.vue"),
    props: (route) => ({
      no: Number(route.params["slide"]),
      clicks: Number(route.query["clicks"] ?? 0) || 0,
    }),
  },
];

const setup: RoutesSetup = (routes) => {
  if (import.meta.env.VITE_HANDOUT_BUILD === "web") {
    // The path is "", as in Slidev's own route to slide 1. Not an oversight:
    // vue-router ranks "/" after it, so the site would open the deck.
    return [{ path: "", redirect: "/handout/1" }, ...handoutRoutes, ...routes];
  }
  return import.meta.env.DEV ? [...handoutRoutes, ...routes] : routes;
};

export default setup;
