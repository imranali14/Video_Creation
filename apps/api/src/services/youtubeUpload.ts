import { google } from "googleapis";
import { env } from "../lib/env.js";
import { logger } from "../lib/logger.js";

/**
 * This API expects you to provide OAuth tokens.
 * In production you should fetch tokens from your auth store (NextAuth in MongoDB),
 * refresh them when expired, and never trust client-provided access tokens.
 *
 * For this starter, we accept accessToken/refreshToken from the web call (server-to-server),
 * and use the Google client id/secret to refresh when needed.
 */
export async function uploadToYouTube(opts: {
  accessToken?: string;
  refreshToken?: string;
  title: string;
  description: string;
  tags: string[];
  privacyStatus: "private" | "unlisted" | "public";
  videoFilePath: string;
}) {
  if (!env.GOOGLE_CLIENT_ID || !env.GOOGLE_CLIENT_SECRET) {
    throw new Error("Missing GOOGLE_CLIENT_ID/GOOGLE_CLIENT_SECRET on API");
  }

  const oauth2 = new google.auth.OAuth2(env.GOOGLE_CLIENT_ID, env.GOOGLE_CLIENT_SECRET);
  oauth2.setCredentials({
    access_token: opts.accessToken,
    refresh_token: opts.refreshToken
  });

  const youtube = google.youtube({ version: "v3", auth: oauth2 });
  const res = await youtube.videos.insert({
    part: ["snippet", "status"],
    requestBody: {
      snippet: {
        title: opts.title,
        description: opts.description,
        tags: opts.tags
      },
      status: {
        privacyStatus: opts.privacyStatus,
        selfDeclaredMadeForKids: false
      }
    },
    media: {
      body: (await import("node:fs")).createReadStream(opts.videoFilePath)
    }
  });

  const videoId = res.data.id;
  if (!videoId) {
    logger.warn({ data: res.data }, "YouTube insert returned no id");
    throw new Error("YouTube upload failed (no video id)");
  }
  return { videoId };
}

