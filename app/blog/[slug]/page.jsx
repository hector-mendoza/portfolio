import { notFound } from "next/navigation";
import Post from "@/components/blog/post";
import PostBody from "@/components/blog/post-body";
import JsonLd from "@/components/seo/json-ld";
import { getPostBySlug, getPostSlugs, getPosts, lastChanged } from "@/lib/blog";
import { toFolders } from "@/lib/blog-folders";
import { PERSON, SITE_URL, articleJsonLd, breadcrumbJsonLd, socialMetadata } from "@/lib/site";
import { urlForImage } from "@/sanity/lib/image";

export const revalidate = 60;

export async function generateStaticParams() {
  const slugs = await getPostSlugs();
  return slugs.map(({ slug }) => ({ slug }));
}

export async function generateMetadata({ params }) {
  const { slug } = await params;
  const post = await getPostBySlug(slug);

  if (!post) {
    return {}; // not-found.jsx has its own.
  }

  const coverImage = post.coverImage
    ? urlForImage(post.coverImage)?.width(1200).height(630).url()
    : undefined;

  return {
    title: `${post.title} | ${PERSON.name}`,
    description: post.description,
    alternates: { canonical: `/blog/${post.slug}` },
    ...socialMetadata({
      title: post.title,
      description: post.description,
      path: `/blog/${post.slug}`,
      type: "article",
      ...(coverImage ? { image: { url: coverImage, width: 1200, height: 630, alt: post.title } } : {}),
      publishedTime: post.publishedAt,
      modifiedTime: lastChanged(post),
      authors: [`${SITE_URL}/about`],
    }),
  };
}

/** The browser's own bars take the color of the folder. */
export async function generateViewport({ params }) {
  const { slug } = await params;
  const folder = toFolders(await getPosts()).find((candidate) => candidate.slug === slug);
  return folder ? { themeColor: folder.background } : {};
}

export default async function BlogPostPage({ params }) {
  const { slug } = await params;
  const [post, posts] = await Promise.all([getPostBySlug(slug), getPosts()]);

  if (!post) {
    notFound();
  }

  const folders = toFolders(posts);
  const index = folders.findIndex((folder) => folder.slug === slug);
  const folder = folders[index] ?? toFolders([post])[0];
  // The post published before this one. After the first post comes the newest.
  const next = folders.length > 1 ? folders[(index + 1) % folders.length] : null;
  const large = post.coverImage ? urlForImage(post.coverImage)?.width(2000).url() : null;
  const photo = folder.photo && { ...folder.photo, large, alt: post.coverImage?.alt ?? "" };

  return (
    <>
      <JsonLd data={articleJsonLd({ ...post, updatedAt: lastChanged(post), image: large ?? undefined })} />
      <JsonLd
        data={breadcrumbJsonLd([
          { name: "Home", url: SITE_URL },
          { name: "Blog", url: `${SITE_URL}/blog` },
          { name: post.title, url: `${SITE_URL}/blog/${post.slug}` },
        ])}
      />
      <Post folder={folder} photo={photo} next={next} url={`${SITE_URL}/blog/${post.slug}`}>
        <PostBody value={post.body} />
      </Post>
    </>
  );
}
