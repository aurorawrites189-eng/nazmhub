/**
 * Story reader: /[lang]/posts/[id]
 *
 * Full post display — title, author card with follow, body, images (with
 * alt text), tags, like/save/report actions, and comments. The post is
 * loaded through the viewer's RLS session (can_view_post), so kids,
 * anonymous readers and suspended authors all resolve correctly; an
 * invisible post renders notFound().
 *
 * Views are counted fire-and-forget by <ViewCounter/> (client, on mount)
 * via POST /api/posts/[id]/views — see that route for inflation caveats.
 */
import type { Metadata } from "next";
import { cache } from "react";
import { cookies } from "next/headers";
import Link from "next/link";
import { notFound, permanentRedirect } from "next/navigation";
import { createClient, createAdminClient } from "@/lib/supabase/server";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { SITE, type Locale } from "@/lib/site-config";
import { articleJsonLd, excerpt, langCode } from "@/lib/seo";
import { cleanImageText } from "@/lib/caption-clean";
import { fillTemplate } from "@/lib/format";
import { LikeButton } from "@/components/LikeButton";
import { SaveButton } from "@/components/SaveButton";
import { FollowButton } from "@/components/FollowButton";
import { ReportDialog } from "@/components/ReportDialog";
import { CommentSection } from "@/components/CommentSection";
import { ViewCounter } from "@/components/ViewCounter";
import { ReaderFontControls } from "@/components/ReaderFontControls";

interface PageParams {
  params: Promise<{ lang: string; id: string }>;
}

// Slugs are the public URL now (Nov 26, 2026 migration). A UUID still
// resolves — and redirects to the slug URL below — so old links keep working.
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// cache(): generateMetadata + page share ONE post query per request
// instead of loading the same row twice (Cloudflare CPU budget).
const loadPost = cache(async (idOrSlug: string) => {
  const supabase = await createClient();
  const { data: bySlug } = await supabase
    .from("posts")
    .select("*")
    .eq("slug", idOrSlug)
    .maybeSingle();
  if (bySlug) return { supabase, post: bySlug };
  // Only a UUID-shaped param can match the id column (a slug would make
  // PostgREST reject the uuid comparison), so skip the second query otherwise.
  if (!UUID_RE.test(idOrSlug)) return { supabase, post: null };
  const { data: byId } = await supabase
    .from("posts")
    .select("*")
    .eq("id", idOrSlug)
    .maybeSingle();
  return { supabase, post: byId };
});

export async function generateMetadata({ params: _params }: PageParams): Promise<Metadata> {
  const params = await _params;
  const { supabase, post } = await loadPost(params.id);
  if (!post) return { title: "Story" };
  const baseTitle = post.title ?? "Story";
  // Category + language suffix so twins and categories are distinguishable
  // in search results (a bare post title says nothing about either).
  const langName = langCode(post.language) === "ur" ? "Urdu" : "English";
  const [{ data: cat }, { data: imgs }] = await Promise.all([
    post.category
      ? supabase.from("categories").select("name_en").eq("slug", post.category).maybeSingle()
      : Promise.resolve({ data: null }),
    supabase
      .from("post_images")
      .select("storage_path")
      .eq("post_id", post.id)
      .order("created_at")
      .limit(1),
  ]);
  const catName = (cat as { name_en: string } | null)?.name_en ?? null;
  // Series name in the title tag too: "<Episode> — <Series> Episode <N>".
  let seriesName: string | null = null;
  if (post.series_id && post.episode_number) {
    const { data: seriesRow } = await supabase
      .from("series")
      .select("title")
      .eq("id", post.series_id)
      .maybeSingle();
    seriesName = (seriesRow as { title?: string } | null)?.title ?? null;
  }
  let title = post.episode_number
    ? seriesName
      ? `${baseTitle} — ${seriesName} Episode ${post.episode_number}`
      : `${baseTitle} — Episode ${post.episode_number}`
    : baseTitle;
  if (post.is_kids_approved && catName) {
    title = `${title} — ${catName} Story for Kids in ${langName}`;
  } else if (catName) {
    title = `${title} — ${catName}`;
  }
  const coverPath = (imgs as { storage_path: string }[] | null)?.[0]?.storage_path ?? null;
  const coverUrl = coverPath
    ? supabase.storage.from("post-images").getPublicUrl(coverPath).data.publicUrl
    : null;
  // Per-page description from the story itself (was the generic
  // "Read this story on NazmHub." for every post).
  const description = excerpt(post.content);
  const images = coverUrl ? [{ url: coverUrl }] : undefined;
  // Canonical is the slug URL, never the UUID form.
  const base = SITE.url.replace(/\/$/, "");
  return {
    title,
    description,
    alternates: { canonical: `${base}/posts/${post.slug ?? post.id}` },
    openGraph: { type: "article", title, description, ...(images ? { images } : {}) },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      ...(coverUrl ? { images: [coverUrl] } : {}),
    },
  };
}

export default async function PostReaderPage({ params: _params }: PageParams) {
  const params = await _params;
  const lang = params.lang as Locale;
  const dict = await getDictionary(lang);
  const { supabase, post } = await loadPost(params.id);
  if (!post) notFound();

  // Old UUID URLs 301 to the keyword-slug URL (permanentRedirect is a 308,
  // which search engines treat like a 301).
  if (post.slug && params.id !== post.slug) permanentRedirect(`/posts/${post.slug}`);

  const [{ data: author }, { data: images }] = await Promise.all([
    supabase.from("public_profiles").select("id, username, display_name, avatar_url, bio").eq("id", post.author_id).maybeSingle(),
    supabase.from("post_images").select("id, storage_path, alt_text, caption").eq("post_id", post.id).order("created_at"),
  ]);

  const admin = createAdminClient();
  const [{ count: likeCount }, { count: commentCount }] = await Promise.all([
    admin.from("likes").select("post_id", { count: "exact", head: true }).eq("post_id", post.id),
    admin.from("comments").select("id", { count: "exact", head: true }).eq("post_id", post.id).eq("status", "visible"),
  ]);

  // Anonymous readers skip the auth round-trip (no auth cookie = no user).
  const cookieStore = await cookies();
  const hasAuthCookie = cookieStore
    .getAll()
    .some((c) => c.name.startsWith("sb-") && c.name.includes("-auth-token"));
  const user = hasAuthCookie
    ? (await supabase.auth.getUser()).data.user
    : null;
  let ageClass: string | null = null;
  let liked = false;
  let saved = false;
  let following = false;
  if (user) {
    const [{ data: profile }, { data: like }, { data: save }, { data: follow }] = await Promise.all([
      supabase.from("profiles").select("age_class").eq("id", user.id).maybeSingle(),
      supabase.from("likes").select("post_id").eq("user_id", user.id).eq("post_id", post.id).maybeSingle(),
      supabase.from("saved_posts").select("post_id").eq("user_id", user.id).eq("post_id", post.id).maybeSingle(),
      author
        ? supabase.from("follows").select("following_id").eq("follower_id", user.id).eq("following_id", author.id).maybeSingle()
        : Promise.resolve({ data: null }),
    ]);
    ageClass = profile?.age_class ?? null;
    liked = !!like;
    saved = !!save;
    following = !!follow;
  }
  const isChild = ageClass === "child";
  const isOwnPost = !!user && !!author && user.id === author.id;
  const canComment = !!user && !isChild;

  // Reading is free for everyone — logged-out readers and search engines
  // see the full story. Login is only needed to interact (like, save,
  // follow, comment).
  // Paragraphs: content may arrive with \n\n, \r\n\r\n, or single line
  // breaks between paragraphs depending on how it was saved. Normalize
  // all of them so the story always splits into real paragraphs and the
  // spread images below land inside the story, never bunched at the end.
  const normalizedBody = String(post.content)
    .replace(/\\r\\n|\\n/g, "\n")
    .replace(/\r\n?/g, "\n");
  let bodyParagraphs = normalizedBody
    .split(/\n[ \t]*\n+/)
    .map((p) => p.trim())
    .filter(Boolean);
  if (bodyParagraphs.length < 3 && normalizedBody.includes("\n")) {
    bodyParagraphs = normalizedBody
      .split(/\n+/)
      .map((p) => p.trim())
      .filter(Boolean);
  }
  if (bodyParagraphs.length < 3) {
    // No usable line breaks at all: chunk by sentences into thirds so
    // spread images still sit inside the story instead of at the end.
    const sentences = normalizedBody
      .trim()
      .split(/(?<=[.!?۔؟])\s+/)
      .filter(Boolean);
    if (sentences.length >= 3) {
      const third = Math.ceil(sentences.length / 3);
      bodyParagraphs = [
        sentences.slice(0, third).join(" "),
        sentences.slice(third, third * 2).join(" "),
        sentences.slice(third * 2).join(" "),
      ].filter(Boolean);
    }
  }

  const imageUrls = (images ?? []).map((img: { id: string; storage_path: string; alt_text: string | null; caption: string | null }) => ({
    ...img,
    url: supabase.storage.from("post-images").getPublicUrl(img.storage_path).data.publicUrl,
  }));

  const publishedDate = post.published_at ? new Date(post.published_at).toLocaleDateString(lang) : null;

  // Article structured data — headline, author, publish date, language.
  const base = SITE.url.replace(/\/$/, "");
  const jsonLd = articleJsonLd({
    headline: post.title,
    description: excerpt(post.content),
    url: `${base}/posts/${post.slug ?? post.id}`,
    authorName: author?.display_name ?? author?.username ?? null,
    datePublished: post.published_at ?? post.created_at ?? null,
    inLanguage: langCode(post.language),
    image: imageUrls[0]?.url ?? null,
  });

  // Related stories in the same category + language, for readers and crawlers.
  let related: { id: string; slug: string | null; title: string; language: string }[] = [];
  if (post.category) {
    const { data: relatedRows } = await supabase
      .from("posts")
      .select("id, slug, title, language")
      .eq("status", "published")
      .eq("category", post.category)
      .eq("language", post.language)
      .neq("id", post.id)
      .order("published_at", { ascending: false })
      .limit(3);
    related = (relatedRows ?? []) as { id: string; slug: string | null; title: string; language: string }[];
  }

  const words = String(post.content ?? "").split(/\s+/).filter(Boolean).length;
  const readingMinutes = Math.max(1, Math.round(words / 180));
  let prevEp: any = null, nextEp: any = null, twin: any = null;
  if (post.series_id && post.episode_number) {
    const { data: eps } = await supabase.from("posts").select("id, slug, title, language, episode_number")
      .eq("series_id", post.series_id).eq("status", "published")
      .in("episode_number", [post.episode_number - 1, post.episode_number, post.episode_number + 1]);
    for (const e of (eps ?? []) as any[]) {
      if (e.language === post.language && e.episode_number === post.episode_number - 1) prevEp = e;
      if (e.language === post.language && e.episode_number === post.episode_number + 1) nextEp = e;
      if (e.language !== post.language && e.episode_number === post.episode_number) twin = e;
    }
  }
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <article
        lang={post.language === "ur" ? "ur" : "en"}
        dir={post.language === "ur" ? "rtl" : "ltr"}
        className="mx-auto max-w-3xl px-4 py-8"
      >
      <ViewCounter postId={post.id} lang={lang} />

      <nav aria-label="breadcrumb" className="mb-4 text-sm text-[#6D4C9F] dark:text-[#E9A13B]">
        <Link href="/" className="hover:underline">Home</Link> {" / "}
        <Link href="/series" className="hover:underline">Series</Link>
        {post.episode_number ? ` / Episode ${post.episode_number}` : ""}
      </nav>
      <header>
        <h1 className="text-3xl font-extrabold leading-tight md:text-4xl">{post.title}</h1>
        <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-neutral-500 dark:text-neutral-400">
          {publishedDate && <span>{fillTemplate(dict.reader.publishedOn, { date: publishedDate })}</span>}
          <span>{fillTemplate(dict.reader.views, { count: post.view_count ?? 0 })}</span><span>{readingMinutes} min read</span>{author && <span>By {/aurora/i.test(`${author.display_name ?? ""} ${author.username ?? ""}`) ? <Link href="/author/aurora-writes" className="font-medium text-[#6D4C9F] hover:underline dark:text-[#E9A13B]">{author.display_name ?? author.username}</Link> : (author.display_name ?? author.username)}</span>}
          <span>{fillTemplate(dict.reader.likes, { count: likeCount ?? 0 })}</span>
          {post.language && (
            <span className="rounded-full bg-neutral-100 px-2 py-0.5 text-xs uppercase dark:bg-neutral-800">
              {post.language}
            </span>
          )}
        </div>
      </header>

      <div className="mt-4 flex flex-wrap items-center gap-3">
        <ReaderFontControls />
        {twin && <Link href={`/posts/${twin.slug ?? twin.id}`} className="rounded-full bg-[#6D4C9F] px-4 py-2 text-sm font-bold text-white">{post.language === "ur" ? "Read in English" : "اردو میں پڑھیں"}</Link>}
      </div>
      {author && (
        <div className="roshni-card mt-6 flex items-center gap-4 p-4">
          {author.avatar_url ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={author.avatar_url}
              alt={author.display_name ?? author.username} title={author.display_name ?? author.username}
              className="h-12 w-12 rounded-full object-cover"
            />
          ) : (
            <span aria-hidden className="flex h-12 w-12 items-center justify-center rounded-full bg-purple-100 text-xl dark:bg-purple-950">
              ✍
            </span>
          )}
          <div className="min-w-0 flex-1">
            <p className="truncate font-semibold">{author.display_name ?? author.username}</p>
            <p className="truncate text-sm text-neutral-500">@{author.username}</p>
            {author.bio && <p className="mt-1 line-clamp-2 text-sm text-neutral-600 dark:text-neutral-300">{author.bio}</p>}
          </div>
          <FollowButton
            username={author.username}
            lang={lang}
            dict={dict}
            initialFollowing={following}
            signedIn={!!user}
            canFollow={!!user && !isOwnPost && !isChild}
          />
        </div>
      )}

      {imageUrls.length > 0 && (
        <figure className="mt-6">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={imageUrls[0].url}
            alt={cleanImageText(imageUrls[0].alt_text, post.title)} title={cleanImageText(imageUrls[0].alt_text, post.title)}
            className="w-full rounded-2xl object-cover"
            loading="lazy"
          />
          {imageUrls[0].caption && (
            <figcaption className="mt-1 text-center text-sm text-neutral-500">{cleanImageText(imageUrls[0].caption, post.title)}</figcaption>
          )}
        </figure>
      )}

      <div id="story-body" className={`prose prose-neutral mt-6 max-w-none text-[1.075rem] leading-8 dark:prose-invert ${post.language === "ur" ? "story-urdu" : ""}`}>
        {bodyParagraphs.map((para: string, i: number) => {
          // Remaining images are spread through the story instead of all
          // sitting at the front: image k goes after roughly k/(count)
          // of the paragraphs (e.g. 3 images: 2nd after 1/3, 3rd after 2/3).
          const rest = imageUrls.slice(1);
          const due = rest.filter(
            (_, k) => i + 1 === Math.max(1, Math.floor((bodyParagraphs.length * (k + 1)) / imageUrls.length)),
          );
          return (
            <div key={i}>
              <p className="whitespace-pre-wrap">{para}</p>
              {due.map((img) => (
                <figure key={img.id} className="my-6">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={img.url}
                    alt={cleanImageText(img.alt_text, post.title)} title={cleanImageText(img.alt_text, post.title)}
                    className="w-full rounded-2xl object-cover"
                    loading="lazy"
                  />
                  {img.caption && (
                    <figcaption className="mt-1 text-center text-sm text-neutral-500">{cleanImageText(img.caption, post.title)}</figcaption>
                  )}
                </figure>
              ))}
            </div>
          );
        })}
      </div>

      {Array.isArray(post.tags) && post.tags.length > 0 && (
        <div className="mt-6 flex flex-wrap items-center gap-2">
          <span className="text-sm font-medium text-neutral-500">{dict.reader.tags}:</span>
          {post.tags.map((tag: string) => (
            <span
              key={tag}
              className="rounded-full bg-neutral-100 px-3 py-1 text-xs text-neutral-700 dark:bg-neutral-800 dark:text-neutral-200"
            >
              #{tag}
            </span>
          ))}
        </div>
      )}

      <div className="mt-6 flex flex-wrap items-center gap-2 border-y border-neutral-200 py-3 dark:border-neutral-800">
        <LikeButton
          postId={post.id}
          lang={lang}
          dict={dict}
          initialLiked={liked}
          initialCount={likeCount ?? 0}
          signedIn={!!user}
        />
        <SaveButton postId={post.id} lang={lang} dict={dict} initialSaved={saved} signedIn={!!user} />
        <span className="ms-auto">
          <ReportDialog postId={post.id} lang={lang} dict={dict} signedIn={!!user} />
        </span>
      </div>
      {!user && <p className="mt-2 text-sm text-neutral-500">{dict.reader.signInToInteract}</p>}

      {(prevEp || nextEp) && (
        <nav className="mt-10 grid gap-3 sm:grid-cols-2">
          {prevEp ? <Link href={`/posts/${prevEp.slug ?? prevEp.id}`} className="roshni-card p-4 font-bold text-[#6D4C9F] dark:text-[#E9A13B]">← Episode {prevEp.episode_number}: {prevEp.title}</Link> : <span />}
          {nextEp && <Link href={`/posts/${nextEp.slug ?? nextEp.id}`} className="rounded-3xl bg-[#6D4C9F] p-4 text-right font-bold text-[#FFF8EC]">Episode {nextEp.episode_number}: {nextEp.title} →</Link>}
        </nav>
      )}
      {related.length > 0 && (
        <section className="mt-10">
          <h2 className="text-xl font-bold">
            {lang === "ur" ? "مزید کہانیاں" : "More stories"}
          </h2>
          <ul className="mt-3 space-y-2">
            {related.map((r) => (
              <li key={r.id}>
                <Link
                  href={`/posts/${r.slug ?? r.id}`}
                  lang={r.language}
                  className="font-medium text-purple-700 hover:underline dark:text-purple-400"
                >
                  {r.title}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <CommentSection
        postId={post.id}
        lang={lang}
        dict={dict}
        canComment={canComment}
        signedIn={!!user}
        isChild={isChild}
      />
      </article>
    </>
  );
}
