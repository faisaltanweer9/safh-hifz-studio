import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: ["/", "/beta", "/feedback", "/today", "/exam", "/oasis", "/circles", "/progress"],
        disallow: ["/admin", "/admin/", "/api/admin", "/api/"],
      },
    ],
  };
}
