// The live page (../views/HandoutPage.vue), at /handout/<slide>, with the
// slide's click in `clicks`, as a slide's address has it; /handout goes to
// the first slide. On the dev server only: the handout is the PDF
// (../docs/handout.md). The slide's parameter is not `no`, the name in
// Slidev's routes: Slidev sends a route whose `no` names no slide, such as
// /handout/100, to the deck's last slide, out of the live page.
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

const setup: RoutesSetup = (routes) =>
  import.meta.env.DEV ? [...handoutRoutes, ...routes] : routes;

export default setup;
