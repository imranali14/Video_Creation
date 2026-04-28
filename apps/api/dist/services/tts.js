import fs from "node:fs/promises";
import path from "node:path";
import { spawn } from "node:child_process";
import textToSpeech from "@google-cloud/text-to-speech";
import { env } from "../lib/env.js";
import { ensureProjectDir, newAssetName, publicPathFromAbsolute } from "./storage.js";
function getClient() {
    if (env.GOOGLE_TTS_CREDENTIALS_JSON) {
        const credentials = JSON.parse(env.GOOGLE_TTS_CREDENTIALS_JSON);
        return new textToSpeech.TextToSpeechClient({ credentials });
    }
    return new textToSpeech.TextToSpeechClient();
}
/**
 * Generates narration audio (mp3).
 * If Google TTS is not configured, we fall back to Windows built-in TTS (SAPI) and generate a WAV file.
 * For production, configure Google Cloud credentials.
 */
export async function synthesizeNarration(opts) {
    const hasCreds = Boolean(env.GOOGLE_TTS_CREDENTIALS_JSON || env.GOOGLE_APPLICATION_CREDENTIALS);
    if (!hasCreds) {
        const dir = await ensureProjectDir(opts.projectId);
        const fileName = `scene-${String(opts.sceneIndex).padStart(2, "0")}-${newAssetName("wav")}`;
        const abs = path.join(dir, fileName);
        // Rough duration estimate for slideshow timing.
        const words = opts.text.trim().split(/\s+/).filter(Boolean).length;
        const durationSec = Math.max(3, Math.ceil(words / 2.2));
        await synthesizeWithWindowsSapi({ text: opts.text, outWavPath: abs });
        return { absPath: abs, publicPath: publicPathFromAbsolute(abs), durationSec };
    }
    const dir = await ensureProjectDir(opts.projectId);
    const fileName = `scene-${String(opts.sceneIndex).padStart(2, "0")}-${newAssetName("mp3")}`;
    const abs = path.join(dir, fileName);
    const client = getClient();
    const [resp] = await client.synthesizeSpeech({
        input: { text: opts.text },
        voice: { languageCode: "en-US", name: opts.voice },
        audioConfig: { audioEncoding: "MP3", speakingRate: 1.0 }
    });
    const audio = resp.audioContent;
    if (!audio)
        throw new Error("TTS: empty audioContent");
    await fs.writeFile(abs, audio);
    // We keep a simple constant; ffmpeg will compute actual duration.
    return { absPath: abs, publicPath: publicPathFromAbsolute(abs), durationSec: 4 };
}
async function synthesizeWithWindowsSapi(opts) {
    // Uses .NET System.Speech.Synthesis which is available on most Windows installs.
    // If it fails, throw so the project shows a clear error.
    const ps = [
        "Add-Type -AssemblyName System.Speech;",
        "$s = New-Object System.Speech.Synthesis.SpeechSynthesizer;",
        "$s.Rate = 0;",
        `$s.SetOutputToWaveFile('${opts.outWavPath.replace(/'/g, "''")}');`,
        `$s.Speak('${opts.text.replace(/'/g, "''")}');`,
        "$s.Dispose();"
    ].join(" ");
    await new Promise((resolve, reject) => {
        const p = spawn("powershell", ["-NoProfile", "-ExecutionPolicy", "Bypass", "-Command", ps], { stdio: ["ignore", "pipe", "pipe"] });
        let err = "";
        p.stderr.on("data", (d) => (err += d.toString()));
        p.on("close", (code) => {
            if (code === 0)
                resolve();
            else
                reject(new Error(`Windows TTS failed (code ${code}). ${err}`));
        });
    });
    // Ensure the file exists and is non-empty
    const stat = await fs.stat(opts.outWavPath);
    if (stat.size === 0)
        throw new Error("Windows TTS produced empty WAV");
}
