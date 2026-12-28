import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { isLocale } from "@/lib/i18n/config";
import { SITE } from "@/lib/site-config";

const base = SITE.url.replace(/\/$/, "");

export async function generateMetadata({
  params: _params,
}: {
  params: Promise<{ lang: string }>;
}): Promise<Metadata> {
  const params = await _params;
  if (!isLocale(params.lang)) return {};
  return {
    title: "Aurora Writes — Author of The Echo That Came First",
    description:
      "Aurora Writes is the creator of NazmHub and author of the Urdu-English serial The Echo That Came First (Goonj Jo Pehle Aayi) and original poems and stories for children.",
    alternates: { canonical: `${base}/author/aurora-writes` },
  };
}

export default async function AuthorPage({
  params: _params,
}: {
  params: Promise<{ lang: string }>;
}) {
  const params = await _params;
  if (!isLocale(params.lang)) notFound();

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Person",
    name: "Aurora Writes",
    url: `${base}/author/aurora-writes`,
    description:
      "Creator of NazmHub and author of The Echo That Came First, an original Urdu-English serial, and poems and stories for children.",
    worksFor: { "@type": "Organization", name: SITE.name, url: base },
  };

  return (
    <div className="mx-auto max-w-3xl px-4 py-12">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <h1 className="text-3xl font-extrabold tracking-tight">Aurora Writes</h1>
      <p className="mt-4 text-lg leading-relaxed text-neutral-600 dark:text-neutral-300">
        Aurora Writes is the creator of NazmHub and writes stories and poems
        in English and Urdu for children, teenagers and families.
      </p>
      <div className="mt-8 space-y-8 leading-relaxed text-neutral-600 dark:text-neutral-300">
        <section>
          <h2 className="text-xl font-semibold text-neutral-900 dark:text-neutral-100">
            The Echo That Came First
          </h2>
          <p className="mt-2">
            Her ongoing serial,{" "}
            <Link href="/series" className="font-medium text-[#6D4C9F] hover:underline dark:text-[#E9A13B]">
              The Echo That Came First (Goonj Jo Pehle Aayi)
            </Link>
            , is original work written episode by episode and published in
            both English and Urdu. It follows a group of children, a warning
            that arrives before the event, and the choices families make when
            staying silent is no longer safe.
          </p>
        </section>
        <section>
          <h2 className="text-xl font-semibold text-neutral-900 dark:text-neutral-100">
            Stories and poems for children
          </h2>
          <p className="mt-2">
            On the{" "}
            <Link href="/kids" className="font-medium text-[#6D4C9F] hover:underline dark:text-[#E9A13B]">
              Kids&apos; Corner
            </Link>{" "}
            shelf and the{" "}
            <Link href="/poems" className="font-medium text-[#6D4C9F] hover:underline dark:text-[#E9A13B]">
              poems page
            </Link>
            , Aurora publishes short, clean, family-safe stories and original
            poems. Kids&apos; stories are read and checked for simple
            language and safe content before they reach young readers.
          </p>
        </section>
        <section>
          <h2 className="text-xl font-semibold text-neutral-900 dark:text-neutral-100">
            Why she writes
          </h2>
          <p className="mt-2">
            A good kahani teaches without preaching. Aurora writes about
            courage, kindness, patience and honesty through characters
            children can recognise from their own streets, homes and schools,
            and she ends her stories with a small, hopeful turn.
          </p>
        </section>
        <section>
          <h2 className="text-xl font-semibold text-neutral-900 dark:text-neutral-100">
            Original work
          </h2>
          <p className="mt-2">
            Everything Aurora publishes on NazmHub is her own original
            writing. Questions about her work can be sent through the{" "}
            <Link href="/contact" className="font-medium text-[#6D4C9F] hover:underline dark:text-[#E9A13B]">
              contact page
            </Link>
            .
          </p>
        </section>
      </div>
    </div>
  );
}
