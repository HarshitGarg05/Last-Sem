import { getEnvVar } from "../db/client";

export interface BreadcrumbItem {
  name: string;
  url?: string;
}

/**
 * Retrieves the normalized production site URL.
 * Prefers explicitly configured PUBLIC_SITE_URL or SITE_URL environment variables,
 * falling back to request.url origin or production default.
 */
export function getSiteUrl(locals?: any, requestUrl?: string): string {
  let siteUrl = getEnvVar("PUBLIC_SITE_URL", locals) || getEnvVar("SITE_URL", locals);

  if (!siteUrl && requestUrl) {
    try {
      siteUrl = new URL(requestUrl).origin;
    } catch {
      // Fallback
    }
  }

  if (!siteUrl) {
    siteUrl = "https://lastsem.com";
  }

  // Remove trailing slash if present
  return siteUrl.replace(/\/+$/, "");
}

/**
 * Builds a standardized canonical URL for any route path.
 */
export function getCanonicalUrl(path: string, siteUrl: string): string {
  const cleanPath = path.startsWith("/") ? path : `/${path}`;
  return `${siteUrl}${cleanPath}`;
}

/**
 * Schema.org WebSite JSON-LD generator with SearchAction
 */
export function getWebSiteSchema(siteUrl: string) {
  return {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: "Last Sem",
    alternateName: "LastSem",
    url: siteUrl,
    description:
      "University study resources platform for lecture notes, previous year question papers, assignments, and syllabi.",
    potentialAction: {
      "@type": "SearchAction",
      target: `${siteUrl}/search?q={search_term_string}`,
      "query-input": "required name=search_term_string",
    },
  };
}

/**
 * Schema.org Organization JSON-LD generator
 */
export function getOrganizationSchema(siteUrl: string) {
  return {
    "@context": "https://schema.org",
    "@type": "Organization",
    name: "Last Sem",
    url: siteUrl,
    logo: `${siteUrl}/favicon.svg`,
    sameAs: [],
    description:
      "Platform dedicated to helping university students discover and access study materials, notes, and past examination papers.",
  };
}

/**
 * Schema.org BreadcrumbList JSON-LD generator
 */
export function getBreadcrumbSchema(breadcrumbs: BreadcrumbItem[], siteUrl: string) {
  const listItems = [
    {
      "@type": "ListItem",
      position: 1,
      name: "Home",
      item: siteUrl,
    },
  ];

  breadcrumbs.forEach((crumb, index) => {
    const itemUrl = crumb.url
      ? crumb.url.startsWith("http")
        ? crumb.url
        : `${siteUrl}${crumb.url.startsWith("/") ? crumb.url : `/${crumb.url}`}`
      : undefined;

    const listItem: any = {
      "@type": "ListItem",
      position: index + 2,
      name: crumb.name,
    };

    if (itemUrl) {
      listItem.item = itemUrl;
    }

    listItems.push(listItem);
  });

  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: listItems,
  };
}

/**
 * Schema.org FAQPage JSON-LD generator
 */
export function getFAQSchema(faqs: { q: string; a: string }[]) {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faqs.map((faq) => ({
      "@type": "Question",
      name: faq.q,
      acceptedAnswer: {
        "@type": "Answer",
        text: faq.a,
      },
    })),
  };
}

/**
 * Schema.org DigitalDocument JSON-LD generator for academic resource pages
 */
export function getDigitalDocumentSchema(options: {
  title: string;
  description: string;
  url: string;
  fileType?: string;
  datePublished?: string;
  authorName?: string;
}) {
  return {
    "@context": "https://schema.org",
    "@type": "DigitalDocument",
    name: options.title,
    description: options.description,
    url: options.url,
    fileFormat: options.fileType || "application/pdf",
    datePublished: options.datePublished || new Date().toISOString(),
    publisher: {
      "@type": "Organization",
      name: "Last Sem",
    },
  };
}
