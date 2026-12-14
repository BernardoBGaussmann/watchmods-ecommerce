/** Logo da marca: SVG via mask (data URI base64) ou nome como fallback. */
export default function BrandLogo({ brand, className }) {
  if (!brand?.name) return null;
  if (brand.logoUrl) {
    const mascara = `url("${brand.logoUrl}") left center / contain no-repeat`;
    return (
      <span
        role="img"
        aria-label={brand.name}
        className={'inline-block shrink-0 bg-current ' + (className ?? 'h-6 w-28 max-w-full')}
        style={{ mask: mascara, WebkitMask: mascara }}
      />
    );
  }
  return <span className="font-bold uppercase tracking-wider text-sm">{brand.name}</span>;
}
