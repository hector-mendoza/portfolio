// `metadata` and `viewport` are written out here. Importing them from `next-sanity/studio` puts all of Sanity in the
// Worker, and every cold start gets slower.
export const metadata = {
  referrer: "same-origin",
  title: "Sanity Studio | Hector Mendoza",
  robots: { index: false, follow: false },
};

export const viewport = { width: "device-width", initialScale: 1, viewportFit: "cover" };

export default function StudioLayout({ children }) {
  return children;
}
