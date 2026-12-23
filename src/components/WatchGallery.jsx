import { useEffect, useMemo, useRef, useState } from 'react';

const SETA_ESQ = 'M15 6l-6 6 6 6';
const SETA_DIR = 'M9 6l6 6-6 6';

/** Galeria do produto: foto grande, setas, contador, miniaturas, teclado e swipe. */
export default function WatchGallery({ images, name, children, outOfStock = false }) {
  const grayscale = outOfStock ? ' grayscale' : '';
  const fotos = useMemo(() => (images ?? []).filter(Boolean), [images]);
  const total = fotos.length;
  const [indice, setIndice] = useState(0);   // foto pedida (contador e miniaturas)
  const [exibida, setExibida] = useState(0); // foto que está de fato na tela
  const [carregada, setCarregada] = useState(false);
  const [falhou, setFalhou] = useState(false);
  const carregadas = useRef(new Set());
  const toqueX = useRef(null);

  const irPara = (i) => {
    const alvo = ((i % total) + total) % total;
    if (alvo === indice) return;
    setIndice(alvo);
    setFalhou(false);
  };

  // Pré-carrega só as vizinhas (uma de cada lado) para a troca ser imediata
  useEffect(() => {
    if (total <= 1 || typeof Image === 'undefined') return;
    [(indice + 1) % total, (indice - 1 + total) % total].forEach((i) => {
      const url = fotos[i];
      if (!url || carregadas.current.has(url)) return;
      const img = new Image();
      img.onload = () => carregadas.current.add(url);
      img.src = url;
    });
  }, [fotos, indice, total]);

  if (total === 0) {
    return (
      <div className="flex aspect-square items-center justify-center rounded-[var(--radius-2xl)] bg-accent-sand text-muted">
        Foto indisponível
      </div>
    );
  }

  const alt = `Foto ${exibida + 1} de ${total}: ${name}`;

  return (
    <div>
      <div
        tabIndex={0}
        role="group"
        aria-label="Galeria de fotos"
        aria-roledescription="carrossel"
        className="relative aspect-square touch-pan-y select-none overflow-hidden rounded-[var(--radius-2xl)] bg-accent-sand focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
        onKeyDown={(e) => {
          if (e.key === 'ArrowLeft') { e.preventDefault(); irPara(indice - 1); }
          else if (e.key === 'ArrowRight') { e.preventDefault(); irPara(indice + 1); }
          else if (e.key === 'Home') { e.preventDefault(); irPara(0); }
          else if (e.key === 'End') { e.preventDefault(); irPara(total - 1); }
        }}
        onTouchStart={(e) => { toqueX.current = e.touches[0].clientX; }}
        onTouchEnd={(e) => {
          if (toqueX.current == null) return;
          const diff = e.changedTouches[0].clientX - toqueX.current;
          toqueX.current = null;
          if (Math.abs(diff) > 40) irPara(indice + (diff < 0 ? 1 : -1));
        }}
      >
        {!carregada && !falhou && <div className="absolute inset-0 animate-pulse bg-fg/5" aria-hidden="true" />}
        {falhou ? (
          <div role="img" aria-label={alt} className="flex h-full w-full items-center justify-center text-muted">
            Foto indisponível
          </div>
        ) : (
          <>
            {/* Foto atual: só sai da tela quando a próxima já carregou */}
            <img
              src={fotos[exibida]}
              alt={alt}
              draggable={false}
              onLoad={() => { carregadas.current.add(fotos[exibida]); setCarregada(true); }}
              onError={() => setFalhou(true)}
              className={`h-full w-full object-cover${grayscale}`}
            />
            {indice !== exibida && (
              <img
                key={fotos[indice]}
                src={fotos[indice]}
                alt=""
                aria-hidden="true"
                draggable={false}
                onLoad={() => { carregadas.current.add(fotos[indice]); setExibida(indice); }}
                onError={() => { setExibida(indice); setFalhou(true); }}
                className={`absolute inset-0 h-full w-full object-cover opacity-0${grayscale}`}
              />
            )}
          </>
        )}
        {children}
        {total > 1 && (
          <>
            <button
              type="button"
              aria-label="Foto anterior"
              onClick={() => irPara(indice - 1)}
              className="absolute left-3 top-1/2 z-10 -translate-y-1/2 rounded-full border border-border bg-card/90 p-2 text-fg shadow-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d={SETA_ESQ} /></svg>
            </button>
            <button
              type="button"
              aria-label="Próxima foto"
              onClick={() => irPara(indice + 1)}
              className="absolute right-3 top-1/2 z-10 -translate-y-1/2 rounded-full border border-border bg-card/90 p-2 text-fg shadow-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d={SETA_DIR} /></svg>
            </button>
            <span aria-hidden="true" className="absolute bottom-3 right-3 rounded-full bg-fg/60 px-2 py-0.5 text-xs font-medium text-bg">
              {indice + 1}/{total}
            </span>
          </>
        )}
      </div>
      {total > 1 && (
        <div className="mt-3 flex gap-2 overflow-x-auto p-1">
          {fotos.map((url, i) => (
            <button
              key={url + i}
              type="button"
              onClick={() => irPara(i)}
              aria-label={`Foto ${i + 1} de ${total}: ${name}`}
              aria-current={i === indice}
              className={`h-14 w-14 shrink-0 overflow-hidden rounded-[var(--radius-lg)] focus:outline-none focus-visible:ring-2 focus-visible:ring-primary ${i === indice ? 'ring-2 ring-primary' : 'opacity-70 hover:opacity-100'}`}
            >
              <img src={url} alt="" loading="lazy" draggable={false} className={`h-full w-full object-cover${grayscale}`} />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
