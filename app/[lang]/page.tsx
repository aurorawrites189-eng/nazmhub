import Link from "next/link";
import { notFound } from "next/navigation";
import { SITE } from "@/lib/site-config";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { isLocale } from "@/lib/i18n/config";
import { createClient } from "@/lib/supabase/server";
import { Button } from "@/components/ui/Button";

export default async function HomePage({ params: _params }: { params: Promise<{ lang: string }> }) {
  const params = await _params;
  if (!isLocale(params.lang)) notFound();
  const lang = params.lang;
  const dict = await getDictionary(lang);

  // Latest stories — fetched server-side so the links are in the raw HTML
  // (Google discovers pages by following links; the client-side feed alone
  // leaves the homepage with zero story links).
  let latest: { id: string; slug: string | null; title: string; language: string; cover?: string; alt?: string }[] = [];
  try {
    const supabase = await createClient();
    const { data } = await supabase
      .from("posts")
      .select("id, slug, title, language")
      .eq("status", "published")
      .eq("visibility", "public")
      .eq("language", lang)
      .order("published_at", { ascending: false })
      .limit(12);
    latest = (data ?? []) as { id: string; slug: string | null; title: string; language: string }[];
    if (latest.length) {
      const { data: imgs } = await supabase.from("post_images").select("post_id, storage_path, alt_text").in("post_id", latest.map((x) => x.id)).order("created_at");
      const seen = new Set<string>();
      for (const im of (imgs ?? []) as any[]) {
        if (seen.has(im.post_id)) continue; seen.add(im.post_id);
        const post: any = latest.find((x) => x.id === im.post_id);
        if (post) { post.cover = supabase.storage.from("post-images").getPublicUrl(im.storage_path).data.publicUrl; post.alt = im.alt_text; }
      }
    }
  } catch {
    latest = [];
  }

  return (
    <div className="mx-auto w-full min-w-0 max-w-6xl px-4">
      {/* Hero */}
      <section className="roshni-card mt-6 flex w-full min-w-0 flex-col items-center gap-6 px-4 py-10 text-center sm:px-6 sm:py-24">
        <p className="max-w-full break-words text-4xl font-bold text-purple-800 sm:text-5xl dark:text-purple-400" lang="ur">
          {SITE.nameUrdu}
        </p>
        <h1 className="w-full max-w-2xl break-words text-3xl font-extrabold tracking-tight sm:text-5xl">
          {lang === "ur" ? "مختصر اخلاقی کہانیاں اور اردو کہانی" : "Short Moral Stories & Urdu Kahani for Kids"}
        </h1>
        <p className="w-full max-w-xl break-words text-base text-neutral-600 sm:text-lg dark:text-neutral-300">
          {dict.hero.subtitle}
        </p>
        <div className="flex flex-wrap items-center justify-center gap-3">
          <Link href="/signup">
            <Button className="px-6 py-3 text-base">{dict.hero.ctaWrite}</Button>
          </Link>
          <Link href="/kids">
            <Button variant="secondary" className="px-6 py-3 text-base">
              {dict.hero.ctaRead}
            </Button>
          </Link>
        </div>
        <p className="max-w-xl text-sm text-neutral-500 dark:text-neutral-400">
          {dict.hero.kidsNote}
        </p>
      </section>

      {/* Latest stories — server-rendered links to /posts/<id> */}
      {latest.length > 0 && (
        <section className="pb-20">
          <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2 className="text-2xl font-extrabold">{dict.feed.title}</h2>
              <p className="mt-1 text-neutral-600 dark:text-neutral-300">{dict.feed.subtitle}</p>
            </div>
            <Link href={`/feed`}>
              <Button variant="secondary">{dict.nav.explore}</Button>
            </Link>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {latest.map((post) => (
              <Link
                key={post.id}
                href={`/posts/${post.slug ?? post.id}`}
                lang={post.language === "ur" ? "ur" : "en"}
                className="roshni-card p-5 transition hover:-translate-y-0.5 hover:border-[#6D4C9F] first:sm:col-span-2 first:bg-[#6D4C9F] first:text-[#FFF8EC] lg:first:col-span-3"
              >
                {(post as any).cover && /* eslint-disable-next-line @next/next/no-img-element */ <img src={(post as any).cover} alt={(post as any).alt ?? post.title} title={(post as any).alt ?? post.title} loading="lazy" className="mb-3 h-44 w-full rounded-2xl object-cover" />}
                <h3 className="font-semibold">{post.title}</h3>
                <p className="mt-1 text-xs text-neutral-500 dark:text-neutral-400">
                  {post.language === "ur" ? "اردو" : "English"}
                </p>
              </Link>
            ))}
          </div>
        </section>
      )}




      <section className="pb-16">
        <h2 className="text-2xl font-black">Browse by Shelf</h2>
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {[["Moral Stories","/kids"],["Bedtime Stories","/kids"],["Cliffhanger Serials","/series"],["Urdu Kahani","/feed"],["English Stories","/feed"],["Kids by Age","/kids"],["Latest Episodes","/series"],["All Stories","/feed"]].map(([n,h])=>(
            <Link key={n} href={h} className="roshni-card p-5 font-bold hover:border-[#E9A13B]">{n} →</Link>
          ))}
        </div>
        <div className="mt-8 grid gap-6 md:grid-cols-2">
          <div dir={lang === "ur" ? "rtl" : "ltr"} lang={lang} className="roshni-card min-w-0 p-6"><h3 className="text-xl font-black">{lang === "ur" ? "تازہ اردو کہانیاں" : "Latest Stories in English"}</h3><ul className="mt-3 space-y-2">{latest.slice(0,5).map(x=><li key={x.id} className="break-words"><Link className="hover:underline" href={`/posts/${x.slug??x.id}`}>{x.title}</Link></li>)}</ul></div>
          <div className="roshni-card min-w-0 p-6"><h3 className="text-xl font-black">{lang === "ur" ? "بچوں کی نظم" : "Nazm / Poems for Kids"}</h3><p className="mt-2 break-words opacity-80">{lang === "ur" ? "اردو اور انگریزی نظمیں بچوں کے لیے، ہر نظم دونوں زبانوں میں۔" : "Original kids poems with Urdu nazm on every page."}</p><Link href="/poems" className="mt-3 inline-block rounded-full bg-[#E9A13B] px-5 py-2.5 font-kids font-extrabold text-[#33233F]">{lang === "ur" ? "نظمیں پڑھیں" : "Read poems"}</Link></div>
        </div>
      </section>
      <section className="grid gap-4 pb-16 md:grid-cols-3">
        <Link href="/kids" className="rounded-3xl bg-gradient-to-br from-[#6D4C9F] to-[#E9A13B] p-7 text-white">
          <p className="font-kids text-sm font-black uppercase tracking-widest">Kids</p>
          <h2 className="mt-2 font-kids text-3xl font-black">Rang-Birangi Kahaniyan</h2>
          <p className="mt-2 text-white/90">Moral & bedtime stories by age — safe, reviewed, free.</p>
        </Link>
        <Link href="/series" className="rounded-3xl bg-gradient-to-br from-[#33233F] to-[#6D4C9F] p-7 text-white">
          <p className="text-sm font-black uppercase tracking-widest text-[#E9A13B]">Teenagers · Cliffhangers</p>
          <h2 className="mt-2 text-3xl font-black">The Echo That Came First</h2>
          <p className="mt-2 text-white/85">{lang === "ur" ? "روزانہ کی قسطیں — ہر قسط کے آخر میں ایک نیا راز۔" : "Daily episodes — a new secret at the end of every episode."}</p>
        </Link>
        <Link href="/feed" className="roshni-card p-7">
          <p className="text-sm font-black uppercase tracking-widest text-[#6D4C9F]">{lang === "ur" ? "بڑوں کے لیے" : "For Grown-ups"}</p>
          <h2 className="mt-2 text-3xl font-black">{lang === "ur" ? "سکون سے پڑھیں" : "Read in Peace"}</h2>
          <p className="mt-2 opacity-80">{lang === "ur" ? "مختصر اخلاقی کہانیاں اور سلسلے — صاف، بڑا فونٹ، ڈارک موڈ۔" : "Short moral stories and serials — clean, large font, dark mode."}</p>
        </Link>
      </section>
      <section className="pb-16">
        <h2 className="font-kids text-2xl font-black text-[#6D4C9F]">{lang === "ur" ? "بچوں کا گوشہ" : "Kids Corner by Age"}</h2>
        <div className="mt-4 flex flex-wrap gap-3">
          {["Ages 3-5","Ages 6-8","Ages 9-12","Bedtime Stories","Moral Stories"].map((a)=>(
            <Link key={a} href="/kids" className="rounded-full bg-[#6D4C9F] px-5 py-2.5 font-kids font-extrabold text-white">{a}</Link>
          ))}
          <Link href="/poems" className="rounded-full bg-[#E9A13B] px-5 py-2.5 font-kids font-extrabold text-[#33233F]">Nazm / Poems for Kids</Link>
        </div>
      </section>
      {lang === "ur" ? (
        <section dir="rtl" lang="ur" className="mb-16 rounded-3xl bg-[#6D4C9F] p-8 text-center text-white">
          <h2 className="text-3xl font-bold">اردو کہانیاں</h2>
          <p className="mx-auto mt-2 max-w-xl">بچوں کے لیے اخلاقی کہانیاں، سونے سے پہلے کی کہانیاں اور روزانہ کی قسطیں — بالکل مفت۔</p>
          <Link href="/feed" className="mt-5 inline-block rounded-full bg-[#E9A13B] px-6 py-3 font-bold text-[#33233F]">کہانیاں پڑھیں</Link>
        </section>
      ) : (
        <section className="mb-16 rounded-3xl bg-[#6D4C9F] p-8 text-center text-white">
          <h2 className="text-3xl font-bold">Short Moral Stories for Kids</h2>
          <p className="mx-auto mt-2 max-w-xl">Free moral stories, bedtime stories and daily serial episodes in English — new stories every day.</p>
          <Link href="/feed" className="mt-5 inline-block rounded-full bg-[#E9A13B] px-6 py-3 font-bold text-[#33233F]">Read stories</Link>
        </section>
      )}
      {/* Value props */}
      <section className="grid gap-4 pb-20 sm:grid-cols-3">
        {[
          { title: lang === "ur" ? "دو زبانیں" : "Two languages", body: lang === "ur" ? "اردو اور انگریزی میں لکھیں اور پڑھیں۔" : "Write and read in Urdu and English." },
          { title: lang === "ur" ? "بچوں کے لیے محفوظ" : "Safe for kids", body: lang === "ur" ? "بچوں کا گوشہ ہر کہانی کی جانچ کے بعد ہی دکھاتا ہے۔" : "The Kids' Corner only shows reviewed stories." },
          { title: lang === "ur" ? "آپ کی آواز" : "Your voice", body: lang === "ur" ? "مسودے سے اشاعت تک، آپ کی کہانی آپ کے کنٹرول میں۔" : "From draft to published, your story stays yours." },
        ].map((f) => (
          <div
            key={f.title}
            className="rounded-2xl border border-neutral-200 p-6 dark:border-neutral-800"
          >
            <h2 className="mb-2 text-lg font-semibold">{f.title}</h2>
            <p className="text-sm text-neutral-600 dark:text-neutral-300">{f.body}</p>
          </div>
        ))}
      </section>
    </div>
  );
}
