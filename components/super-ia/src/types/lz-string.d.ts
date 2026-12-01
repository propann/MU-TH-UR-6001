declare module "lz-string" {
  const LZString: {
    decompressFromBase64(input: string): string;
    compressToBase64(input: string): string;
  };
  export default LZString;
}
