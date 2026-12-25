import { client } from "@/sanity/lib/client";
import { postBySlugQuery, postSlugsQuery, postsQuery } from "@/sanity/lib/queries";

export type BlogPost = {
  _id: string;
  title: string;
  slug: string;
  subtitle?: string;
  description: string;
  category: string;
  publishedAt: string;
  coverImage?: {
    asset?: { _ref: string };
    alt?: string;
  };
  body?: unknown;
  /** The body as plain text. */
  text?: string;
};

export async function getPosts(): Promise<BlogPost[]> {
  if (!client) {
    return [];
  }

  try {
    return await client.fetch(postsQuery);
  } catch {
    return [];
  }
}

export async function getPostSlugs(): Promise<{ slug: string; publishedAt: string }[]> {
  if (!client) {
    return [];
  }

  try {
    return await client.fetch(postSlugsQuery);
  } catch {
    return [];
  }
}

export async function getPostBySlug(slug: string): Promise<BlogPost | null> {
  if (!client) {
    return null;
  }

  try {
    return await client.fetch(postBySlugQuery, { slug });
  } catch {
    return null;
  }
}
