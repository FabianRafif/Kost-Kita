import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: ["/admin", "/mitra", "/api/"],
      },
    ],
    sitemap: "https://kostkitaid-nu.vercel.app/sitemap.xml",
  };
}
