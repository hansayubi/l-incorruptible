// The Editor's Study — ruang kerja 3D (dev saja; dimuat lazy dari StudyPage → three.js tidak masuk bundle publik).
// Semua model dibangun sendiri dari bentuk dasar + tekstur kanvas prosedural (tanpa aset luar).
// Koordinat (meter): lantai y=0, dinding belakang z=0, dinding kiri x=0, dinding kanan x=W; kamera di sudut depan-kiri.
// Gaya HOLOGRAM (contoh user): isi gelap + garis tepi kuning-tembaga + kisi lantai bercahaya + bloom; kertas melayang & butir cahaya.
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";

export type HotspotId =
  | "writing"
  | "front"
  | "hof"
  | "certificates"
  | "portfolio"
  | "reading"
  | "calendar"
  | "timeline"
  | "music";

export type StudyOptions = {
  reduceMotion: boolean;
  /** Jam WIB saat ini (jam dinding & langit jendela). */
  time: () => { h: number; m: number; s: number };
  /** Dipanggil setelah tiap frame dirender (mis. memperbarui posisi label). */
  onFrame?: () => void;
};

export type StudyScene = {
  resize(w: number, h: number): void;
  /** Posisi kursor ternormalisasi −1..1 (efek kedalaman); null = kembali ke tengah. */
  setPointer(nx: number | null, ny?: number): void;
  /** Benda yang ada di bawah kursor (koordinat −1..1, y ke atas). */
  pick(nx: number, ny: number): HotspotId | null;
  setHover(id: HotspotId | null): void;
  /** Titik label benda, ternormalisasi 0..1 dari kiri-atas kanvas. */
  anchor(id: HotspotId): { x: number; y: number } | null;
  dispose(): void;
};

const W = 6; // lebar ruang (x)
const D = 6; // kedalaman ruang (z)
const H = 3.2; // tinggi plafon
const WAIN = 1.0; // tinggi lambris
const WIN = { z0: 2.0, z1: 3.6, y0: 1.1, y1: 2.6 }; // bukaan jendela di dinding kanan

// ---------- utilitas ----------
function mulberry32(seed: number) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rnd = mulberry32(1905);
const pickOf = <T,>(arr: T[]) => arr[Math.floor(rnd() * arr.length)];

function canvasTex(w: number, h: number, draw: (g: CanvasRenderingContext2D, w: number, h: number) => void) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  draw(c.getContext("2d")!, w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}
function repeated(t: THREE.Texture, rx: number, ry: number) {
  const c = t.clone();
  c.wrapS = c.wrapT = THREE.RepeatWrapping;
  c.repeat.set(rx, ry);
  c.needsUpdate = true;
  return c;
}
const std = (color: THREE.ColorRepresentation, o: THREE.MeshStandardMaterialParameters = {}) =>
  new THREE.MeshStandardMaterial({ color, roughness: 0.8, metalness: 0, ...o });

function solid<T extends THREE.Object3D>(o: T): T {
  o.traverse((c) => {
    if ((c as THREE.Mesh).isMesh) c.castShadow = c.receiveShadow = true;
  });
  return o;
}
function mesh(geo: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0) {
  const me = new THREE.Mesh(geo, m);
  me.position.set(x, y, z);
  me.castShadow = me.receiveShadow = true;
  return me;
}
const box = (w: number, h: number, d: number, m: THREE.Material, x = 0, y = 0, z = 0) =>
  mesh(new THREE.BoxGeometry(w, h, d), m, x, y, z);
const rbox = (w: number, h: number, d: number, r: number, m: THREE.Material, x = 0, y = 0, z = 0) =>
  mesh(new RoundedBoxGeometry(w, h, d, 3, r), m, x, y, z);
const cyl = (rt: number, rb: number, h: number, m: THREE.Material, x = 0, y = 0, z = 0, seg = 24) =>
  mesh(new THREE.CylinderGeometry(rt, rb, h, seg), m, x, y, z);

// ---------- palet ----------
const C = {
  woodDark: "#3a2416",
  wood: "#5a3720",
  woodLight: "#7a5232",
  leather: "#6e1712",
  brass: "#b08a4a",
  green: "#1f5a3a",
  paper: "#e8dcc0",
  velvet: "#3a2418",
  ink: "#151412",
};
const BOOKS = ["#5b1a16", "#1f2b44", "#24402c", "#6b4a2a", "#2a2420", "#7a5a2e", "#3d1f2e", "#8a7a5a", "#4a1c14", "#2c3a2a"];

// ---------- tekstur ----------
function textLines(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, gap: number, alpha = 0.55) {
  g.strokeStyle = `rgba(40,30,20,${alpha})`;
  g.lineWidth = Math.max(1, gap * 0.18);
  for (let yy = y; yy < y + h; yy += gap) {
    let xx = x;
    const end = x + w * (0.6 + rnd() * 0.4);
    g.beginPath();
    while (xx < end) {
      const len = 4 + rnd() * gap * 1.6;
      g.moveTo(xx, yy + (rnd() - 0.5) * 1.5);
      g.lineTo(Math.min(end, xx + len), yy + (rnd() - 0.5) * 1.5);
      xx += len + gap * 0.35;
    }
    g.stroke();
  }
}
function corkTex() {
  return canvasTex(2048, 1260, (g, w, h) => {
    g.fillStyle = "#86643f";
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 9000; i++) {
      g.fillStyle = rnd() < 0.5 ? "rgba(60,38,20,0.35)" : "rgba(170,130,85,0.3)";
      g.fillRect(rnd() * w, rnd() * h, 2 + rnd() * 3, 2 + rnd() * 3);
    }
    const pins: [number, number][] = [];
    const papers = ["#e9dfc6", "#e2d5b5", "#d9c9a3", "#efe6d0", "#e6d9bb"];
    for (let i = 0; i < 58; i++) {
      const pw = 140 + rnd() * 170;
      const ph = 170 + rnd() * 190;
      const cx = 60 + rnd() * (w - 120);
      const cy = 60 + rnd() * (h - 120);
      g.save();
      g.translate(cx, cy);
      g.rotate((rnd() - 0.5) * 0.45);
      g.fillStyle = "rgba(0,0,0,0.35)";
      g.fillRect(-pw / 2 + 6, -ph / 2 + 8, pw, ph);
      g.fillStyle = pickOf(papers);
      g.fillRect(-pw / 2, -ph / 2, pw, ph);
      const kind = rnd();
      if (kind < 0.18) {
        // diagram geometri (jangka & penggaris)
        g.strokeStyle = "rgba(40,30,20,0.7)";
        g.lineWidth = 2.5;
        const r = Math.min(pw, ph) * 0.3;
        g.beginPath();
        g.arc(0, -ph * 0.08, r, 0, Math.PI * 2);
        g.stroke();
        g.beginPath();
        for (let k = 0; k < 6; k++) {
          const a = (k / 6) * Math.PI * 2;
          g.lineTo(Math.cos(a) * r, -ph * 0.08 + Math.sin(a) * r);
        }
        g.closePath();
        g.stroke();
        textLines(g, -pw / 2 + 14, ph * 0.28, pw - 28, ph * 0.18, 12);
      } else if (kind < 0.3) {
        // grafik batang
        g.fillStyle = "rgba(40,30,20,0.6)";
        for (let k = 0; k < 6; k++) {
          const bh = 20 + rnd() * ph * 0.4;
          g.fillRect(-pw / 2 + 20 + k * (pw - 40) / 6, ph * 0.15 - bh, (pw - 40) / 9, bh);
        }
        textLines(g, -pw / 2 + 14, ph * 0.25, pw - 28, ph * 0.2, 12);
      } else {
        g.fillStyle = "rgba(40,30,20,0.75)";
        g.fillRect(-pw / 2 + 14, -ph / 2 + 16, pw * (0.3 + rnd() * 0.4), 7);
        textLines(g, -pw / 2 + 14, -ph / 2 + 40, pw - 28, ph - 56, 11 + rnd() * 4);
      }
      g.restore();
      if (rnd() < 0.7) pins.push([cx + (rnd() - 0.5) * 20, cy - ph * 0.4]);
    }
    // benang merah antar-catatan
    g.strokeStyle = "rgba(150,25,20,0.85)";
    g.lineWidth = 3;
    for (let i = 0; i < 9; i++) {
      const a = pickOf(pins);
      const b = pickOf(pins);
      g.beginPath();
      g.moveTo(a[0], a[1]);
      g.lineTo(b[0], b[1]);
      g.stroke();
    }
    for (const [x, y] of pins) {
      g.fillStyle = "rgba(0,0,0,0.4)";
      g.beginPath();
      g.arc(x + 3, y + 4, 9, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = rnd() < 0.8 ? "#9c1c16" : "#b08a4a";
      g.beginPath();
      g.arc(x, y, 9, 0, Math.PI * 2);
      g.fill();
    }
  });
}
function frameArt(kind: "hof" | "cert" | "plans") {
  return canvasTex(256, 544, (g, w, h) => {
    const gold = "#c9a55a";
    if (kind === "cert") {
      g.fillStyle = "#e6d9bb";
      g.fillRect(0, 0, w, h);
      g.strokeStyle = "#6b4a2a";
      g.lineWidth = 4;
      g.strokeRect(14, 14, w - 28, h - 28);
      g.lineWidth = 1.5;
      g.strokeRect(22, 22, w - 44, h - 44);
      g.fillStyle = "#3a2416";
      g.font = "bold 22px Georgia, serif";
      g.textAlign = "center";
      g.fillText("CERTIFICATE", w / 2, 90);
      g.font = "italic 14px Georgia, serif";
      g.fillText("of Merit", w / 2, 116);
      textLines(g, 40, 160, w - 80, 190, 18, 0.5);
      g.fillStyle = "#8a1a14";
      g.beginPath();
      g.arc(w / 2, h - 110, 34, 0, Math.PI * 2);
      g.fill();
      g.fillRect(w / 2 - 22, h - 86, 14, 50);
      g.fillRect(w / 2 + 8, h - 86, 14, 50);
      g.strokeStyle = gold;
      g.lineWidth = 2;
      g.beginPath();
      g.arc(w / 2, h - 110, 24, 0, Math.PI * 2);
      g.stroke();
      return;
    }
    g.fillStyle = "#4e1410";
    g.fillRect(0, 0, w, h);
    g.strokeStyle = gold;
    g.lineWidth = 2;
    g.strokeRect(16, 16, w - 32, h - 32);
    g.fillStyle = gold;
    g.strokeStyle = gold;
    if (kind === "hof") {
      // karangan daun salam + bintang
      const cx = w / 2;
      const cy = h * 0.42;
      for (const s of [-1, 1]) {
        for (let k = 0; k < 9; k++) {
          const a = Math.PI / 2 + s * (0.35 + k * 0.27);
          const x = cx + Math.cos(a) * 70;
          const y = cy + Math.sin(a) * 90;
          g.save();
          g.translate(x, y);
          g.rotate(a + (s * Math.PI) / 2);
          g.beginPath();
          g.ellipse(0, 0, 6, 15, 0, 0, Math.PI * 2);
          g.fill();
          g.restore();
        }
      }
      g.beginPath();
      for (let k = 0; k < 10; k++) {
        const r = k % 2 ? 14 : 34;
        const a = -Math.PI / 2 + (k * Math.PI) / 5;
        g.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
      }
      g.closePath();
      g.fill();
      g.font = "bold 20px Georgia, serif";
      g.textAlign = "center";
      g.fillText("HONOURS", cx, h - 70);
    } else {
      // gambar rancangan bangunan (portofolio)
      g.lineWidth = 2;
      const x0 = 46;
      const y0 = 150;
      const bw = w - 92;
      g.strokeRect(x0, y0, bw, 230);
      g.beginPath();
      g.moveTo(x0 - 10, y0);
      g.lineTo(w / 2, y0 - 70);
      g.lineTo(x0 + bw + 10, y0);
      g.stroke();
      for (let k = 0; k < 3; k++) {
        const x = x0 + 14 + k * ((bw - 28) / 3);
        g.beginPath();
        g.moveTo(x + 8, y0 + 200);
        g.lineTo(x + 8, y0 + 90);
        g.arc(x + (bw - 28) / 6, y0 + 90, (bw - 28) / 6 - 8, Math.PI, 0);
        g.lineTo(x + (bw - 28) / 3 - 8, y0 + 200);
        g.stroke();
      }
      g.setLineDash([4, 5]);
      g.beginPath();
      g.moveTo(x0, y0 + 260);
      g.lineTo(x0 + bw, y0 + 260);
      g.stroke();
      g.setLineDash([]);
      g.font = "bold 18px Georgia, serif";
      g.textAlign = "center";
      g.fillText("PLANS", w / 2, h - 70);
    }
  });
}
function rugTex() {
  return canvasTex(1024, 768, (g, w, h) => {
    g.fillStyle = "#5a1a16";
    g.fillRect(0, 0, w, h);
    const band = (m: number, c: string, lw: number) => {
      g.strokeStyle = c;
      g.lineWidth = lw;
      g.strokeRect(m, m, w - m * 2, h - m * 2);
    };
    band(18, "#c9a55a", 10);
    band(46, "#1f2b44", 34);
    band(74, "#c9a55a", 6);
    // ornamen pinggir
    g.fillStyle = "#b07a3a";
    for (let x = 60; x < w - 60; x += 36) {
      g.beginPath();
      g.arc(x, 46, 6, 0, Math.PI * 2);
      g.arc(x, h - 46, 6, 0, Math.PI * 2);
      g.fill();
    }
    // medali tengah
    const cx = w / 2;
    const cy = h / 2;
    g.fillStyle = "#1f2b44";
    g.beginPath();
    g.ellipse(cx, cy, 230, 170, 0, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = "#c9a55a";
    g.lineWidth = 6;
    g.stroke();
    g.fillStyle = "#7a2a1e";
    g.beginPath();
    for (let k = 0; k < 16; k++) {
      const r = k % 2 ? 90 : 150;
      const a = (k * Math.PI) / 8;
      g.lineTo(cx + Math.cos(a) * r * 1.2, cy + Math.sin(a) * r * 0.9);
    }
    g.closePath();
    g.fill();
    g.fillStyle = "#c9a55a";
    g.beginPath();
    g.ellipse(cx, cy, 40, 30, 0, 0, Math.PI * 2);
    g.fill();
    // sudut
    g.fillStyle = "#1f2b44";
    for (const [x, y] of [
      [120, 120],
      [w - 120, 120],
      [120, h - 120],
      [w - 120, h - 120],
    ]) {
      g.beginPath();
      g.arc(x, y, 40, 0, Math.PI * 2);
      g.fill();
    }
    // keausan
    for (let i = 0; i < 5000; i++) {
      g.fillStyle = `rgba(0,0,0,${rnd() * 0.12})`;
      g.fillRect(rnd() * w, rnd() * h, 2, 2);
    }
  });
}
function paperTex(lines = true) {
  return canvasTex(256, 340, (g, w, h) => {
    g.fillStyle = C.paper;
    g.fillRect(0, 0, w, h);
    if (lines) textLines(g, 22, 34, w - 44, h - 60, 14, 0.6);
  });
}
function clockFace() {
  return canvasTex(512, 512, (g, w) => {
    const c = w / 2;
    g.fillStyle = "#efe4c8";
    g.beginPath();
    g.arc(c, c, c, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = "#2a2018";
    g.lineWidth = 6;
    g.beginPath();
    g.arc(c, c, c - 30, 0, Math.PI * 2);
    g.stroke();
    g.fillStyle = "#2a2018";
    g.font = "bold 54px Georgia, serif";
    g.textAlign = "center";
    g.textBaseline = "middle";
    const R = ["XII", "I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI"];
    for (let k = 0; k < 12; k++) {
      const a = (k / 12) * Math.PI * 2 - Math.PI / 2;
      g.save();
      g.translate(c + Math.cos(a) * (c - 85), c + Math.sin(a) * (c - 85));
      g.font = `bold ${k % 3 ? 40 : 50}px Georgia, serif`;
      g.fillText(R[k], 0, 0);
      g.restore();
    }
    for (let k = 0; k < 60; k++) {
      const a = (k / 60) * Math.PI * 2;
      const r0 = c - 30;
      const r1 = r0 - (k % 5 ? 10 : 22);
      g.lineWidth = k % 5 ? 2 : 5;
      g.beginPath();
      g.moveTo(c + Math.cos(a) * r0, c + Math.sin(a) * r0);
      g.lineTo(c + Math.cos(a) * r1, c + Math.sin(a) * r1);
      g.stroke();
    }
  });
}
function glowSprite() {
  return canvasTex(64, 64, (g, w) => {
    const grd = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
    grd.addColorStop(0, "rgba(255,240,210,1)");
    grd.addColorStop(0.4, "rgba(255,220,170,0.35)");
    grd.addColorStop(1, "rgba(255,220,170,0)");
    g.fillStyle = grd;
    g.fillRect(0, 0, w, w);
  });
}

// ---------- tekstur hologram ----------
const AMBER = "#f0a850";
function floorGridTex() {
  // lantai = kisi bercahaya; paling terang di sekitar meja (uv ≈ 0.44, 0.5)
  return canvasTex(2048, 2048, (g, w, h) => {
    const grd = g.createRadialGradient(w * 0.44, h * 0.5, 40, w * 0.44, h * 0.5, w * 0.75);
    grd.addColorStop(0, "#6a4418");
    grd.addColorStop(0.45, "#3a240e");
    grd.addColorStop(1, "#140b05");
    g.fillStyle = grd;
    g.fillRect(0, 0, w, h);
    const n = 24; // 0,25 m per kotak
    for (let i = 0; i <= n; i++) {
      const major = i % 4 === 0;
      g.strokeStyle = major ? "rgba(255,190,105,0.75)" : "rgba(255,180,90,0.38)";
      g.lineWidth = major ? 4 : 2;
      const p = (i / n) * w;
      g.beginPath();
      g.moveTo(p, 0);
      g.lineTo(p, h);
      g.moveTo(0, p);
      g.lineTo(w, p);
      g.stroke();
    }
  });
}
function wallGridTex() {
  // satu sel dinding 0,5 m: gelap + garis tipis
  return canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = "#1d1208";
    g.fillRect(0, 0, w, h);
    g.strokeStyle = "rgba(240,168,80,0.16)";
    g.lineWidth = 2;
    g.strokeRect(1, 1, w - 2, h - 2);
  });
}
function backdropTex() {
  return canvasTex(512, 512, (g, w, h) => {
    const grd = g.createRadialGradient(w / 2, h * 0.45, 10, w / 2, h * 0.45, w * 0.75);
    grd.addColorStop(0, "#5a3a18");
    grd.addColorStop(1, "#120a04");
    g.fillStyle = grd;
    g.fillRect(0, 0, w, h);
  });
}

// ---------- langit di jendela: hologram kuning-tembaga, terang-gelap mengikuti jam WIB ----------
function holoSkyLevel(h: number) {
  if (h < 4.5 || h >= 19.5) return 0; // malam
  if (h < 6.5) return 0.5; // fajar
  if (h < 15.5) return 1; // siang
  return 0.7; // senja
}
function drawHoloSky(g: CanvasRenderingContext2D, w: number, h: number, lvl: number) {
  const mix = (a: number[], b: number[]) => `rgb(${a.map((v, i) => Math.round(v + (b[i] - v) * lvl)).join(",")})`;
  const grd = g.createLinearGradient(0, 0, 0, h);
  grd.addColorStop(0, mix([14, 8, 4], [70, 44, 18]));
  grd.addColorStop(0.7, mix([40, 24, 10], [150, 96, 40]));
  grd.addColorStop(1, mix([60, 36, 14], [200, 130, 55]));
  g.fillStyle = grd;
  g.fillRect(0, 0, w, h);
  const r = mulberry32(42);
  for (let i = 0; i < 140 * (1 - lvl); i++) {
    g.fillStyle = `rgba(255,210,150,${0.3 + r() * 0.6})`;
    g.fillRect(r() * w, r() * h * 0.6, 2, 2);
  }
  // siluet pinus: isi gelap + garis tepi bercahaya
  for (let i = 0; i < 14; i++) {
    const x = r() * w;
    const base = h * (0.9 + r() * 0.1);
    const th = h * (0.35 + r() * 0.35);
    const tw = th * 0.32;
    g.beginPath();
    g.moveTo(x, base - th);
    for (let k = 1; k <= 6; k++) {
      const y = base - th + (th * k) / 6;
      g.lineTo(x + (tw * k) / 6, y);
      g.lineTo(x + ((tw * k) / 6) * 0.55, y);
    }
    for (let k = 6; k >= 1; k--) {
      const y = base - th + (th * k) / 6;
      g.lineTo(x - ((tw * k) / 6) * 0.55, y);
      g.lineTo(x - (tw * k) / 6, y);
    }
    g.closePath();
    g.fillStyle = "#1a0f06";
    g.fill();
    g.strokeStyle = "rgba(255,180,90,0.7)";
    g.lineWidth = 2;
    g.stroke();
  }
  g.fillStyle = "#1a0f06";
  g.fillRect(0, h * 0.95, w, h * 0.05);
}

// ---------- perabot ----------
function bookcase(w: number, h: number, d: number, shelves: number, wood: THREE.Material) {
  const g = new THREE.Group();
  const t = 0.04;
  g.add(box(t, h, d, wood, -w / 2 + t / 2, h / 2, 0));
  g.add(box(t, h, d, wood, w / 2 - t / 2, h / 2, 0));
  g.add(box(w, t, d, wood, 0, h - t / 2, 0));
  g.add(box(w + 0.06, 0.06, d + 0.04, wood, 0, h + 0.03, 0.01)); // mahkota
  g.add(box(w, 0.1, d, wood, 0, 0.05, 0));
  g.add(box(w, h, 0.02, wood, 0, h / 2, -d / 2 + 0.01));
  const gap = (h - 0.12) / shelves;
  const books: { x: number; y: number; z: number; w: number; h: number; d: number; rz: number }[] = [];
  for (let s = 0; s < shelves; s++) {
    const y = 0.1 + s * gap;
    if (s > 0) g.add(box(w - t * 2, 0.025, d - 0.02, wood, 0, y, 0.01));
    let x = -w / 2 + t + 0.01;
    const end = w / 2 - t - 0.01;
    while (x < end - 0.03) {
      if (rnd() < 0.06) {
        x += 0.06 + rnd() * 0.1; // celah
        continue;
      }
      const bw = 0.022 + rnd() * 0.035;
      const bh = Math.min(gap - 0.04, 0.17 + rnd() * 0.13);
      const bd = d * (0.6 + rnd() * 0.25);
      if (x + bw > end) break;
      const lean = rnd() < 0.05 ? 0.18 : 0;
      books.push({ x: x + bw / 2 + (lean ? 0.02 : 0), y: y + 0.0125 + bh / 2, z: 0.02 + (d - bd) / 2 - 0.02, w: bw, h: bh, d: bd, rz: -lean });
      x += bw + (lean ? 0.05 : 0.002);
    }
  }
  const bookMat = std("#ffffff", { roughness: 0.75 });
  const im = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), bookMat, books.length);
  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const col = new THREE.Color();
  books.forEach((b, i) => {
    q.setFromEuler(new THREE.Euler(0, 0, b.rz));
    m4.compose(new THREE.Vector3(b.x, b.y, b.z), q, new THREE.Vector3(b.w, b.h, b.d));
    im.setMatrixAt(i, m4);
    col.set(pickOf(BOOKS)).multiplyScalar(0.8 + rnd() * 0.4);
    im.setColorAt(i, col);
  });
  im.castShadow = im.receiveShadow = true;
  im.userData.real = true; // buku tetap berwarna (bukan hologram), rona hangat
  im.userData.tint = "#c8955c";
  g.add(im);
  return g;
}

function chesterfieldChair(leather: THREE.Material, tufted: THREE.Material, wood: THREE.Material, brass: THREE.Material) {
  // kursi kerja berputar berlapis kulit; menghadap +z
  const g = new THREE.Group();
  g.add(rbox(0.66, 0.16, 0.6, 0.05, leather, 0, 0.5, 0));
  const back = rbox(0.7, 0.72, 0.16, 0.06, tufted, 0, 0.92, -0.28);
  back.rotation.x = -0.12;
  g.add(back);
  for (const s of [-1, 1]) {
    g.add(rbox(0.13, 0.26, 0.58, 0.05, leather, s * 0.37, 0.66, -0.01));
    const roll = cyl(0.075, 0.075, 0.58, leather, s * 0.37, 0.8, -0.01, 16);
    roll.rotation.x = Math.PI / 2;
    g.add(roll);
  }
  g.add(cyl(0.035, 0.05, 0.36, brass, 0, 0.26, 0));
  for (let k = 0; k < 4; k++) {
    const leg = box(0.05, 0.05, 0.34, wood, 0, 0.06, 0);
    leg.rotation.y = (k * Math.PI) / 2 + Math.PI / 4;
    leg.translateZ(0.17);
    g.add(leg);
  }
  return solid(g);
}

function sofa(len: number, leather: THREE.Material, tufted: THREE.Material, wood: THREE.Material) {
  // sofa Chesterfield; panjang sepanjang x, menghadap +z
  const g = new THREE.Group();
  g.add(rbox(len, 0.22, 0.8, 0.04, wood, 0, 0.24, 0));
  for (let k = 0; k < 3; k++) {
    const cw = (len - 0.36) / 3;
    g.add(rbox(cw - 0.02, 0.14, 0.62, 0.05, leather, -len / 2 + 0.18 + cw / 2 + k * cw, 0.42, 0.06));
  }
  g.add(rbox(len - 0.04, 0.5, 0.2, 0.07, tufted, 0, 0.62, -0.3));
  for (const s of [-1, 1]) {
    g.add(rbox(0.18, 0.4, 0.78, 0.06, tufted, s * (len / 2 - 0.09), 0.45, 0));
    const roll = cyl(0.1, 0.1, 0.8, leather, s * (len / 2 - 0.07), 0.66, 0, 18);
    roll.rotation.x = Math.PI / 2;
    g.add(roll);
  }
  for (const sx of [-1, 1])
    for (const sz of [-1, 1]) g.add(cyl(0.025, 0.018, 0.13, wood, sx * (len / 2 - 0.08), 0.065, sz * 0.32, 10));
  return solid(g);
}

function deskGroup(m: Record<string, THREE.Material>, tex: { paper: THREE.Texture; paperBlank: THREE.Texture }) {
  // meja kerja berlaci (pedestal); lebar sepanjang x, sisi duduk di −z, menghadap kamera (+z)
  const g = new THREE.Group();
  const TOP = 0.78;
  g.add(rbox(1.9, 0.06, 0.95, 0.012, m.wood, 0, TOP - 0.03, 0));
  g.add(box(1.5, 0.004, 0.62, m.green, 0, TOP + 0.001, -0.05)); // alas kulit hijau
  for (const s of [-1, 1]) {
    g.add(box(0.52, TOP - 0.06, 0.88, m.wood, s * 0.66, (TOP - 0.06) / 2, 0));
    for (let k = 0; k < 3; k++) {
      const y = 0.15 + k * 0.21;
      g.add(box(0.44, 0.17, 0.012, m.woodDark, s * 0.66, y, 0.445));
      g.add(mesh(new THREE.SphereGeometry(0.014, 10, 8), m.brass, s * 0.66, y, 0.46));
    }
  }
  g.add(box(0.8, 0.5, 0.02, m.woodDark, 0, TOP - 0.31, -0.2)); // panel tengah
  g.add(box(0.8, 0.1, 0.86, m.wood, 0, TOP - 0.11, 0)); // laci tengah
  // mesin tik
  const tw = new THREE.Group();
  tw.add(rbox(0.42, 0.12, 0.3, 0.02, m.ink, 0, 0.06, 0));
  const slope = rbox(0.4, 0.04, 0.16, 0.01, m.ink, 0, 0.11, 0.07);
  slope.rotation.x = 0.35;
  tw.add(slope);
  const keyGeo = new THREE.CylinderGeometry(0.011, 0.011, 0.012, 12);
  const keys = new THREE.InstancedMesh(keyGeo, m.keys, 36);
  const m4 = new THREE.Matrix4();
  for (let r = 0; r < 3; r++)
    for (let k = 0; k < 12; k++) {
      m4.makeTranslation(-0.165 + k * 0.03 + r * 0.008, 0.13 + (2 - r) * 0.012, 0.05 + r * 0.032);
      keys.setMatrixAt(r * 12 + k, m4);
    }
  keys.castShadow = true;
  tw.add(keys);
  const platen = cyl(0.03, 0.03, 0.5, m.ink, 0, 0.16, -0.1, 18);
  platen.rotation.z = Math.PI / 2;
  tw.add(platen);
  for (const s of [-1, 1]) tw.add(cyl(0.018, 0.018, 0.02, m.brass, s * 0.26, 0.16, -0.1, 12).rotateZ(Math.PI / 2));
  const sheet = mesh(new THREE.PlaneGeometry(0.21, 0.24), new THREE.MeshStandardMaterial({ map: tex.paper, roughness: 0.9, side: THREE.DoubleSide }), 0, 0.29, -0.12);
  sheet.rotation.x = -0.18;
  sheet.userData.real = true;
  tw.add(sheet);
  tw.position.set(0.05, TOP, 0.05);
  tw.rotation.y = Math.PI + 0.08; // meja partner: laci di kedua sisi, mesin tik menghadap kursi
  g.add(solid(tw));
  // tinta & pena bulu
  g.add(cyl(0.035, 0.04, 0.06, m.glassInk, 0.55, TOP + 0.03, -0.18, 16));
  const quill = mesh(new THREE.ConeGeometry(0.012, 0.32, 8), m.feather, 0.58, TOP + 0.16, -0.2);
  quill.rotation.z = -0.35;
  g.add(quill);
  // tumpukan buku
  for (let k = 0; k < 3; k++) {
    const b = box(0.26 - k * 0.02, 0.045, 0.19 - k * 0.01, std(pickOf(BOOKS)), 0.68, TOP + 0.0225 + k * 0.045, 0.22);
    b.rotation.y = (rnd() - 0.5) * 0.4;
    b.userData.real = true;
    g.add(b);
  }
  // kertas-kertas
  for (let k = 0; k < 3; k++) {
    const p = mesh(new THREE.PlaneGeometry(0.21, 0.28), new THREE.MeshStandardMaterial({ map: k ? tex.paper : tex.paperBlank, roughness: 0.9 }), -0.25 + k * 0.08, TOP + 0.003 + k * 0.001, 0.2 + k * 0.02);
    p.rotation.x = -Math.PI / 2;
    p.rotation.z = (rnd() - 0.5) * 0.5;
    p.userData.real = true;
    g.add(p);
  }
  return solid(g);
}

function bankersLamp(m: Record<string, THREE.Material>) {
  const g = new THREE.Group();
  g.add(cyl(0.09, 0.1, 0.025, m.brass, 0, 0.0125, 0, 28));
  g.add(cyl(0.012, 0.012, 0.34, m.brass, 0, 0.18, 0, 12));
  const arm = cyl(0.01, 0.01, 0.12, m.brass, 0, 0.35, 0.04, 10);
  arm.rotation.x = Math.PI / 2;
  g.add(arm);
  const shade = mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.4, 32, 1, true, 0, Math.PI), m.shade, 0, 0.36, 0.07);
  shade.rotation.z = Math.PI / 2;
  shade.rotation.y = 0;
  g.add(shade);
  for (const s of [-1, 1]) {
    const cap = mesh(new THREE.CircleGeometry(0.13, 24, 0, Math.PI), m.shade, s * 0.2, 0.36, 0.07);
    cap.rotation.y = (s * Math.PI) / 2;
    g.add(cap);
  }
  const bulb = mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.3, 12), m.bulb, 0, 0.385, 0.07);
  bulb.rotation.z = Math.PI / 2;
  bulb.castShadow = false;
  bulb.userData.holoSkip = true;
  g.add(bulb);
  g.traverse((c) => {
    if ((c as THREE.Mesh).isMesh && c !== bulb) c.castShadow = c.receiveShadow = true;
  });
  return g;
}

function gramophone(m: Record<string, THREE.Material>) {
  // lemari kecil + gramofon; menghadap +z
  const g = new THREE.Group();
  g.add(box(0.7, 0.78, 0.46, m.wood, 0, 0.39, 0));
  for (const s of [-1, 1]) {
    g.add(box(0.3, 0.6, 0.012, m.woodDark, s * 0.165, 0.4, 0.232));
    g.add(mesh(new THREE.SphereGeometry(0.012, 10, 8), m.brass, s * 0.04, 0.42, 0.245));
  }
  g.add(box(0.36, 0.11, 0.36, m.woodLight, 0, 0.835, 0));
  g.add(cyl(0.14, 0.14, 0.012, m.felt, 0, 0.896, 0, 32));
  g.add(cyl(0.125, 0.125, 0.006, m.ink, 0, 0.905, 0, 32));
  const arm = cyl(0.006, 0.006, 0.2, m.brass, 0.12, 0.93, -0.02, 8);
  arm.rotation.x = Math.PI / 2;
  arm.rotation.z = 0.5;
  g.add(arm);
  // corong: profil eksponensial diputar (LatheGeometry)
  const pts: THREE.Vector2[] = [];
  for (let i = 0; i <= 24; i++) {
    const t = i / 24;
    pts.push(new THREE.Vector2(0.012 + 0.2 * Math.pow(t, 4), t * 0.6));
  }
  const hornGeo = new THREE.LatheGeometry(pts, 40);
  const horn = new THREE.Group();
  horn.add(mesh(hornGeo, m.horn)); // sisi luar kuningan
  horn.add(mesh(hornGeo, m.hornIn)); // sisi dalam lebih gelap → corong terbaca sebagai corong, bukan bola
  horn.position.set(-0.08, 0.9, -0.1);
  horn.rotation.set(0.9, 0, -0.6); // mengarah ke ruangan & sedikit ke kamera → tampak dari samping
  g.add(horn);
  return solid(g);
}


// ---------- gaya hologram ----------
// Semua benda (kecuali yang ditandai userData.real: kertas, buku, papan gabus, bingkai, piringan jam, permadani)
// → isi gelap + garis tepi kuning-tembaga yang berpendar (EdgesGeometry). Bloom membuat garis & lampu bercahaya.
const FILL = new THREE.Color("#170d06");
function hologramize(root: THREE.Object3D, keep: <T extends { dispose(): void }>(x: T) => T) {
  const fills = new Map<string, THREE.MeshBasicMaterial>();
  const reals = new Map<THREE.Material, THREE.MeshBasicMaterial>();
  const edgeMat = keep(new THREE.LineBasicMaterial({ color: AMBER, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false }));
  const meshes: THREE.Mesh[] = [];
  root.traverse((o) => {
    const me = o as THREE.Mesh;
    if (me.isMesh && !me.userData.holoSkip) meshes.push(me);
  });
  for (const me of meshes) {
    const src = (Array.isArray(me.material) ? me.material[0] : me.material) as THREE.MeshStandardMaterial;
    let real = false;
    for (let p: THREE.Object3D | null = me; p; p = p.parent) if (p.userData.real) real = true;
    if (real) {
      let m = reals.get(src);
      if (!m) {
        // benda nyata diberi rona sepia supaya selaras dengan hologram (userData.tint = rona khusus)
        const tint = me.userData.tint ?? (src.map ? "#8f7550" : src.color?.clone().multiplyScalar(0.9) ?? "#888");
        m = keep(new THREE.MeshBasicMaterial({ map: src.map ?? null, color: tint, side: src.side }));
        reals.set(src, m);
      }
      me.material = m;
      continue;
    }
    const base = src.color ?? new THREE.Color("#444");
    const key = `${base.getHexString()}-${src.side}`;
    let fm = fills.get(key);
    if (!fm) {
      fm = keep(
        new THREE.MeshBasicMaterial({
          color: FILL.clone().lerp(base, 0.14),
          side: src.side,
          polygonOffset: true,
          polygonOffsetFactor: 1,
          polygonOffsetUnits: 1,
        }),
      );
      fills.set(key, fm);
    }
    me.material = fm;
    if (me.userData.noEdges) continue;
    const eg = keep(new THREE.EdgesGeometry(me.geometry, 24));
    const lines = new THREE.LineSegments(eg, edgeMat);
    lines.raycast = () => {}; // garis tidak ikut dipilih kursor
    me.add(lines);
  }
}

// ---------- pembangun adegan ----------
export function createStudy(canvas: HTMLCanvasElement, opt: StudyOptions): StudyScene {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.toneMapping = THREE.NoToneMapping;

  const disposables: { dispose(): void }[] = [];
  const keep = <T extends { dispose(): void }>(x: T) => (disposables.push(x), x);
  let disposed = false;

  const scene = new THREE.Scene();
  scene.background = keep(backdropTex());
  scene.fog = new THREE.Fog("#24160a", 5.5, 13);
  const camera = new THREE.PerspectiveCamera(50, 16 / 9, 0.05, 40);
  const CAM = new THREE.Vector3(1.0, 2.25, 6.1);
  const LOOK = new THREE.Vector3(3.6, 0.8, 1.5);
  camera.position.copy(CAM);
  camera.lookAt(LOOK);

  // pasca-proses: bloom tipis untuk garis & cahaya
  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(512, 512), 0.6, 0.35, 0.62);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());

  const tPaper = keep(paperTex(true));
  const tBlank = keep(paperTex(false));
  const M: Record<string, THREE.Material> = {
    wood: std(C.wood),
    woodDark: std(C.woodDark),
    woodLight: std(C.woodLight),
    leather: std(C.leather),
    tufted: std(C.leather),
    brass: std(C.brass),
    horn: std("#c9a35a"),
    hornIn: std("#4a3418", { side: THREE.BackSide }),
    green: std("#1d3f2b"),
    ink: std(C.ink),
    keys: std("#e8dfc8"),
    glassInk: std("#0d1420"),
    feather: std("#efe9dc"),
    felt: std("#3a1a14"),
    shade: std(C.green, { side: THREE.DoubleSide }),
    velvet: std(C.velvet, { side: THREE.DoubleSide }),
    ceiling: std("#1c1510"),
    bulb: new THREE.MeshBasicMaterial({ color: "#ffe0a8" }),
  };
  Object.values(M).forEach(keep);

  // --- lantai (kisi bercahaya), plafon, dinding ---
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(W, D), keep(new THREE.MeshBasicMaterial({ map: keep(floorGridTex()) })));
  floor.position.set(W / 2, 0, D / 2);
  floor.rotation.x = -Math.PI / 2;
  floor.userData.holoSkip = true;
  scene.add(floor);
  const ceil = mesh(new THREE.PlaneGeometry(W, D), M.ceiling, W / 2, H, D / 2);
  ceil.rotation.x = Math.PI / 2;
  scene.add(ceil);

  const tWall = keep(wallGridTex());
  const wallPiece = (len: number, h: number, u: number, y: number, place: (o: THREE.Object3D, u: number) => void) => {
    const p = new THREE.Mesh(new THREE.PlaneGeometry(len, h), keep(new THREE.MeshBasicMaterial({ map: keep(repeated(tWall, len / 0.5, h / 0.5)) })));
    p.userData.holoSkip = true;
    p.position.y = y;
    place(p, u);
    scene.add(p);
  };
  const onBack = (o: THREE.Object3D, u: number, off = 0) => {
    o.position.x = u;
    o.position.z = off;
  };
  const onLeft = (o: THREE.Object3D, u: number, off = 0) => {
    o.rotation.y = Math.PI / 2;
    o.position.x = off;
    o.position.z = u;
  };
  const onRight = (o: THREE.Object3D, u: number, off = 0) => {
    o.rotation.y = -Math.PI / 2;
    o.position.x = W - off;
    o.position.z = u;
  };
  const upper = H - WAIN;
  wallPiece(W, upper, W / 2, WAIN + upper / 2, onBack);
  wallPiece(D, upper, D / 2, WAIN + upper / 2, onLeft);
  wallPiece(WIN.z0, upper, WIN.z0 / 2, WAIN + upper / 2, onRight);
  wallPiece(D - WIN.z1, upper, (D + WIN.z1) / 2, WAIN + upper / 2, onRight);
  wallPiece(WIN.z1 - WIN.z0, H - WIN.y1, (WIN.z0 + WIN.z1) / 2, (H + WIN.y1) / 2, onRight);
  wallPiece(WIN.z1 - WIN.z0, WIN.y0 - WAIN, (WIN.z0 + WIN.z1) / 2, (WAIN + WIN.y0) / 2, onRight);
  // lambris (panel berbingkai) + pelipit + list plafon
  for (const [len, place] of [
    [W, (o: THREE.Object3D) => onBack(o, W / 2, 0.02)],
    [D, (o: THREE.Object3D) => onLeft(o, D / 2, 0.02)],
    [D, (o: THREE.Object3D) => onRight(o, D / 2, 0.02)],
  ] as const) {
    const wain = new THREE.Group();
    wain.add(box(len, WAIN, 0.04, M.woodDark, 0, WAIN / 2, 0));
    const n = Math.round(len / 1.0);
    for (let i = 0; i < n; i++) wain.add(box(len / n - 0.16, WAIN - 0.3, 0.015, M.woodDark, -len / 2 + (i + 0.5) * (len / n), WAIN / 2, 0.025));
    wain.add(box(len, 0.06, 0.07, M.woodDark, 0, WAIN + 0.02, 0));
    wain.add(box(len, 0.12, 0.1, M.woodDark, 0, H - 0.06, 0));
    place(wain);
    scene.add(wain);
  }

  // --- jendela (dinding kanan) ---
  const win = new THREE.Group();
  const ww = WIN.z1 - WIN.z0;
  const wh = WIN.y1 - WIN.y0;
  const fr = 0.08;
  win.add(box(ww + fr * 2, fr, 0.16, M.woodDark, 0, wh / 2 + fr / 2, 0));
  win.add(box(ww + fr * 2 + 0.1, 0.05, 0.26, M.woodDark, 0, -wh / 2 - 0.025, 0.06));
  for (const s of [-1, 1]) win.add(box(fr, wh, 0.16, M.woodDark, (s * (ww + fr)) / 2, 0, 0));
  win.add(box(0.04, wh, 0.06, M.woodDark, 0, 0, 0));
  win.add(box(ww, 0.04, 0.06, M.woodDark, 0, wh / 6, 0));
  for (const s of [-1, 1]) win.add(box(0.025, wh, 0.05, M.woodDark, (s * ww) / 4, 0, 0));
  const rod = cyl(0.018, 0.018, ww + 1.0, M.brass, 0, wh / 2 + 0.22, 0.14, 12);
  rod.rotation.z = Math.PI / 2;
  win.add(rod);
  for (const s of [-1, 1]) {
    win.add(mesh(new THREE.SphereGeometry(0.035, 12, 10), M.brass, s * (ww / 2 + 0.5), wh / 2 + 0.22, 0.14));
    const cg = new THREE.PlaneGeometry(0.62, 2.25, 14, 1);
    const pos = cg.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const gather = 0.55 + 0.45 * Math.min(1, Math.abs(y + 0.35) / 1.1);
      pos.setX(i, x * gather);
      pos.setZ(i, (i % 2 ? 1 : -1) * 0.03);
    }
    cg.computeVertexNormals();
    win.add(mesh(cg, M.velvet, s * (ww / 2 + 0.15), wh / 2 + 0.2 - 1.125, 0.12));
  }
  win.position.set(W, (WIN.y0 + WIN.y1) / 2, (WIN.z0 + WIN.z1) / 2);
  win.rotation.y = -Math.PI / 2;
  scene.add(win);
  // langit di luar (hologram, terang-gelap mengikuti jam WIB)
  const skyCanvas = document.createElement("canvas");
  skyCanvas.width = 1024;
  skyCanvas.height = 768;
  const skyTex = keep(new THREE.CanvasTexture(skyCanvas));
  skyTex.colorSpace = THREE.SRGBColorSpace;
  const skyPlane = new THREE.Mesh(new THREE.PlaneGeometry(5, 3.6), keep(new THREE.MeshBasicMaterial({ map: skyTex, fog: false })));
  skyPlane.position.set(W + 1.2, 1.85, (WIN.z0 + WIN.z1) / 2);
  skyPlane.rotation.y = -Math.PI / 2;
  skyPlane.userData.holoSkip = true;
  scene.add(skyPlane);
  let lastSky = -1;
  const updateSky = () => {
    const t = opt.time();
    const lvl = holoSkyLevel(t.h + t.m / 60);
    if (lvl === lastSky) return;
    lastSky = lvl;
    drawHoloSky(skyCanvas.getContext("2d")!, skyCanvas.width, skyCanvas.height, lvl);
    skyTex.needsUpdate = true;
  };
  updateSky();

  // --- perabot ---
  const hotspots = new Map<HotspotId, { obj: THREE.Object3D; anchor: THREE.Vector3; lines: THREE.LineBasicMaterial[] }>();
  const addHotspot = (id: HotspotId, obj: THREE.Object3D, anchor: THREE.Vector3) => {
    obj.traverse((c) => {
      c.userData.hotspot = id;
    });
    hotspots.set(id, { obj, anchor, lines: [] });
  };

  const caseL = bookcase(0.68, 2.55, 0.4, 7, M.wood);
  caseL.position.set(0.42, 0, 0.22);
  scene.add(caseL);
  const caseR = bookcase(1.1, 2.6, 0.42, 7, M.wood);
  caseR.position.set(5.3, 0, 0.23);
  scene.add(caseR);
  addHotspot("reading", caseR, new THREE.Vector3(5.3, 2.75, 0.3));

  const board = new THREE.Group();
  board.add(box(2.1, 1.3, 0.05, M.woodDark, 0, 0, 0));
  const corkMat = keep(std("#ffffff", { map: keep(corkTex()) }));
  const cork = new THREE.Mesh(new THREE.PlaneGeometry(1.98, 1.18), corkMat);
  cork.position.z = 0.027;
  cork.userData.real = true;
  cork.userData.tint = "#cbb38e";
  board.add(cork);
  // isi papan = kolase pribadi user (WP.png → pinboard.jpg, di-.gitignore). Bila berkas tidak ada → papan gabus prosedural.
  const pinUrl = Object.values(import.meta.glob("./pinboard.jpg", { query: "?url", import: "default", eager: true }))[0] as string | undefined;
  if (pinUrl) {
    new THREE.TextureLoader().load(pinUrl, (t) => {
      if (disposed) return t.dispose();
      t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = 8;
      // "cover": potong sisi kiri-kanan supaya rasio 16:9 pas ke papan 1,98 × 1,18
      const rx = 1.98 / 1.18 / (t.image.width / t.image.height);
      t.repeat.set(rx, 1);
      t.offset.set((1 - rx) / 2, 0);
      const m = (cork as THREE.Mesh).material as THREE.MeshBasicMaterial;
      m.map?.dispose();
      m.map = t;
      m.needsUpdate = true;
      keep(t);
    });
  }
  board.position.set(1.95, 2.0, 0.04);
  scene.add(board);
  addHotspot("front", board, new THREE.Vector3(1.95, 2.72, 0.05));

  const frames: [HotspotId, "hof" | "cert" | "plans", number][] = [
    ["hof", "hof", 3.3],
    ["certificates", "cert", 3.86],
    ["portfolio", "plans", 4.42],
  ];
  for (const [id, art, x] of frames) {
    const f = new THREE.Group();
    f.add(box(0.46, 0.96, 0.04, M.woodDark, 0, 0, 0));
    const inner = new THREE.Mesh(new THREE.PlaneGeometry(0.38, 0.86), keep(std("#ffffff", { map: keep(frameArt(art)) })));
    inner.position.z = 0.021;
    inner.userData.real = true;
    f.add(inner);
    f.add(box(0.48, 0.02, 0.05, M.brass, 0, 0.49, 0));
    f.position.set(x, 2.02, 0.03);
    scene.add(f);
    addHotspot(id, f, new THREE.Vector3(x, 2.55, 0.05));
  }

  const clock = new THREE.Group();
  const caseC = cyl(0.23, 0.23, 0.07, M.wood, 0, 0, 0, 40);
  caseC.rotation.x = Math.PI / 2;
  clock.add(caseC);
  clock.add(mesh(new THREE.TorusGeometry(0.2, 0.014, 10, 40), M.brass, 0, 0, 0.037));
  const face = new THREE.Mesh(new THREE.CircleGeometry(0.195, 48), keep(std("#ffffff", { map: keep(clockFace()) })));
  face.position.z = 0.036;
  face.userData.real = true;
  clock.add(face);
  const handMat = keep(new THREE.MeshBasicMaterial({ color: "#1a0f06" }));
  const hand = (len: number, wdt: number, z: number, mat: THREE.Material = handMat) => {
    const pivot = new THREE.Group();
    const h = new THREE.Mesh(new THREE.BoxGeometry(wdt, len, 0.004), mat);
    h.position.y = len / 2 - 0.02;
    h.userData.holoSkip = true;
    pivot.add(h);
    pivot.position.z = z;
    clock.add(pivot);
    return pivot;
  };
  const hHour = hand(0.11, 0.014, 0.042);
  const hMin = hand(0.16, 0.009, 0.046);
  const hSec = hand(0.17, 0.003, 0.05, keep(new THREE.MeshBasicMaterial({ color: "#a0281a" })));
  clock.position.set(W - 0.04, 2.3, 1.15);
  clock.rotation.y = -Math.PI / 2;
  scene.add(clock);
  addHotspot("timeline", clock, new THREE.Vector3(W - 0.04, 2.6, 1.15));

  const gram = gramophone(M);
  gram.position.set(W - 0.27, 0, 1.15);
  gram.rotation.y = -Math.PI / 2;
  scene.add(gram);
  addHotspot("music", gram, new THREE.Vector3(W - 0.35, 1.55, 1.15));

  const so = sofa(1.95, M.leather, M.tufted, M.woodDark);
  so.position.set(W - 0.45, 0, (WIN.z0 + WIN.z1) / 2);
  so.rotation.y = -Math.PI / 2;
  scene.add(so);
  addHotspot("calendar", win, new THREE.Vector3(W, WIN.y1 + 0.2, (WIN.z0 + WIN.z1) / 2));

  const rug = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 2.4), keep(std("#ffffff", { map: keep(rugTex()) })));
  rug.rotation.x = -Math.PI / 2;
  rug.rotation.z = 0.3;
  rug.position.set(2.95, 0.004, 2.9);
  rug.userData.real = true;
  rug.userData.tint = "#6a5034";
  scene.add(rug);

  const desk = deskGroup(M, { paper: tPaper, paperBlank: tBlank });
  desk.position.set(2.65, 0, 3.0);
  desk.rotation.y = 0.3;
  scene.add(desk);
  addHotspot("writing", desk, new THREE.Vector3(2.65, 1.25, 3.0));
  const chair = chesterfieldChair(M.leather, M.tufted, M.woodDark, M.brass);
  chair.position.set(2.35, 0, 2.05);
  chair.rotation.y = 0.3;
  scene.add(chair);
  const lamp = bankersLamp(M);
  desk.updateMatrixWorld();
  lamp.position.copy(desk.localToWorld(new THREE.Vector3(-0.58, 0.78, -0.2)));
  lamp.rotation.y = 0.3;
  scene.add(lamp);

  // buku & kertas di lantai (benda "nyata" di tengah hologram)
  for (let k = 0; k < 9; k++) {
    const p = new THREE.Mesh(new THREE.PlaneGeometry(0.21, 0.28), keep(std("#ffffff", { map: k % 2 ? tPaper : tBlank })));
    p.rotation.x = -Math.PI / 2;
    p.rotation.z = rnd() * Math.PI;
    p.position.set(0.6 + rnd() * 4.9, 0.006 + k * 0.001, 1.2 + rnd() * 4.2);
    p.userData.real = true;
    scene.add(p);
  }
  for (let k = 0; k < 7; k++) {
    const b = new THREE.Group();
    const bw = 0.24 + rnd() * 0.08;
    const bd = 0.17 + rnd() * 0.04;
    b.add(box(bw, 0.035, bd, std(pickOf(["#8a2a1e", "#6b1e16", "#e2d5b5"])), 0, 0.0175, 0));
    b.add(box(bw - 0.01, 0.028, bd - 0.012, std("#efe6d0"), 0.006, 0.0175, 0));
    b.rotation.y = rnd() * Math.PI;
    b.position.set(0.7 + rnd() * 4.6, 0, 1.4 + rnd() * 4.0);
    b.userData.real = true;
    scene.add(b);
  }

  // jadikan hologram, lalu kumpulkan garis tiap benda (dikloning supaya sorot hanya menyalakan benda itu)
  hologramize(scene, keep);
  for (const h of hotspots.values()) {
    const cache = new Map<THREE.Material, THREE.LineBasicMaterial>();
    h.obj.traverse((o) => {
      const l = o as THREE.LineSegments;
      if (!l.isLineSegments) return;
      let m = cache.get(l.material as THREE.Material);
      if (!m) {
        m = keep((l.material as THREE.LineBasicMaterial).clone());
        cache.set(l.material as THREE.Material, m);
        h.lines.push(m);
      }
      l.material = m;
    });
  }

  // cahaya lampu meja: bohlam terang + halo (dimekarkan bloom)
  lamp.updateMatrixWorld();
  const bulbPos = lamp.localToWorld(new THREE.Vector3(0, 0.36, 0.07));
  const sprite = keep(glowSprite());
  const halo = new THREE.Sprite(keep(new THREE.SpriteMaterial({ map: sprite, color: "#ffb85a", transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false })));
  halo.position.copy(bulbPos);
  halo.scale.setScalar(0.7);
  scene.add(halo);
  const pool = new THREE.Mesh(
    new THREE.CircleGeometry(0.75, 40),
    keep(new THREE.MeshBasicMaterial({ map: sprite, color: "#ff9a40", transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending, depthWrite: false })),
  );
  pool.rotation.x = -Math.PI / 2;
  pool.position.set(bulbPos.x, 0.785, bulbPos.z + 0.1);
  scene.add(pool);

  // --- kertas melayang ---
  const FLY = opt.reduceMotion ? 12 : 22;
  const flyMat = keep(new THREE.MeshBasicMaterial({ map: tPaper, color: "#a68a5e", side: THREE.DoubleSide, transparent: true, opacity: 0.85 }));
  const flyers = Array.from({ length: FLY }, () => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 0.21), flyMat);
    const s = { x: 0.5 + rnd() * 5, y: 0.4 + rnd() * 2.6, z: 0.7 + rnd() * 4.6, rx: rnd() * 6, ry: rnd() * 6, sp: 0.6 + rnd() * 0.8, ph: rnd() * 6.28 };
    m.position.set(s.x, s.y, s.z);
    m.rotation.set(s.rx, s.ry, 0);
    scene.add(m);
    return { m, s };
  });
  const placeFlyers = (t: number) => {
    for (const { m, s } of flyers) {
      const y = s.y - ((t * 0.05 * s.sp) % 2.8);
      m.position.set(s.x + Math.sin(t * 0.2 * s.sp + s.ph) * 0.25, y < 0.25 ? y + 2.8 : y, s.z + Math.cos(t * 0.17 * s.sp + s.ph) * 0.2);
      m.rotation.set(s.rx + t * 0.25 * s.sp, s.ry + t * 0.18 * s.sp, Math.sin(t * 0.3 + s.ph) * 0.4);
    }
  };
  placeFlyers(0);

  // --- butir cahaya (bokeh) ---
  const DUST = 120;
  const dustPos = new Float32Array(DUST * 3);
  const dustSeed = Array.from({ length: DUST }, () => [rnd() * 5 + 0.5, rnd() * 2.8 + 0.2, rnd() * 5 + 0.5, rnd() * 6.28, 0.3 + rnd()]);
  const dustGeo = keep(new THREE.BufferGeometry());
  dustGeo.setAttribute("position", new THREE.BufferAttribute(dustPos, 3));
  const dust = new THREE.Points(
    dustGeo,
    keep(new THREE.PointsMaterial({ size: 0.07, map: sprite, transparent: true, opacity: 0.35, depthWrite: false, blending: THREE.AdditiveBlending, color: "#ffc070" })),
  );
  scene.add(dust);
  const placeDust = (t: number) => {
    for (let i = 0; i < DUST; i++) {
      const [x, y, z, ph, sp] = dustSeed[i];
      dustPos[i * 3] = x + Math.sin(t * 0.07 * sp + ph) * 0.25;
      dustPos[i * 3 + 1] = y + Math.sin(t * 0.05 * sp + ph * 2) * 0.2;
      dustPos[i * 3 + 2] = z + Math.cos(t * 0.06 * sp + ph) * 0.25;
    }
    dustGeo.attributes.position.needsUpdate = true;
  };
  placeDust(0);

  // --- interaksi ---
  const raycaster = new THREE.Raycaster();
  const occluders: THREE.Object3D[] = [...[...hotspots.values()].map((h) => h.obj), floor, ceil, caseL, chair, so, lamp];
  let hover: HotspotId | null = null;
  const glow = new Map<HotspotId, number>();
  const BASE = new THREE.Color(AMBER);
  const HOT = new THREE.Color("#ffe2a8");
  const ptr = { x: 0, y: 0, tx: 0, ty: 0 };

  const updateClock = () => {
    const t = opt.time();
    const min = t.m + t.s / 60;
    const hr = (t.h % 12) + min / 60;
    hSec.rotation.z = -(t.s / 60) * Math.PI * 2;
    hMin.rotation.z = -(min / 60) * Math.PI * 2;
    hHour.rotation.z = -(hr / 12) * Math.PI * 2;
  };

  let last = performance.now();
  let skyTimer = 0;
  renderer.setAnimationLoop((now) => {
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    const k = 1 - Math.exp(-dt * 4);
    ptr.x += (ptr.tx - ptr.x) * k;
    ptr.y += (ptr.ty - ptr.y) * k;
    camera.position.set(CAM.x + ptr.x * 0.12, CAM.y + ptr.y * 0.07, CAM.z - ptr.x * 0.04);
    camera.lookAt(LOOK);
    // sorot: garis benda menyala lebih terang
    for (const [id, h] of hotspots) {
      const cur = glow.get(id) ?? 0;
      const target = id === hover ? 1 : 0;
      if (cur === target) continue;
      let v = cur + (target - cur) * (1 - Math.exp(-dt * 10));
      if (Math.abs(v - target) < 1e-3) v = target;
      glow.set(id, v);
      for (const m of h.lines) {
        m.opacity = 0.55 + 0.45 * v;
        m.color.copy(BASE).lerp(HOT, v);
      }
    }
    const t = now / 1000;
    if (!opt.reduceMotion) {
      placeDust(t);
      placeFlyers(t);
      halo.material.opacity = 0.85 + Math.sin(t * 2.1) * 0.04 + Math.sin(t * 5.3) * 0.02;
    }
    updateClock();
    skyTimer += dt;
    if (skyTimer > 30) {
      skyTimer = 0;
      updateSky();
    }
    composer.render();
    opt.onFrame?.();
  });

  const project = new THREE.Vector3();
  return {
    resize(w, h) {
      renderer.setSize(w, h, false);
      composer.setSize(w, h);
      bloom.resolution.set(w, h);
      const aspect = w / Math.max(1, h);
      camera.aspect = aspect;
      const hfov = (78 * Math.PI) / 180;
      const vfov = 2 * Math.atan(Math.tan(hfov / 2) / aspect);
      camera.fov = Math.max(46, Math.min(80, (vfov * 180) / Math.PI));
      camera.updateProjectionMatrix();
    },
    setPointer(nx, ny = 0) {
      if (opt.reduceMotion || nx === null) {
        ptr.tx = ptr.ty = 0;
        return;
      }
      ptr.tx = nx;
      ptr.ty = ny;
    },
    pick(nx, ny) {
      raycaster.setFromCamera(new THREE.Vector2(nx, ny), camera);
      const hit = raycaster.intersectObjects(occluders, true)[0];
      return (hit?.object.userData.hotspot as HotspotId | undefined) ?? null;
    },
    setHover(id) {
      hover = id;
    },
    anchor(id) {
      const h = hotspots.get(id);
      if (!h) return null;
      project.copy(h.anchor).project(camera);
      return { x: (project.x + 1) / 2, y: (1 - project.y) / 2 };
    },
    dispose() {
      disposed = true;
      renderer.setAnimationLoop(null);
      scene.traverse((o) => {
        const me = o as THREE.Mesh;
        if (me.geometry) me.geometry.dispose();
      });
      disposables.forEach((d) => d.dispose());
      composer.dispose();
      renderer.dispose();
    },
  };
}
