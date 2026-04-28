import path from "node:path";
import fs from "node:fs/promises";
import { spawn } from "node:child_process";
import ffmpegStatic from "ffmpeg-static";
import { ensureProjectDir, newAssetName, publicPathFromAbsolute } from "./storage.js";
function run(cmd, args, opts) {
    return new Promise((resolve, reject) => {
        const p = spawn(cmd, args, { stdio: ["ignore", "pipe", "pipe"], cwd: opts?.cwd });
        let out = "";
        let err = "";
        p.stdout.on("data", (d) => (out += d.toString()));
        p.stderr.on("data", (d) => (err += d.toString()));
        p.on("close", (code) => {
            if (code === 0)
                resolve();
            else
                reject(new Error(`ffmpeg exited ${code}\n${out}\n${err}`));
        });
    });
}
export async function renderVideo(opts) {
    const ffmpegPath = ffmpegStatic;
    if (!ffmpegPath)
        throw new Error("ffmpeg-static not available for this platform");
    const dir = await ensureProjectDir(opts.projectId);
    const outName = `video-${newAssetName("mp4")}`;
    const outAbs = path.join(dir, outName);
    const clipPaths = [];
    for (const s of opts.scenes) {
        const clipName = `clip-${String(s.index).padStart(2, "0")}-${newAssetName("mp4")}`;
        const clipAbs = path.join(dir, clipName);
        clipPaths.push(clipAbs);
        const audioArgs = s.audioAbsPath
            ? ["-i", s.audioAbsPath]
            : ["-f", "lavfi", "-i", "anullsrc=channel_layout=stereo:sample_rate=44100"];
        // Add a subtle "Ken Burns" zoom/pan + burn subtitle (scene narration) for story grounding.
        // zoompan requires frames; 30fps * duration
        const frames = Math.max(1, Math.round(30 * s.durationSec));
        const baseVf = `scale=1280:720,zoompan=z='min(zoom+0.0008,1.08)':d=${frames}:s=1280x720:fps=30`;
        const fontFile = "C\\\\:/Windows/Fonts/arial.ttf";
        const subtitle = (s.subtitle ?? "").replace(/[:'\\\\\\[\\]]/g, " ").slice(0, 180);
        const subtitleVf = subtitle
            ? `,drawbox=x=0:y=h-150:w=w:h=150:color=black@0.45:t=fill,drawtext=fontfile='${fontFile}':text='${subtitle}':x=40:y=h-120:fontsize=30:fontcolor=white:line_spacing=8:shadowcolor=black:shadowx=2:shadowy=2`
            : "";
        const vf = `${baseVf}${subtitleVf},format=yuv420p`;
        await run(ffmpegPath, [
            "-y",
            "-loop",
            "1",
            "-t",
            String(s.durationSec),
            "-i",
            s.imageAbsPath,
            ...audioArgs,
            "-shortest",
            "-vf",
            vf,
            "-r",
            "30",
            "-c:v",
            "libx264",
            "-c:a",
            "aac",
            "-b:a",
            "192k",
            clipAbs
        ]);
    }
    const listFile = path.join(dir, `concat-${newAssetName("txt")}`);
    // Concat demuxer resolves relative paths relative to the list file location.
    // Use basenames (clips are in the same dir as the list file) to avoid Windows path edge cases.
    const list = clipPaths
        .map((p) => `file '${path.basename(p).replace(/'/g, "'\\''")}'`)
        .join("\n");
    await fs.writeFile(listFile, list, "utf8");
    await run(ffmpegPath, ["-y", "-f", "concat", "-safe", "0", "-i", path.basename(listFile), "-c", "copy", outAbs], { cwd: dir });
    return { absPath: outAbs, publicPath: publicPathFromAbsolute(outAbs) };
}
