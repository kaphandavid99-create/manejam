"use client";

import dynamic from "next/dynamic";

/** Decorative WebGL backgrounds — loaded on demand so `three` stays out of the initial bundle. */
export const HeroScene = dynamic(() => import("./hero-scene").then((m) => m.HeroScene), { ssr: false });
export const FooterScene = dynamic(() => import("./footer-scene").then((m) => m.FooterScene), { ssr: false });
