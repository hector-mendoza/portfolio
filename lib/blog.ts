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
  /** When Sanity last saved it. */
  updatedAt?: string;
  coverImage?: {
    asset?: { _ref: string };
    alt?: string;
  };
  body?: unknown;
  /** The body as plain text. */
  text?: string;
};

/** A post written ahead of its date was last changed when it came out, not when it was saved. */
export function lastChanged({ publishedAt, updatedAt }: Pick<BlogPost, "publishedAt" | "updatedAt">): string {
  return updatedAt && new Date(updatedAt) > new Date(publishedAt) ? updatedAt : publishedAt;
}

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

export async function getPostSlugs(): Promise<Pick<BlogPost, "slug" | "publishedAt" | "updatedAt">[]> {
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
