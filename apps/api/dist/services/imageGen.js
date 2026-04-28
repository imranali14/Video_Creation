import path from "node:path";
import fs from "node:fs/promises";
import { PNG } from "pngjs";
import { ensureProjectDir, newAssetName, publicPathFromAbsolute } from "./storage.js";
/**
 * Simple story-based "cartoon" scene generator (pure JS).
 * This is NOT AI image generation, but it makes visuals reflect the scene text.
 * Swap this implementation to call Replicate/Stability/Runway/etc for real AI visuals.
 */
export async function generateSceneImage(opts) {
    const dir = await ensureProjectDir(opts.projectId);
    const fileName = `scene-${String(opts.sceneIndex).padStart(2, "0")}-${newAssetName("png")}`;
    const abs = path.join(dir, fileName);
    // Pure-JS "cartoon" PNG (avoids native deps like sharp on Windows).
    const width = 1280;
    const height = 720;
    const png = new PNG({ width, height });
    const text = `${opts.sceneText}\n${opts.prompt}`.toLowerCase();
    const has = (w) => text.includes(w);
    // Background gradient (sky → ground)
    const sky1 = { r: 120, g: 185, b: 255 };
    const sky2 = { r: 30, g: 80, b: 190 };
    const ground1 = { r: 40, g: 140, b: 70 };
    const ground2 = { r: 20, g: 90, b: 40 };
    for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) {
            const i = (width * y + x) << 2;
            const horizon = Math.floor(height * 0.62);
            if (y < horizon) {
                const t = y / Math.max(1, horizon - 1);
                const r = Math.round(sky1.r + (sky2.r - sky1.r) * t);
                const g = Math.round(sky1.g + (sky2.g - sky1.g) * t);
                const b = Math.round(sky1.b + (sky2.b - sky1.b) * t);
                png.data[i] = r;
                png.data[i + 1] = g;
                png.data[i + 2] = b;
            }
            else {
                const t = (y - horizon) / Math.max(1, height - horizon - 1);
                const r = Math.round(ground1.r + (ground2.r - ground1.r) * t);
                const g = Math.round(ground1.g + (ground2.g - ground1.g) * t);
                const b = Math.round(ground1.b + (ground2.b - ground1.b) * t);
                png.data[i] = r;
                png.data[i + 1] = g;
                png.data[i + 2] = b;
            }
            png.data[i + 3] = 255;
        }
    }
    // Sun / moon
    if (has("night") || has("moon"))
        circle(png, width, height, 1030, 130, 55, { r: 245, g: 245, b: 255, a: 255 });
    else
        circle(png, width, height, 1030, 130, 60, { r: 255, g: 235, b: 120, a: 255 });
    // River if scene mentions it
    if (has("river") || has("water") || has("stream")) {
        river(png, width, height);
    }
    // Forest/trees
    const wantsTrees = has("forest") || has("tree") || has("woods") || has("wood");
    if (wantsTrees) {
        for (let i = 0; i < 7; i++) {
            const x = 130 + i * 150 + ((opts.sceneIndex * 37) % 40);
            const y = 440 + ((i * 13) % 18);
            tree(png, width, height, x, y, 90);
        }
    }
    // Character: woodcutter/man
    if (has("woodcutter") || has("man") || has("boy") || has("he ") || has("him ")) {
        person(png, width, height, 360, 510, 1.2);
    }
    // Axe + magical axes
    if (has("axe") || has("ax")) {
        let color = { r: 170, g: 170, b: 170, a: 255 };
        if (has("gold"))
            color = { r: 240, g: 200, b: 60, a: 255 };
        if (has("silver"))
            color = { r: 220, g: 220, b: 235, a: 255 };
        axe(png, width, height, 440, 520, color);
    }
    // Fairy/angel
    if (has("fairy") || has("angel") || has("spirit")) {
        fairy(png, width, height, 780, 360);
    }
    const buf = PNG.sync.write(png);
    await fs.writeFile(abs, buf);
    return { absPath: abs, publicPath: publicPathFromAbsolute(abs) };
}
function put(png, w, h, x, y, c) {
    if (x < 0 || y < 0 || x >= w || y >= h)
        return;
    const i = (w * y + x) << 2;
    png.data[i] = c.r;
    png.data[i + 1] = c.g;
    png.data[i + 2] = c.b;
    png.data[i + 3] = c.a;
}
function rect(png, w, h, x, y, rw, rh, c) {
    for (let yy = y; yy < y + rh; yy++)
        for (let xx = x; xx < x + rw; xx++)
            put(png, w, h, xx, yy, c);
}
function circle(png, w, h, cx, cy, r, c) {
    const r2 = r * r;
    for (let y = cy - r; y <= cy + r; y++) {
        for (let x = cx - r; x <= cx + r; x++) {
            const dx = x - cx;
            const dy = y - cy;
            if (dx * dx + dy * dy <= r2)
                put(png, w, h, x, y, c);
        }
    }
}
function triangle(png, w, h, x1, y1, x2, y2, x3, y3, c) {
    const minX = Math.floor(Math.min(x1, x2, x3));
    const maxX = Math.ceil(Math.max(x1, x2, x3));
    const minY = Math.floor(Math.min(y1, y2, y3));
    const maxY = Math.ceil(Math.max(y1, y2, y3));
    const area = (x2 - x1) * (y3 - y1) - (x3 - x1) * (y2 - y1);
    for (let y = minY; y <= maxY; y++) {
        for (let x = minX; x <= maxX; x++) {
            const a = (x2 - x) * (y3 - y) - (x3 - x) * (y2 - y);
            const b = (x3 - x) * (y1 - y) - (x1 - x) * (y3 - y);
            const d = (x1 - x) * (y2 - y) - (x2 - x) * (y1 - y);
            const hasNeg = (a < 0) || (b < 0) || (d < 0);
            const hasPos = (a > 0) || (b > 0) || (d > 0);
            if (!(hasNeg && hasPos) && area !== 0)
                put(png, w, h, x, y, c);
        }
    }
}
function tree(png, w, h, x, y, size) {
    // trunk
    rect(png, w, h, x - 10, y - size / 3, 20, Math.floor(size / 2), { r: 92, g: 55, b: 30, a: 255 });
    // leaves
    triangle(png, w, h, x, y - size, x - size / 2, y - size / 4, x + size / 2, y - size / 4, { r: 20, g: 120, b: 55, a: 255 });
    triangle(png, w, h, x, y - Math.floor(size * 0.78), x - Math.floor(size * 0.45), y, x + Math.floor(size * 0.45), y, { r: 25, g: 145, b: 70, a: 255 });
}
function river(png, w, h) {
    const top = Math.floor(h * 0.60);
    for (let y = top; y < h; y++) {
        const t = (y - top) / (h - top);
        const center = Math.floor(w * (0.55 - 0.12 * Math.sin(t * 3)));
        const half = Math.floor(110 + t * 260);
        for (let x = center - half; x <= center + half; x++) {
            put(png, w, h, x, y, { r: 35, g: 120, b: 230, a: 255 });
        }
    }
    // highlights
    for (let i = 0; i < 10; i++) {
        const x = 600 + i * 40;
        const y = 520 + (i % 3) * 20;
        rect(png, w, h, x, y, 30, 6, { r: 210, g: 240, b: 255, a: 180 });
    }
}
function person(png, w, h, x, y, s) {
    const headR = Math.floor(22 * s);
    circle(png, w, h, x, y - Math.floor(92 * s), headR, { r: 255, g: 220, b: 190, a: 255 });
    // body
    rect(png, w, h, x - Math.floor(18 * s), y - Math.floor(70 * s), Math.floor(36 * s), Math.floor(60 * s), {
        r: 200,
        g: 90,
        b: 70,
        a: 255
    });
    // legs
    rect(png, w, h, x - Math.floor(16 * s), y - Math.floor(10 * s), Math.floor(10 * s), Math.floor(40 * s), { r: 60, g: 60, b: 70, a: 255 });
    rect(png, w, h, x + Math.floor(6 * s), y - Math.floor(10 * s), Math.floor(10 * s), Math.floor(40 * s), { r: 60, g: 60, b: 70, a: 255 });
    // arms
    rect(png, w, h, x - Math.floor(40 * s), y - Math.floor(64 * s), Math.floor(22 * s), Math.floor(10 * s), { r: 255, g: 220, b: 190, a: 255 });
    rect(png, w, h, x + Math.floor(18 * s), y - Math.floor(64 * s), Math.floor(22 * s), Math.floor(10 * s), { r: 255, g: 220, b: 190, a: 255 });
}
function axe(png, w, h, x, y, blade) {
    // handle
    rect(png, w, h, x, y - 80, 10, 110, { r: 120, g: 80, b: 40, a: 255 });
    // blade
    rect(png, w, h, x - 30, y - 78, 30, 26, blade);
    rect(png, w, h, x - 34, y - 74, 8, 18, { r: 245, g: 245, b: 245, a: 255 });
}
function fairy(png, w, h, x, y) {
    circle(png, w, h, x, y, 18, { r: 255, g: 230, b: 255, a: 255 });
    circle(png, w, h, x - 22, y + 6, 22, { r: 200, g: 240, b: 255, a: 170 });
    circle(png, w, h, x + 22, y + 6, 22, { r: 200, g: 240, b: 255, a: 170 });
    // sparkle
    for (let i = 0; i < 12; i++) {
        put(png, w, h, x + ((i * 17) % 50) - 25, y - 35 + ((i * 23) % 50), { r: 255, g: 255, b: 255, a: 255 });
    }
}
