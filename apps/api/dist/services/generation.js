import path from "node:path";
import fs from "node:fs/promises";
import { VideoProject } from "../models/VideoProject.js";
import { breakStoryIntoScenes } from "./sceneBreakdown.js";
import { generateSceneImage } from "./imageGen.js";
import { synthesizeNarration } from "./tts.js";
import { renderVideo } from "./videoRender.js";
import { ensureProjectDir } from "./storage.js";
export async function startGeneration(projectId) {
    // Fire-and-forget background generation. Status is stored in Mongo.
    void generate(projectId);
}
async function generate(projectId) {
    const project = await VideoProject.findById(projectId);
    if (!project)
        return;
    try {
        project.status = "generating";
        project.error = undefined;
        await project.save();
        await ensureProjectDir(projectId);
        const breakdown = await breakStoryIntoScenes(project.story);
        project.title = project.title ?? breakdown.title;
        project.scenes = breakdown.scenes.map((s, idx) => ({ index: idx, text: s.text }));
        await project.save();
        // Generate assets per scene
        const sceneAssets = [];
        for (let i = 0; i < breakdown.scenes.length; i++) {
            const scene = breakdown.scenes[i];
            const img = await generateSceneImage({
                projectId,
                sceneIndex: i,
                prompt: scene.imagePrompt,
                sceneText: scene.text
            });
            const audio = await synthesizeNarration({
                projectId,
                sceneIndex: i,
                text: scene.text,
                voice: project.voice ?? "en-US-Neural2-D"
            });
            project.scenes[i].imagePath = img.publicPath;
            project.scenes[i].audioPath = audio.publicPath;
            project.scenes[i].durationSec = audio.durationSec;
            await project.save();
            // If audio is empty, render with still a sensible duration.
            let audioAbsPath = audio.absPath;
            if (!audioAbsPath) {
                project.scenes[i].audioPath = undefined;
                await project.save();
            }
            else {
                try {
                    const stat = await fs.stat(audioAbsPath);
                    if (stat.size === 0)
                        audioAbsPath = undefined;
                }
                catch {
                    audioAbsPath = undefined;
                }
            }
            sceneAssets.push({
                index: i,
                imageAbsPath: img.absPath,
                audioAbsPath,
                durationSec: audio.durationSec ?? 4,
                subtitle: scene.text
            });
        }
        const video = await renderVideo({ projectId, scenes: sceneAssets });
        project.videoPath = video.publicPath;
        project.status = "ready";
        await project.save();
    }
    catch (e) {
        const p = await VideoProject.findById(projectId);
        if (!p)
            return;
        p.status = "failed";
        p.error = e?.message ?? String(e);
        await p.save();
    }
}
export async function regenerateAll(projectId, voice) {
    const project = await VideoProject.findById(projectId);
    if (!project)
        throw new Error("Not found");
    if (voice)
        project.voice = voice;
    project.videoPath = undefined;
    project.status = "draft";
    await project.save();
    await startGeneration(projectId);
    return project;
}
export async function regenerateScene(projectId, sceneIndex, voice) {
    const project = await VideoProject.findById(projectId);
    if (!project)
        throw new Error("Not found");
    if (!project.scenes?.[sceneIndex])
        throw new Error("Scene not found");
    if (voice)
        project.voice = voice;
    const text = project.scenes[sceneIndex].text;
    const img = await generateSceneImage({
        projectId,
        sceneIndex,
        prompt: `Illustration, cinematic, vibrant colors. Scene: ${text}`,
        sceneText: text
    });
    const audio = await synthesizeNarration({
        projectId,
        sceneIndex,
        text,
        voice: project.voice ?? "en-US-Neural2-D"
    });
    project.scenes[sceneIndex].imagePath = img.publicPath;
    project.scenes[sceneIndex].audioPath = audio.publicPath;
    project.scenes[sceneIndex].durationSec = audio.durationSec;
    project.videoPath = undefined;
    project.status = "draft";
    await project.save();
    // Re-render full video from current scenes
    const dir = await ensureProjectDir(projectId);
    const sceneAssets = await Promise.all(project.scenes.map(async (s) => {
        const imageAbsPath = path.join(dir, path.basename(s.imagePath ?? ""));
        const audioAbsPath = s.audioPath ? path.join(dir, path.basename(s.audioPath)) : undefined;
        return {
            index: s.index,
            imageAbsPath,
            audioAbsPath,
            durationSec: s.durationSec ?? 4,
            subtitle: s.text
        };
    }));
    const video = await renderVideo({ projectId, scenes: sceneAssets });
    project.videoPath = video.publicPath;
    project.status = "ready";
    await project.save();
    return project;
}
