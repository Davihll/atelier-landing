/**
 * Pipeline de imagens — rode com `npm run images`.
 *
 * Lê as fotografias originais em /photos e gera versões AVIF + WebP em
 * /public/img, em várias larguras (para srcset). As cores originais são
 * preservadas: nenhuma gradação, filtro ou retoque é aplicado — apenas
 * recorte (quando indicado) e redimensionamento.
 *
 * Para trocar uma fotografia: substitua o arquivo em /photos mantendo o
 * nome, ou edite a lista `jobs` abaixo, e rode o script novamente.
 */
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SRC = path.join(root, "photos");
const OUT = path.join(root, "public", "img");

/**
 * name    → nome do arquivo de saída
 * src     → arquivo em /photos
 * extract → recorte opcional (px da imagem original)
 * widths  → larguras geradas; valores acima da largura original são
 *           ampliados com Lanczos (usado só nas imagens de grande escala)
 */
const jobs = [
  // Abertura
  { name: "noiva-escada", src: "22-noiva-escada.jpg", widths: [480, 682, 1023] },
  // Manifesto — recorte remove o interruptor na parede
  {
    name: "floral",
    src: "17-floral.jpg",
    extract: { left: 170, top: 0, width: 584, height: 1024 },
    widths: [380, 584],
  },
  // Ato I — Cortejo
  { name: "dama-placa", src: "21-dama-placa.jpg", widths: [640, 1024, 1536] },
  { name: "damas-trio", src: "25-damas-trio.jpg", widths: [440, 682] },
  { name: "madrinhas-rose", src: "01-madrinhas-rose.jpg", widths: [440, 768] },
  // Ato II — Noiva
  { name: "noiva-renda", src: "09-noiva-renda.jpg", widths: [380, 575] },
  {
    name: "noiva-dia",
    src: "02-noiva-dia.jpg",
    extract: { left: 112, top: 404, width: 372, height: 520 },
    widths: [372],
  },
  // Ato III — Infância
  { name: "infancia-golas", src: "03-infancia-golas.jpg", widths: [380, 566] },
  { name: "gola-detalhe", src: "15-gola-detalhe.jpg", widths: [320, 575] },
  { name: "vestido-branco", src: "12-vestido-branco.jpg", widths: [380, 682] },
  { name: "azul-manequim", src: "06-azul-manequim.jpg", widths: [380, 772] },
  { name: "azul-movimento", src: "13-azul-movimento.jpg", widths: [440, 770] },
  { name: "azul-ceu-cabide", src: "11-azul-ceu-cabide.jpg", widths: [380, 768] },
  { name: "azul-ceu", src: "19-azul-ceu.jpg", widths: [440, 768] },
  { name: "rose-frente", src: "10-rose-frente.jpg", widths: [380, 682] },
  { name: "rose-costas", src: "07-rose-costas.jpg", widths: [440, 682] },
  // Interlúdio
  { name: "madrinhas-reacao", src: "20-madrinhas-reacao.jpg", widths: [640, 1024, 1536] },
  { name: "madrinhas-antes", src: "24-madrinhas-antes.jpg", widths: [480, 1024] },
  // Convite
  { name: "duas-amigas", src: "08-duas-amigas.jpg", widths: [440, 770] },
];

await mkdir(OUT, { recursive: true });
const manifest = {};

for (const job of jobs) {
  const input = path.join(SRC, job.src);
  const base = job.extract ? sharp(input).extract(job.extract) : sharp(input);
  const buffer = await base.toBuffer();
  const meta = await sharp(buffer).metadata();
  manifest[job.name] = { width: meta.width, height: meta.height, widths: job.widths };

  for (const w of job.widths) {
    const upscale = w > meta.width;
    let pipe = sharp(buffer).resize({ width: w, kernel: "lanczos3" });
    // Nitidez mínima apenas quando a imagem é ampliada.
    if (upscale) pipe = pipe.sharpen({ sigma: 0.6, m1: 0.4, m2: 1.2 });
    await pipe.clone().avif({ quality: upscale ? 50 : 58, effort: 6 }).toFile(path.join(OUT, `${job.name}-${w}.avif`));
    await pipe.clone().webp({ quality: upscale ? 74 : 80, effort: 5 }).toFile(path.join(OUT, `${job.name}-${w}.webp`));
  }
  console.log(`✓ ${job.name} (${meta.width}×${meta.height}) → ${job.widths.join(", ")}`);
}

// Imagem de compartilhamento (Open Graph) — 1200×630 a partir da abertura.
await sharp(path.join(SRC, "22-noiva-escada.jpg"))
  .extract({ left: 0, top: 170, width: 682, height: 358 })
  .resize({ width: 1200, height: 630, kernel: "lanczos3" })
  .jpeg({ quality: 82, mozjpeg: true })
  .toFile(path.join(OUT, "og.jpg"));

// Textura de papel: ruído monocromático estático, quase imperceptível.
const T = 160;
const noise = Buffer.alloc(T * T * 4);
let seed = 20261221;
const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
for (let i = 0; i < T * T; i++) {
  const v = rnd() < 0.5 ? 20 : 235;
  noise[i * 4] = v;
  noise[i * 4 + 1] = v;
  noise[i * 4 + 2] = v;
  noise[i * 4 + 3] = Math.round(rnd() * 26);
}
await sharp(noise, { raw: { width: T, height: T, channels: 4 } })
  .png({ compressionLevel: 9 })
  .toFile(path.join(OUT, "grao.png"));

await writeFile(path.join(OUT, "manifest.json"), JSON.stringify(manifest, null, 2));
console.log("✓ og.jpg, grao.png, manifest.json");
