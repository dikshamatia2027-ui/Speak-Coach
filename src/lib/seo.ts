/**
 * Single source of truth for crawlable metadata: canonical URLs, social cards and
 * JSON-LD. Classic search (SEO) reads the meta tags and structured data; answer
 * engines (AEO/GEO — Google AI Overviews, ChatGPT, Perplexity, Claude) read the
 * same JSON-LD plus /llms.txt. Keep facts here in sync with the visible page copy
 * and with `public/llms.txt`.
 */

import type * as React from "react";

export const SITE_URL = "https://speakcoach.live";
export const SITE_NAME = "SpeakCoach";
export const SITE_EMAIL = "hello@speakcoach.live";
export const SITE_LOCALE = "en_IN";
export const OG_IMAGE_PATH = "/og-image.png";
export const OG_IMAGE_URL = `${SITE_URL}${OG_IMAGE_PATH}`;

export const SITE_TITLE = "SpeakCoach — AI public speaking coach";
export const SITE_DESCRIPTION =
  "Practise public speaking out loud — job interviews, presentations and meetings. SpeakCoach scores your pace, filler words, clarity and confidence, then tells you exactly what to fix. Free to start.";

export function absoluteUrl(path: string): string {
  return `${SITE_URL}${path.startsWith("/") ? path : `/${path}`}`;
}

type SeoHeadInput = {
  title: string;
  description: string;
  /** Path of the canonical page, e.g. "/" or "/privacy". */
  path: string;
  ogTitle?: string;
  ogDescription?: string;
  /** Set for logged-in app screens so they never enter the index. */
  noindex?: boolean;
  type?: "website" | "article";
};

/**
 * Returns the `meta` + `links` arrays a route spreads into its `head()`.
 * Child head tags override the root defaults, so every page ends up with exactly
 * one title, description, canonical and social card.
 */
export function seoHead({
  title,
  description,
  path,
  ogTitle,
  ogDescription,
  noindex = false,
  type = "website",
}: SeoHeadInput): { meta: HeadMetaTag[]; links: HeadLinkTag[] } {
  const url = absoluteUrl(path);
  const socialTitle = ogTitle ?? title;
  const socialDescription = ogDescription ?? description;

  return {
    meta: [
      { title },
      { name: "description", content: description },
      noindex
        ? { name: "robots", content: "noindex, nofollow" }
        : { name: "robots", content: "index, follow, max-image-preview:large" },
      { property: "og:site_name", content: SITE_NAME },
      { property: "og:locale", content: SITE_LOCALE },
      { property: "og:type", content: type },
      { property: "og:url", content: url },
      { property: "og:title", content: socialTitle },
      { property: "og:description", content: socialDescription },
      { property: "og:image", content: OG_IMAGE_URL },
      { property: "og:image:width", content: "1200" },
      { property: "og:image:height", content: "630" },
      { property: "og:image:alt", content: `${SITE_NAME} — AI public speaking coach` },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:title", content: socialTitle },
      { name: "twitter:description", content: socialDescription },
      { name: "twitter:image", content: OG_IMAGE_URL },
      { name: "twitter:image:alt", content: `${SITE_NAME} — AI public speaking coach` },
    ],
    links: [{ rel: "canonical", href: url }],
  };
}

type JsonLdValue = string | number | boolean | null | JsonLdValue[] | JsonLdObject;
type JsonLdObject = { [key: string]: JsonLdValue };

type HeadMetaTag = React.JSX.IntrinsicElements["meta"];
type HeadLinkTag = React.JSX.IntrinsicElements["link"];

/**
 * TanStack Router renders JSON-LD from a `script:ld+json` entry inside `head().meta`
 * (see headContentUtils: "script:ld+json" in m). The React typings only describe
 * real <meta> attributes, so the entry is cast to the tag type they accept.
 */
export function jsonLd(schema: JsonLdObject): HeadMetaTag {
  return { "script:ld+json": schema } as unknown as HeadMetaTag;
}

export const ORGANIZATION_SCHEMA: JsonLdObject = {
  "@context": "https://schema.org",
  "@type": "Organization",
  "@id": `${SITE_URL}/#organization`,
  name: SITE_NAME,
  url: `${SITE_URL}/`,
  email: SITE_EMAIL,
  description:
    "SpeakCoach is an AI public speaking coach that scores spoken practice on pace, filler words, clarity, vocabulary, pronunciation and confidence.",
  logo: {
    "@type": "ImageObject",
    url: OG_IMAGE_URL,
    width: 1200,
    height: 630,
  },
};

export const WEBSITE_SCHEMA: JsonLdObject = {
  "@context": "https://schema.org",
  "@type": "WebSite",
  "@id": `${SITE_URL}/#website`,
  name: SITE_NAME,
  alternateName: "SpeakCoach — AI public speaking coach",
  url: `${SITE_URL}/`,
  inLanguage: "en-IN",
  publisher: { "@id": `${SITE_URL}/#organization` },
};

export const SOFTWARE_APPLICATION_SCHEMA: JsonLdObject = {
  "@context": "https://schema.org",
  "@type": "SoftwareApplication",
  "@id": `${SITE_URL}/#app`,
  name: SITE_NAME,
  url: `${SITE_URL}/`,
  applicationCategory: "EducationalApplication",
  applicationSubCategory: "Public speaking practice",
  operatingSystem: "Web browser (desktop, iPhone, Android)",
  inLanguage: "en-IN",
  description: SITE_DESCRIPTION,
  featureList: [
    "Real-world speaking scenarios for interviews, presentations, meetings and pitches",
    "Instant transcript and six-metric coaching report",
    "Filler-word counting with replacement drills",
    "Retry the same scenario and compare attempts side by side",
    "Vocabulary practice using your own sentences",
  ],
  offers: [
    {
      "@type": "Offer",
      name: "Free",
      price: "0",
      priceCurrency: "INR",
      description: "3 AI-scored practice sessions per week, no card required.",
      url: `${SITE_URL}/`,
    },
    {
      "@type": "Offer",
      name: "SpeakCoach Pro",
      price: "299",
      priceCurrency: "INR",
      description: "Unlimited practice sessions billed monthly.",
      url: `${SITE_URL}/upgrade`,
      category: "subscription",
    },
  ],
};

/** Visible homepage FAQ. The same array feeds the FAQPage structured data. */
export const HOMEPAGE_FAQ = [
  {
    question: "What is SpeakCoach?",
    answer:
      "SpeakCoach is an AI public speaking coach. You choose a realistic scenario, speak your answer out loud, and get a scored report within seconds covering pace, filler words, clarity, vocabulary, pronunciation and confidence. You can then retry the same scenario and compare attempts.",
  },
  {
    question: "How does AI speaking practice work?",
    answer:
      "You pick a goal — job interview, presentation, meeting, sales pitch or everyday confidence — and speak for the time the scenario suggests. SpeakCoach transcribes your answer, scores six speaking metrics, quotes the lines that helped and the ones that cost you the room, and gives you one drill to try before re-recording.",
  },
  {
    question: "Is SpeakCoach free?",
    answer:
      "Yes. The free plan includes 3 AI-scored practice sessions every week with no card required. SpeakCoach Pro costs ₹299 per month in INR and removes the weekly cap.",
  },
  {
    question: "Can SpeakCoach help me prepare for a job interview?",
    answer:
      "Yes. Interview scenarios cover the classic opener and behavioural questions, with prompts timed between 45 and 90 seconds. Every answer is scored on delivery — pace, filler words, clarity and confidence — so you can rehearse the same question until it lands.",
  },
  {
    question: "What do the speaking scores measure?",
    answer:
      "Each attempt is scored on pace (words per minute, with 130–160 described as the ideal range), filler-word count, clarity (average sentence length), vocabulary variety, pronunciation and confidence, plus the specific transcript lines behind each metric.",
  },
  {
    question: "Does SpeakCoach work on my phone?",
    answer:
      "Yes. SpeakCoach runs in the browser on desktop, iPhone and Android — recording uses your device microphone, so you only need to allow microphone access once. Sessions and reports stay the same across devices once you sign in.",
  },
];

export const FAQ_SCHEMA: JsonLdObject = {
  "@context": "https://schema.org",
  "@type": "FAQPage",
  "@id": `${SITE_URL}/#faq`,
  mainEntity: HOMEPAGE_FAQ.map((item) => ({
    "@type": "Question",
    name: item.question,
    acceptedAnswer: { "@type": "Answer", text: item.answer },
  })),
};
