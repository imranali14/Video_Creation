import fs from "node:fs/promises";
import path from "node:path";
import { nanoid } from "nanoid";
import { env } from "../lib/env.js";

function storageRootAbs() {
  return path.resolve(env.STORAGE_DIR);
}

export async function ensureStorage() {
  const root = storageRootAbs();
  await fs.mkdir(root, { recursive: true });
  await fs.mkdir(path.join(root, "projects"), { recursive: true });
}

export function projectDir(projectId: string) {
  return path.join(storageRootAbs(), "projects", projectId);
}

export async function ensureProjectDir(projectId: string) {
  const dir = projectDir(projectId);
  await fs.mkdir(dir, { recursive: true });
  return dir;
}

export function publicPathFromAbsolute(absPath: string) {
  const rel = path.relative(storageRootAbs(), absPath).split(path.sep).join("/");
  return `/storage/${rel}`;
}

export function newAssetName(ext: string) {
  const cleanExt = ext.startsWith(".") ? ext : `.${ext}`;
  return `${nanoid()}${cleanExt}`;
}

