import { Router } from "express";
import { z } from "zod";
import path from "node:path";
import { env } from "../lib/env.js";
import { VideoProject } from "../models/VideoProject.js";
import { startGeneration, regenerateAll, regenerateScene } from "../services/generation.js";
import { uploadToYouTube } from "../services/youtubeUpload.js";
const router = Router();
function getUserId(req) {
    // Anonymous mode: if not provided, group projects under a shared bucket.
    // If you want per-browser separation, send a client-generated id header from the UI.
    const userId = req.header("x-user-id");
    return userId ? String(userId) : "anonymous";
}
router.get("/videos", async (req, res) => {
    try {
        const userId = getUserId(req);
        const items = await VideoProject.find({ userId }).sort({ createdAt: -1 }).lean();
        res.json({ items });
    }
    catch (e) {
        res.status(400).json({ error: e?.message ?? "Bad request" });
    }
});
router.post("/videos/generate", async (req, res) => {
    try {
        const userId = getUserId(req);
        const Body = z.object({
            story: z.string().min(10),
            voice: z.string().optional()
        });
        const body = Body.parse(req.body);
        const project = await VideoProject.create({
            userId,
            story: body.story,
            voice: body.voice ?? "en-US-Neural2-D",
            status: "draft",
            scenes: []
        });
        await startGeneration(project._id.toString());
        res.json({ project });
    }
    catch (e) {
        res.status(400).json({ error: e?.message ?? "Bad request" });
    }
});
router.patch("/videos/:id/scenes/:sceneIndex", async (req, res) => {
    try {
        const userId = getUserId(req);
        const Body = z.object({ text: z.string().min(1) });
        const body = Body.parse(req.body);
        const sceneIndex = z.coerce.number().int().min(0).parse(req.params.sceneIndex);
        const project = await VideoProject.findOne({ _id: req.params.id, userId });
        if (!project)
            return res.status(404).json({ error: "Not found" });
        if (!project.scenes?.[sceneIndex])
            return res.status(404).json({ error: "Scene not found" });
        project.scenes[sceneIndex].text = body.text;
        project.status = project.videoPath ? "draft" : project.status;
        await project.save();
        res.json({ project });
    }
    catch (e) {
        res.status(400).json({ error: e?.message ?? "Bad request" });
    }
});
router.post("/videos/:id/scenes/:sceneIndex/regenerate", async (req, res) => {
    try {
        const userId = getUserId(req);
        const Body = z.object({ voice: z.string().optional() });
        const body = Body.parse(req.body);
        const sceneIndex = z.coerce.number().int().min(0).parse(req.params.sceneIndex);
        const project0 = await VideoProject.findOne({ _id: req.params.id, userId });
        if (!project0)
            return res.status(404).json({ error: "Not found" });
        const project = await regenerateScene(project0._id.toString(), sceneIndex, body.voice);
        res.json({ project });
    }
    catch (e) {
        res.status(400).json({ error: e?.message ?? "Bad request" });
    }
});
router.post("/videos/:id/regenerate", async (req, res) => {
    try {
        const userId = getUserId(req);
        const Body = z.object({ voice: z.string().optional() });
        const body = Body.parse(req.body);
        const project0 = await VideoProject.findOne({ _id: req.params.id, userId });
        if (!project0)
            return res.status(404).json({ error: "Not found" });
        const project = await regenerateAll(project0._id.toString(), body.voice);
        res.json({ project });
    }
    catch (e) {
        res.status(400).json({ error: e?.message ?? "Bad request" });
    }
});
router.post("/youtube/upload", async (req, res) => {
    try {
        const userId = getUserId(req);
        const Body = z.object({
            projectId: z.string().min(1),
            title: z.string().min(1),
            description: z.string().default(""),
            tags: z.string().default(""),
            privacyStatus: z.enum(["private", "unlisted", "public"]).default("private"),
            // For starter: pass tokens from client. Recommended: read from NextAuth store.
            accessToken: z.string().optional(),
            refreshToken: z.string().optional()
        });
        const body = Body.parse(req.body);
        const project = await VideoProject.findOne({ _id: body.projectId, userId }).lean();
        if (!project)
            return res.status(404).json({ error: "Project not found" });
        if (!project.videoPath)
            return res.status(400).json({ error: "Video not ready" });
        // videoPath is like /storage/projects/<id>/<file>.mp4
        const absVideoPath = path.resolve(env.STORAGE_DIR, project.videoPath.replace(/^\/storage\//, ""));
        const { videoId } = await uploadToYouTube({
            accessToken: body.accessToken,
            refreshToken: body.refreshToken,
            title: body.title,
            description: body.description,
            tags: body.tags
                .split(",")
                .map((t) => t.trim())
                .filter(Boolean),
            privacyStatus: body.privacyStatus,
            videoFilePath: absVideoPath
        });
        res.json({ videoId });
    }
    catch (e) {
        res.status(400).json({ error: e?.message ?? "Upload failed" });
    }
});
export default router;
