/* Plain <img>: `images.unoptimized` is on in next.config.mjs, so next/image would leave out the srcset. */

export function DesktopShot({ slug, ...props }) {
  const file = `/work/${slug}`;
  return (
    <img
      src={`${file}-800.webp`}
      srcSet={`${file}-800.webp 800w, ${file}-1600.webp 1600w`}
      width={1600}
      height={1000}
      draggable={false}
      {...props}
    />
  );
}

export function PhoneShot({ slug, ...props }) {
  return <img src={`/work/${slug}-phone.webp`} width={560} height={1120} draggable={false} {...props} />;
}
