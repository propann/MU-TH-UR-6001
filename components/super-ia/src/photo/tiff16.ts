/**
 * Écriture TIFF 16 bits non compressé (V15B LOT 5) — petit writer maison,
 * déterministe et testable (sharp ne préserve pas le 16 bits en sortie TIFF).
 * RGB 16 bits, little-endian, un seul strip.
 */
export function writeTiff16(width: number, height: number, rgb16: Uint16Array): Uint8Array {
  if (rgb16.length !== width * height * 3) throw new Error("Buffer 16 bits de taille invalide.");
  const ifdEntries = 8;
  const ifdEnd = 8 + 2 + ifdEntries * 12 + 4; // header 8 + count 2 + entries + next-IFD 4
  const bpsOff = ifdEnd;                     // BitsPerSample [16,16,16] : 6 octets
  const pixelOffset = bpsOff + 6;
  const pixelBytes = rgb16.length * 2;
  const buf = new Uint8Array(pixelOffset + pixelBytes);
  const dv = new DataView(buf.buffer);
  // Header II*
  buf[0] = 0x49; buf[1] = 0x49; dv.setUint16(2, 42, true); dv.setUint32(4, 8, true);
  // IFD
  dv.setUint16(8, ifdEntries, true);
  let e = 10;
  const entry = (tag: number, type: number, count: number, value: number) => {
    dv.setUint16(e, tag, true); dv.setUint16(e + 2, type, true); dv.setUint32(e + 4, count, true); dv.setUint32(e + 8, value, true); e += 12;
  };
  entry(256, 4, 1, width);   // ImageWidth
  entry(257, 4, 1, height);  // ImageLength
  entry(258, 3, 3, bpsOff);  // BitsPerSample -> [16,16,16]
  entry(259, 3, 1, 1);       // Compression = none
  entry(262, 3, 1, 2);       // PhotometricInterpretation = RGB
  entry(273, 4, 1, pixelOffset); // StripOffsets
  entry(277, 3, 1, 3);       // SamplesPerPixel
  entry(278, 4, 1, height);  // RowsPerStrip
  dv.setUint32(e, 0, true);  // next IFD = 0
  // BitsPerSample [16,16,16]
  dv.setUint16(bpsOff, 16, true); dv.setUint16(bpsOff + 2, 16, true); dv.setUint16(bpsOff + 4, 16, true);
  // Pixels 16 bits LE
  for (let i = 0; i < rgb16.length; i++) dv.setUint16(pixelOffset + i * 2, rgb16[i], true);
  return buf;
}

/** Approximation Kelvin -> multiplicateurs R,G,B (Tanner Helland), pour la balance des blancs manuelle. */
export function kelvinToRgb(kelvin: number): [number, number, number] {
  const t = kelvin / 100;
  const r = t <= 66 ? 255 : 329.698727446 * Math.pow(t - 60, -0.1332047592);
  const g = t <= 66 ? 99.4708025861 * Math.log(t) - 161.1195681661 : 288.1221695283 * Math.pow(t - 60, -0.0755148492);
  const b = t >= 66 ? 255 : t <= 19 ? 0 : 138.5177312231 * Math.log(t - 10) - 305.0447927307;
  const norm = (v: number) => Math.min(255, Math.max(0, v)) / 255;
  // blanc de référence 6500K
  const ref: [number, number, number] = [255, 253.4, 239.5];
  return [norm(r) / (ref[0] / 255), norm(g) / (ref[1] / 255), norm(b) / (ref[2] / 255)];
}
