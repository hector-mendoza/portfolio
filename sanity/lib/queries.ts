import { groq } from "next-sanity";

export const postsQuery = groq`
  *[_type == "post" && defined(slug.current)] | order(publishedAt desc) {
    _id,
    title,
    "slug": slug.current,
    subtitle,
    description,
    category,
    publishedAt,
    "updatedAt": _updatedAt,
    coverImage,
    "text": pt::text(body)
  }
`;

export const postSlugsQuery = groq`
  *[_type == "post" && defined(slug.current)] {
    "slug": slug.current,
    publishedAt,
    "updatedAt": _updatedAt
  }
`;

export const postBySlugQuery = groq`
  *[_type == "post" && slug.current == $slug][0] {
    _id,
    title,
    "slug": slug.current,
    subtitle,
    description,
    category,
    publishedAt,
    "updatedAt": _updatedAt,
    coverImage,
    body,
    "text": pt::text(body)
  }
`;
