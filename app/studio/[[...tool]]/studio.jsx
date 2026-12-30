"use client";

import dynamic from "next/dynamic";

// The Studio only works in the browser. Rendering it on the server too would put all of Sanity in the Worker.
const Studio = dynamic(
  async () => {
    const [{ NextStudio }, { default: config }] = await Promise.all([
      import("next-sanity/studio"),
      import("@/sanity.config"),
    ]);
    return function Studio() {
      return <NextStudio config={config} />;
    };
  },
  { ssr: false },
);

export default Studio;
