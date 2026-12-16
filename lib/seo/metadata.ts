import type { Metadata } from "next";

export function buildPublicMetadata(opts: {
  title: string;
  description: string;
  canonicalPath: string;
}): Metadata {
  return {
    title: opts.title,
    description: opts.description,
    alternates: {
      canonical: opts.canonicalPath,
    },
    openGraph: {
      title: `${opts.title} | Cognalyze`,
      description: opts.description,
      url: opts.canonicalPath,
      siteName: "Cognalyze",
      images: [
        {
          url: "/og-image.png",
          width: 1200,
          height: 630,
          alt: `${opts.title} — Cognalyze`,
        },
      ],
      type: "website",
    },
    twitter: {
      card: "summary_large_image",
      title: `${opts.title} | Cognalyze`,
      description: opts.description,
      images: ["/og-image.png"],
    },
  };
}

export function buildNoIndexMetadata(title: string, description: string): Metadata {
  return {
    title,
    description,
    robots: {
      index: false,
      follow: false,
      nocache: true,
    },
  };
}
