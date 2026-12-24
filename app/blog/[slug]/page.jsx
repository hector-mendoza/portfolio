import { notFound } from "next/navigation";
import Post from "@/components/blog/post";
import PostBody from "@/components/blog/post-body";
import JsonLd from "@/components/seo/json-ld";
import { getPostBySlug, getPostSlugs, getPosts } from "@/lib/blog";
import { toFolders } from "@/lib/blog-folders";
import { articleJsonLd } from "@/lib/site";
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
    return { title: "Post not found | Hector Mendoza" };
  }

  const coverImage = post.coverImage
    ? urlForImage(post.coverImage)?.width(1200).height(630).url()
    : undefined;

  return {
    title: `${post.title} | Hector Mendoza`,
    description: post.description,
    alternates: { canonical: `/blog/${post.slug}` },
    twitter: { card: "summary_large_image", title: post.title, description: post.description, ...(coverImage ? { images: [coverImage] } : {}) },
    openGraph: {
      title: post.title,
      description: post.description,
      type: "article",
      publishedTime: post.publishedAt,
      url: `https://www.hectormendoza.me/blog/${post.slug}`,
      ...(coverImage ? { images: [{ url: coverImage, width: 1200, height: 630, alt: post.title }] } : {}),
    },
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
      <JsonLd data={articleJsonLd({ ...post, image: large ?? undefined })} />
      <Post folder={folder} photo={photo} next={next} url={`https://www.hectormendoza.me/blog/${post.slug}`}>
        <PostBody value={post.body} />
      </Post>
    </>
  );
}
