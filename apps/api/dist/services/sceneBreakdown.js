import { z } from "zod";
import { env } from "../lib/env.js";
import { logger } from "../lib/logger.js";
import OpenAI from "openai";
const Scene = z.object({
    text: z.string().min(1),
    imagePrompt: z.string().min(1)
});
const BreakdownSchema = z.object({
    title: z.string().min(1),
    scenes: z.array(Scene).min(2).max(12)
});
export async function breakStoryIntoScenes(story) {
    if (!env.OPENAI_API_KEY) {
        // Fallback: naive scene split by sentences.
        const sentences = story
            .split(/(?<=[.!?])\s+/)
            .map((s) => s.trim())
            .filter(Boolean);
        const chunks = [];
        for (let i = 0; i < sentences.length; i += 2) {
            chunks.push(sentences.slice(i, i + 2).join(" "));
        }
        const scenes = (chunks.length ? chunks : [story]).slice(0, 6).map((t) => ({
            text: t,
            imagePrompt: `Illustration, cinematic, vibrant colors. Scene: ${t}`
        }));
        return {
            title: sentences[0]?.slice(0, 60) || "My Story Video",
            scenes: scenes.length >= 2 ? scenes : [...scenes, ...scenes]
        };
    }
    const client = new OpenAI({ apiKey: env.OPENAI_API_KEY });
    const system = [
        "You are a video director.",
        "Take the user's English story and produce a short scene list for an animated video.",
        "Rules:",
        "- 4 to 8 scenes",
        "- each scene text should be 1-2 sentences, simple spoken English",
        "- each scene imagePrompt should describe a single visual frame for animation (no text overlays)",
        "- keep consistent characters and style",
        "",
        "Return JSON with shape:",
        JSON.stringify({ title: "string", scenes: [{ text: "string", imagePrompt: "string" }] })
    ].join("\n");
    const res = await client.chat.completions.create({
        model: env.OPENAI_MODEL,
        temperature: 0.4,
        messages: [
            { role: "system", content: system },
            { role: "user", content: `STORY:\n${story}` }
        ]
    });
    const text = res.choices[0]?.message?.content ?? "";
    try {
        const json = JSON.parse(text);
        return BreakdownSchema.parse(json);
    }
    catch (e) {
        logger.warn({ err: e, text }, "Failed to parse OpenAI breakdown; falling back");
        return breakStoryIntoScenes(story);
    }
}
