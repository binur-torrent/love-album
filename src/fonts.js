import "@fontsource/neucha/400.css";
import "@fontsource/poppins/latin-400.css";
import "@fontsource/poppins/latin-600.css";
import "@fontsource/poppins/latin-900.css";

const files = import.meta.glob("./fonts/*.{woff2,woff,ttf,otf}", { eager: true, import: "default" });
const adlery = Object.entries(files).find(([name]) => /adler.*block/i.test(name));

export async function loadFonts() {
  const fonts = [
    document.fonts.load("58px Neucha", "Love Любовь"),
    document.fonts.load("900 190px Poppins"),
  ];
  if (adlery) {
    const face = new FontFace("Adlery Blockletter", 'url("' + adlery[1] + '")');
    fonts.push(face.load().then(font => document.fonts.add(font)));
  }
  await Promise.allSettled(fonts);
}
