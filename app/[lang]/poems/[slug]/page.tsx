import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { isLocale } from "@/lib/i18n/config";
import { POEMS, getPoem } from "@/lib/poems";
import { SITE } from "@/lib/site-config";

interface PageParams {
  params: Promise<{ lang: string; slug: string }>;
}

export async function generateMetadata({ params: _params }: PageParams): Promise<Metadata> {
  const params = await _params;
  const poem = getPoem(params.slug);
  if (!poem) return { title: "Kids Poem" };
  const base = SITE.url.replace(/\/$/, "");
  const title = `${poem.en.title} — Kids Poem & Urdu Nazm for Kids`;
  const description = poem.en.description;
  return {
    title,
    description,
    keywords: poem.keywords,
    alternates: { canonical: `${base}/poems/${poem.slug}` },
    openGraph: {
      type: "article",
      title,
      description,
      url: `${base}/poems/${poem.slug}`,
      images: [{ url: `${base}${poem.image.src}`, alt: poem.image.alt }],
    },
    twitter: { card: "summary_large_image", title, description, images: [`${base}${poem.image.src}`] },
  };
}

/**
 * One kids poem, both versions on the same clean URL: /poems/<slug>
 * English poem first, then the Urdu nazm (RTL, Nastaliq via .story-urdu).
 * Content comes from lib/poems.json — see lib/poems.ts for how the daily
 * routine adds a poem.
 */
export default async function PoemPage({ params: _params }: PageParams) {
  const params = await _params;
  if (!isLocale(params.lang)) notFound();
  const poem = getPoem(params.slug);
  if (!poem) notFound();
  const others = POEMS.filter((p) => p.slug !== poem.slug).slice(0, 3);
  const base = SITE.url.replace(/\/$/, "");
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "CreativeWork",
    name: poem.en.title,
    alternateName: poem.ur.title,
    url: `${base}/poems/${poem.slug}`,
    inLanguage: ["en", "ur"],
    datePublished: poem.published,
    keywords: poem.keywords.join(", "),
    isAccessibleForFree: true,
  };

  return (
    <article className="mx-auto w-full min-w-0 max-w-3xl px-4 py-10">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <nav className="mb-4 flex flex-wrap items-center gap-2 text-sm text-neutral-500 dark:text-neutral-400" aria-label="Breadcrumb">
        <Link href="/" className="hover:underline">Home</Link>
        <span aria-hidden>/</span>
        <Link href="/poems" className="hover:underline">Nazm / Poems for Kids</Link>
        <span aria-hidden>/</span>
        <span className="break-words">{poem.en.title}</span>
      </nav>

      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={poem.image.src}
        alt={poem.image.alt}
        title={poem.image.title}
        className="mb-6 h-auto w-full max-w-full rounded-3xl object-cover"
      />

      <section className="roshni-card min-w-0 p-5 sm:p-8" lang="en">
        <p className="font-kids text-sm font-black uppercase tracking-widest text-[#6D4C9F]">
          Kids Poem in English
        </p>
        <h1 className="mt-2 break-words text-3xl font-extrabold text-[#0B5F57] sm:text-4xl dark:text-emerald-300">
          {poem.en.title}
        </h1>
        <div className="mt-5 space-y-2 text-lg leading-relaxed">
          {poem.en.lines.map((line, i) => (
            <p key={i} className="break-words">{line}</p>
          ))}
        </div>
      </section>

      <section dir="rtl" lang="ur" className="roshni-card mt-6 min-w-0 p-5 sm:p-8">
        <p className="font-kids text-sm font-black text-[#6D4C9F] dark:text-purple-300">
          بچوں کے لیے اردو نظم
        </p>
        <h2 className="story-urdu mt-2 break-words text-3xl font-bold text-[#0B5F57] dark:text-emerald-300">
          {poem.ur.title}
        </h2>
        <div className="story-urdu mt-5 text-lg">
          {poem.ur.lines.map((line, i) => (
            <p key={i} className="break-words">{line}</p>
          ))}
        </div>
      </section>

      <section className="mt-10 min-w-0">
        <h2 className="break-words text-2xl font-black">More kids poems &amp; Urdu nazm</h2>
        <div className="mt-4 grid min-w-0 gap-3 sm:grid-cols-3">
          {others.map((p) => (
            <Link key={p.slug} href={`/poems/${p.slug}`} className="roshni-card min-w-0 p-4 font-bold hover:border-[#E9A13B]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={p.image.src} alt={p.image.alt} title={p.image.title} loading="lazy" className="mb-3 h-28 w-full max-w-full rounded-2xl object-cover" />
              <span className="break-words">{p.en.title}</span>
              <span dir="rtl" lang="ur" className="story-urdu block break-words text-[#6D4C9F] dark:text-purple-300">{p.ur.title}</span>
            </Link>
          ))}
        </div>
        <p className="mt-6 flex flex-wrap gap-3">
          <Link href="/poems" className="rounded-full bg-[#6D4C9F] px-6 py-3 font-kids font-extrabold text-white">All Nazm / Poems</Link>
          <Link href="/kids" className="rounded-full bg-[#0B5F57] px-6 py-3 font-kids font-extrabold text-white">Kids Stories</Link>
        </p>
      </section>
    </article>
  );
}
