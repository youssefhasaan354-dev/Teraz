import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "طِراز للأثاث والمطابخ (TERAZ)",
    short_name: "TERAZ",
    description:
      "تصميم وتنفيذ أفخم المطابخ الخشبية والألوميتال، الكلادينج المعماري، والموبيليا الفاخرة في مصر.",
    start_url: "/",
    display: "standalone",
    background_color: "#F7F2EA",
    theme_color: "#1C1512",
    lang: "ar",
    dir: "rtl",
    icons: [
      {
        src: "/brand/icon-192.png",
        sizes: "192x192",
        type: "image/png",
      },
      {
        src: "/brand/icon-512.png",
        sizes: "512x512",
        type: "image/png",
      },
      {
        src: "/brand/logo-mark.svg",
        sizes: "any",
        type: "image/svg+xml",
      },
    ],
  };
}
