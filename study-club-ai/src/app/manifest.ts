import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Study Club AI",
    short_name: "Study Club",
    description: "Multi-character study and group chat with shared cross-chat memory.",
    start_url: "/",
    display: "standalone",
    background_color: "#fafafa",
    theme_color: "#111827",
    icons: [
      {
        src: "/icon.svg",
        sizes: "any",
        type: "image/svg+xml",
        purpose: "any",
      },
    ],
  };
}
