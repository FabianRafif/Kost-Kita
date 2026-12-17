import type { MetadataRoute } from "next";
import { query } from "@/lib/db/mysql";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = "https://kostkitaid-nu.vercel.app";
  const staticRoutes: MetadataRoute.Sitemap = [
    { url: `${baseUrl}/`, lastModified: new Date(), changeFrequency: "daily", priority: 1 },
    { url: `${baseUrl}/favorit`, lastModified: new Date(), changeFrequency: "weekly", priority: 0.6 },
    { url: `${baseUrl}/bandingkan`, lastModified: new Date(), changeFrequency: "weekly", priority: 0.6 },
    { url: `${baseUrl}/login`, lastModified: new Date(), changeFrequency: "monthly", priority: 0.4 },
    { url: `${baseUrl}/register`, lastModified: new Date(), changeFrequency: "monthly", priority: 0.5 },
  ];

  try {
    const props = await query<{ slug: string; updated_at: string | Date | null }>(
      "SELECT slug, updated_at FROM properties WHERE deleted_at IS NULL AND is_published = 1 LIMIT 200"
    );
    const dynamicRoutes: MetadataRoute.Sitemap = props.map((p) => ({
      url: `${baseUrl}/kos/${p.slug}`,
      lastModified: p.updated_at ? new Date(p.updated_at) : new Date(),
      changeFrequency: "daily",
      priority: 0.8,
    }));
    return [...staticRoutes, ...dynamicRoutes];
  } catch {
    return staticRoutes;
  }
}
