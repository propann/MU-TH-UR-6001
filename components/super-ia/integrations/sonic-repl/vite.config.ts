import { defineConfig } from "vite";
// DESKTOP-RESTORE-02 : le moteur est servi par Mother sous /sonic/ (route statique du
// serveur web) ; base '/sonic/' pour que les assets buildés résolvent same-origin.
export default defineConfig({
  base: "/sonic/",
  build: { outDir: "dist", sourcemap: false },
});
