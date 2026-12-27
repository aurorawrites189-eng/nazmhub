import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { isLocale } from "@/lib/i18n/config";
import { POEMS } from "@/lib/poems";
import { SITE } from "@/lib/site-config";

export async function generateMetadata(): Promise<Metadata> {
  const base = SITE.url.replace(/\/$/, "");
  const title = "Kids Poems & Urdu Nazm for Kids — Bachon ki Nazm in English and Urdu";
  const description =
    "Original kids poems in English with Urdu nazm for kids on every page — bedtime poem, rain poem, kindness poem and more. Bachon ke liye nazm, free to read on NazmHub.";
  return {
    title,
    description,
    keywords: [
      "kids poem",
      "urdu nazm for kids",
      "poem for kids in english",
      "bachon ki nazm",
      "bedtime poem for kids",
    ],
    alternates: { canonical: `${base}/poems` },
    openGraph: { type: "website", title, description, url: `${base}/poems` },
  };
}

/**
 * Nazm / Poem hub for kids: /poems
 * Lists every poem from lib/poems.json (data-driven — the daily routine
 * only appends one JSON entry + one image in public/poems/).
 */
export default async function PoemsPage({
  params: _params,
}: {
  params: Promise<{ lang: string }>;
}) {
  const params = await _params;
  if (!isLocale(params.lang)) notFound();
  const lang = params.lang;
  const poems = [...POEMS].sort((a, b) => (a.published < b.published ? 1 : -1));

  return (
    <div className="mx-auto w-full min-w-0 max-w-6xl px-4 py-10">
      <div className="mb-8 text-center">
        <p className="font-kids text-sm font-black uppercase tracking-widest text-[#6D4C9F]">
          {lang === "ur" ? "بچوں کے لیے نظمیں" : "Nazm / Poem for Kids"}
        </p>
        <h1 className="mt-2 break-words text-3xl font-extrabold text-[#0B5F57] sm:text-5xl dark:text-emerald-300">
          {lang === "ur"
            ? "بچوں کی نظم — اردو اور انگریزی میں"
            : "Kids Poems & Urdu Nazm for Kids"}
        </h1>
        <p className="mx-auto mt-3 max-w-2xl text-base text-neutral-600 sm:text-lg dark:text-neutral-300">
          {lang === "ur"
            ? "ہر نظم اردو اور انگریزی دونوں میں ہے — سونے سے پہلے کی نظم، بارش کی نظم، مہربانی کی نظم اور بہت کچھ، بالکل مفت۔"
            : "Every original kids poem here comes with its Urdu nazm version — a bedtime poem for kids, a rain poem, a kindness poem and more, free to read."}
        </p>
      </div>

      <div className="grid min-w-0 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {poems.map((poem) => (
          <Link
            key={poem.slug}
            href={`/poems/${poem.slug}`}
            className="roshni-card min-w-0 overflow-hidden p-4 transition hover:-translate-y-0.5 hover:border-[#E9A13B]"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={poem.image.src}
              alt={poem.image.alt}
              title={poem.image.title}
              loading="lazy"
              className="mb-3 h-44 w-full max-w-full rounded-2xl object-cover"
            />
            <h2 className="break-words font-kids text-xl font-black text-[#22302E] dark:text-[#F3EBD8]">
              {poem.en.title}
            </h2>
            <p dir="rtl" lang="ur" className="story-urdu mt-1 break-words text-lg font-bold text-[#6D4C9F] dark:text-purple-300">
              {poem.ur.title}
            </p>
            <p className="mt-2 break-words text-sm text-neutral-600 dark:text-neutral-300">
              {poem.en.description}
            </p>
            <p className="mt-3 text-sm font-bold text-[#0B5F57] dark:text-emerald-300">
              {lang === "ur" ? "نظم پڑھیں ←" : "Read the poem →"}
            </p>
          </Link>
        ))}
      </div>

      <section className="roshni-card mt-10 min-w-0 p-6 text-center">
        <h2 className="break-words text-2xl font-black">
          {lang === "ur" ? "کہانیاں بھی پڑھیں" : "More to read for kids"}
        </h2>
        <p className="mx-auto mt-2 max-w-xl break-words text-neutral-600 dark:text-neutral-300">
          {lang === "ur"
            ? "نظموں کے ساتھ بچوں کی اخلاقی کہانیاں اور سونے سے پہلے کی کہانیاں بھی مفت پڑھیں۔"
            : "Along with these poems for kids, read free moral stories and bedtime stories in Urdu and English."}
        </p>
        <div className="mt-4 flex flex-wrap items-center justify-center gap-3">
          <Link href="/kids" className="rounded-full bg-[#6D4C9F] px-6 py-3 font-kids font-extrabold text-white">
            {lang === "ur" ? "بچوں کا گوشہ" : "Kids Corner"}
          </Link>
          <Link href="/series" className="rounded-full bg-[#0B5F57] px-6 py-3 font-kids font-extrabold text-white">
            Cliffhangers
          </Link>
        </div>
      </section>
    </div>
  );
}
