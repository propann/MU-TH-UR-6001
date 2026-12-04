import { useState } from 'react';

/**
 * UX POLISH 02 — miniature d'image avec placeholder propre :
 * si la ressource ne peut pas être décodée (fixture invalide, format non supporté,
 * miniature manquante), afficher un placeholder lisible au lieu d'une icône cassée.
 */
export default function ImgThumb({ src, alt, className, style }: { src: string; alt: string; className?: string; style?: React.CSSProperties }) {
  const [failed, setFailed] = useState(false);
  if (failed || !src) {
    return <div className={`thumb-ph ${className ?? ''}`} style={style} title={alt}>Aperçu indisponible</div>;
  }
  return <img src={src} alt={alt} className={className} style={style} onError={() => setFailed(true)} />;
}
