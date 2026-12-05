// V17 — Helper natif LibRaw (prioritaire quand disponible) : MOTHER_LIBRAW_BIN
// Contrat CLI : libraw-ppm <entree.raw> <sortie.ppm>
// Produit un PPM P6 8 bits (3 octets/pixel) après unpack + dcraw_process (WB caméra).
// Build : g++ -O2 libraw-ppm.cpp -o libraw-ppm -lraw -lm -ljpeg -llcms2 -lz
// (paquets : libraw-dev, libjpeg-dev, liblcms2-dev)
#include <libraw/libraw.h>
#include <cstdio>
int main(int argc, char** argv) {
  if (argc < 3) { fprintf(stderr, "usage: libraw-ppm <in> <out.ppm>\n"); return 2; }
  LibRaw raw;
  int rc = raw.open_file(argv[1]);
  if (rc != LIBRAW_SUCCESS) { fprintf(stderr, "open_error %d\n", rc); return 1; }
  raw.imgdata.params.output_bps = 8;
  raw.imgdata.params.use_camera_wb = 1;
  raw.imgdata.params.no_auto_bright = 1;
  rc = raw.unpack();
  if (rc != LIBRAW_SUCCESS) { fprintf(stderr, "unpack_error %d\n", rc); return 1; }
  rc = raw.dcraw_process();
  if (rc != LIBRAW_SUCCESS) { fprintf(stderr, "process_error %d\n", rc); return 1; }
  const int w = raw.imgdata.sizes.width, h = raw.imgdata.sizes.height;
  FILE* f = fopen(argv[2], "wb");
  if (!f) { fprintf(stderr, "write_error\n"); return 1; }
  fprintf(f, "P6\n%d %d\n255\n", w, h);
  // imgdata.image est RGBA : on écrit RGB
  for (long i = 0; i < (long)w * h; i++) {
    const unsigned char* p = (const unsigned char*)&raw.imgdata.image[i];
    fwrite(p, 1, 3, f);
  }
  fclose(f);
  raw.recycle();
  return 0;
}
