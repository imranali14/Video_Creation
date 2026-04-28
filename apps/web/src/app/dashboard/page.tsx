"use client";

import { useEffect, useState } from "react";

type VideoProject = {
  _id: string;
  userId: string;
  status: "draft" | "generating" | "ready" | "failed";
  title?: string;
  story: string;
  error?: string;
  scenes: Array<{
    index: number;
    text: string;
    imagePath?: string;
    audioPath?: string;
    durationSec?: number;
  }>;
  videoPath?: string;
  createdAt: string;
  updatedAt: string;
};

const apiBase = process.env.NEXT_PUBLIC_API_BASE_URL!;

export default function DashboardPage() {
  const [tab, setTab] = useState<"create" | "my">("create");

  const [story, setStory] = useState("");
  const [voice, setVoice] = useState("en-US-Neural2-D");
  const [loading, setLoading] = useState(false);
  const [projects, setProjects] = useState<VideoProject[]>([]);
  const [selected, setSelected] = useState<VideoProject | null>(null);
  const [apiError, setApiError] = useState<string | null>(null);

  function getClientId() {
    // lightweight per-browser identifier so “My Videos” isn't shared across everyone
    const key = "sv_client_id";
    const existing = localStorage.getItem(key);
    if (existing) return existing;
    const id = crypto.randomUUID();
    localStorage.setItem(key, id);
    return id;
  }

  async function apiFetch(path: string, init?: RequestInit) {
    const clientId = getClientId();
    try {
      const res = await fetch(`${apiBase}${path}`, {
        ...init,
        headers: {
          "content-type": "application/json",
          "x-user-id": clientId,
          ...(init?.headers ?? {})
        }
      });
      setApiError(null);
      return res;
    } catch (e: any) {
      setApiError(e?.message ?? "Failed to reach API");
      throw e;
    }
  }

  async function refresh() {
    try {
      const res = await apiFetch("/v1/videos");
      if (!res.ok) return;
      const json = await res.json();
      setProjects(json.items);
      if (selected) {
        const fresh = json.items.find((p: VideoProject) => p._id === selected._id);
        if (fresh) setSelected(fresh);
      }
    } catch {
      // apiError is set in apiFetch
    }
  }

  useEffect(() => {
    refresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const t = setInterval(() => {
      const s = selected?.status;
      if (s === "generating") refresh();
    }, 2500);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selected?._id, selected?.status]);

  async function onGenerate() {
    setLoading(true);
    try {
      const res = await apiFetch("/v1/videos/generate", {
        method: "POST",
        body: JSON.stringify({ story, voice })
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error ?? "Generation failed");
      setSelected(json.project);
      setTab("my");
      await refresh();
    } finally {
      setLoading(false);
    }
  }

  async function onRegenerateAll() {
    if (!selected) return;
    const res = await apiFetch(`/v1/videos/${selected._id}/regenerate`, {
      method: "POST",
      body: JSON.stringify({ voice })
    });
    if (res.ok) {
      const json = await res.json();
      setSelected(json.project);
      refresh();
    }
  }

  async function onUpdateSceneText(sceneIndex: number, text: string) {
    if (!selected) return;
    const res = await apiFetch(`/v1/videos/${selected._id}/scenes/${sceneIndex}`, {
      method: "PATCH",
      body: JSON.stringify({ text })
    });
    if (res.ok) {
      const json = await res.json();
      setSelected(json.project);
      refresh();
    }
  }

  async function onRegenerateScene(sceneIndex: number) {
    if (!selected) return;
    const res = await apiFetch(
      `/v1/videos/${selected._id}/scenes/${sceneIndex}/regenerate`,
      { method: "POST", body: JSON.stringify({ voice }) }
    );
    if (res.ok) {
      const json = await res.json();
      setSelected(json.project);
      refresh();
    }
  }

  const shell: React.CSSProperties = {
    minHeight: "100vh",
    background: "#0b1220",
    color: "white",
    display: "grid",
    gridTemplateRows: "auto 1fr"
  };

  const card: React.CSSProperties = {
    border: "1px solid rgba(255,255,255,.12)",
    background: "rgba(255,255,255,.06)",
    borderRadius: 16,
    padding: 16
  };

  return (
    <div style={shell}>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          gap: 12,
          padding: 16,
          borderBottom: "1px solid rgba(255,255,255,.12)"
        }}
      >
        <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
          <div style={{ fontWeight: 750 }}>Dashboard</div>
          <NavTab active={tab === "create"} onClick={() => setTab("create")}>
            Create Video
          </NavTab>
          <NavTab active={tab === "my"} onClick={() => setTab("my")}>
            My Videos
          </NavTab>
        </div>
        <div style={{ opacity: 0.8, fontSize: 13 }}>No sign-in required</div>
      </div>

      <div style={{ padding: 16, display: "grid", gap: 16 }}>
        {apiError && (
          <div
            style={{
              border: "1px solid rgba(255,120,120,.35)",
              background: "rgba(255,120,120,.08)",
              borderRadius: 14,
              padding: 12,
              color: "rgba(255,255,255,.92)"
            }}
          >
            API not reachable: <b>{apiError}</b>. Start the API with <code>npm run dev:api</code>.
          </div>
        )}
        {tab === "create" && (
          <div style={{ ...card, display: "grid", gap: 12 }}>
            <div style={{ fontWeight: 700, fontSize: 16 }}>Create Video</div>
            <label style={{ display: "grid", gap: 8 }}>
              <div style={{ fontSize: 13, opacity: 0.85 }}>Story (English)</div>
              <textarea
                value={story}
                onChange={(e) => setStory(e.target.value)}
                rows={8}
                placeholder="Write a story you want to turn into a narrated animated video…"
                style={{
                  resize: "vertical",
                  borderRadius: 12,
                  border: "1px solid rgba(255,255,255,.16)",
                  padding: 12,
                  background: "rgba(0,0,0,.25)",
                  color: "white",
                  outline: "none",
                  lineHeight: 1.4
                }}
              />
            </label>
            <div style={{ display: "flex", gap: 10, alignItems: "end" }}>
              <label style={{ display: "grid", gap: 8, minWidth: 260 }}>
                <div style={{ fontSize: 13, opacity: 0.85 }}>Voice</div>
                <input
                  value={voice}
                  onChange={(e) => setVoice(e.target.value)}
                  placeholder="en-US-Neural2-D"
                  style={textInput}
                />
              </label>
              <button
                disabled={!story.trim() || loading}
                onClick={onGenerate}
                style={{
                  background: !story.trim() || loading ? "rgba(255,255,255,.14)" : "white",
                  color: !story.trim() || loading ? "rgba(255,255,255,.7)" : "#0b1220",
                  border: 0,
                  borderRadius: 12,
                  padding: "10px 14px",
                  fontWeight: 750,
                  cursor: !story.trim() || loading ? "not-allowed" : "pointer"
                }}
              >
                {loading ? "Starting generation…" : "Generate video"}
              </button>
            </div>
            <div style={{ fontSize: 12, opacity: 0.7 }}>
              You can continue working while scenes generate. Preview will appear in “My Videos”.
            </div>
          </div>
        )}

        {tab === "my" && (
          <div style={{ display: "grid", gridTemplateColumns: "360px 1fr", gap: 16 }}>
            <div style={{ ...card, display: "grid", gap: 10, alignContent: "start" }}>
              <div style={{ fontWeight: 700 }}>My Videos</div>
              <button
                onClick={refresh}
                style={{
                  ...pill,
                  justifySelf: "start"
                }}
              >
                Refresh
              </button>
              <div style={{ display: "grid", gap: 10 }}>
                {projects.length === 0 ? (
                  <div style={{ opacity: 0.75, fontSize: 13 }}>
                    No videos yet. Create one first.
                  </div>
                ) : (
                  projects.map((p) => (
                    <button
                      key={p._id}
                      onClick={() => setSelected(p)}
                      style={{
                        textAlign: "left",
                        borderRadius: 14,
                        border:
                          selected?._id === p._id
                            ? "1px solid rgba(255,255,255,.55)"
                            : "1px solid rgba(255,255,255,.12)",
                        background: "rgba(0,0,0,.25)",
                        color: "white",
                        padding: 12,
                        cursor: "pointer"
                      }}
                    >
                      <div style={{ fontWeight: 650, marginBottom: 4 }}>
                        {p.title ?? "Untitled"}
                      </div>
                      <div style={{ fontSize: 12, opacity: 0.75 }}>
                        {p.status.toUpperCase()} • {new Date(p.createdAt).toLocaleString()}
                      </div>
                    </button>
                  ))
                )}
              </div>
            </div>

            <div style={{ ...card, display: "grid", gap: 12, alignContent: "start" }}>
              {!selected ? (
                <div style={{ opacity: 0.75 }}>Select a project.</div>
              ) : (
                <>
                  <div style={{ display: "flex", justifyContent: "space-between", gap: 10 }}>
                    <div>
                      <div style={{ fontWeight: 750, fontSize: 16 }}>
                        {selected.title ?? "Untitled"}
                      </div>
                      <div style={{ fontSize: 12, opacity: 0.75 }}>
                        Status: <b>{selected.status}</b>
                      </div>
                      {selected.status === "failed" && selected.error ? (
                        <div style={{ marginTop: 8, fontSize: 12, opacity: 0.9, color: "#fecaca" }}>
                          Error: <code style={{ color: "inherit" }}>{selected.error}</code>
                        </div>
                      ) : null}
                    </div>
                    <button onClick={onRegenerateAll} style={pill}>
                      Regenerate full video
                    </button>
                  </div>

                  <div style={{ display: "grid", gap: 10 }}>
                    <div style={{ fontWeight: 650 }}>Preview</div>
                    {selected.videoPath ? (
                      <div style={{ display: "grid", gap: 10 }}>
                        <video
                          controls
                          src={`${apiBase}${selected.videoPath}`}
                          style={{ width: "100%", borderRadius: 14, background: "black" }}
                        />
                        <a
                          href={`${apiBase}${selected.videoPath}`}
                          download={`story-video-${selected._id}.mp4`}
                          style={{
                            ...pill,
                            width: "fit-content",
                            textDecoration: "none",
                            display: "inline-flex",
                            alignItems: "center",
                            gap: 8
                          }}
                        >
                          Download MP4
                        </a>
                      </div>
                    ) : (
                      <div style={{ opacity: 0.75, fontSize: 13 }}>
                        Video not ready yet. Keep this tab open; it will auto-refresh while generating.
                      </div>
                    )}
                  </div>

                  <div style={{ display: "grid", gap: 12 }}>
                    <div style={{ fontWeight: 650 }}>Scenes</div>
                    <div style={{ display: "grid", gap: 12 }}>
                      {selected.scenes.map((s) => (
                        <SceneEditor
                          key={s.index}
                          scene={s}
                          apiBase={apiBase}
                          onChangeText={(text) => onUpdateSceneText(s.index, text)}
                          onRegenerate={() => onRegenerateScene(s.index)}
                        />
                      ))}
                    </div>
                  </div>
                </>
              )}
            </div>
          </div>
        )}

      </div>
    </div>
  );
}

function NavTab({
  active,
  onClick,
  children
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      onClick={onClick}
      style={{
        background: active ? "rgba(255,255,255,.16)" : "transparent",
        color: "white",
        border: "1px solid rgba(255,255,255,.12)",
        borderRadius: 999,
        padding: "7px 10px",
        cursor: "pointer",
        fontSize: 13,
        fontWeight: 650
      }}
    >
      {children}
    </button>
  );
}

const pill: React.CSSProperties = {
  background: "rgba(255,255,255,.1)",
  color: "white",
  border: "1px solid rgba(255,255,255,.16)",
  borderRadius: 999,
  padding: "8px 12px",
  cursor: "pointer",
  fontWeight: 650,
  fontSize: 13
};

const textInput: React.CSSProperties = {
  borderRadius: 12,
  border: "1px solid rgba(255,255,255,.16)",
  padding: "10px 12px",
  background: "rgba(0,0,0,.25)",
  color: "white",
  outline: "none"
};

function SceneEditor({
  scene,
  apiBase,
  onChangeText,
  onRegenerate
}: {
  scene: VideoProject["scenes"][number];
  apiBase: string;
  onChangeText: (text: string) => void;
  onRegenerate: () => void;
}) {
  const [text, setText] = useState(scene.text);

  useEffect(() => setText(scene.text), [scene.text]);

  return (
    <div
      style={{
        border: "1px solid rgba(255,255,255,.12)",
        borderRadius: 14,
        padding: 12,
        display: "grid",
        gap: 10,
        background: "rgba(0,0,0,.18)"
      }}
    >
      <div style={{ display: "flex", justifyContent: "space-between", gap: 10 }}>
        <div style={{ fontWeight: 700 }}>Scene {scene.index + 1}</div>
        <button onClick={onRegenerate} style={pill}>
          Regenerate scene
        </button>
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "220px 1fr", gap: 12 }}>
        <div>
          {scene.imagePath ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={`${apiBase}${scene.imagePath}`}
              alt=""
              style={{ width: "100%", borderRadius: 12, display: "block" }}
            />
          ) : (
            <div
              style={{
                width: "100%",
                height: 140,
                borderRadius: 12,
                border: "1px dashed rgba(255,255,255,.18)",
                display: "grid",
                placeItems: "center",
                opacity: 0.7
              }}
            >
              image pending
            </div>
          )}
          {scene.audioPath ? (
            <audio
              controls
              src={`${apiBase}${scene.audioPath}`}
              style={{ marginTop: 10, width: "100%" }}
            />
          ) : (
            <div style={{ marginTop: 10, opacity: 0.7, fontSize: 12 }}>
              audio pending
            </div>
          )}
        </div>
        <div style={{ display: "grid", gap: 10 }}>
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            rows={5}
            style={{
              resize: "vertical",
              borderRadius: 12,
              border: "1px solid rgba(255,255,255,.16)",
              padding: 12,
              background: "rgba(0,0,0,.25)",
              color: "white",
              outline: "none",
              lineHeight: 1.4
            }}
          />
          <div style={{ display: "flex", gap: 10 }}>
            <button onClick={() => onChangeText(text)} style={pill}>
              Save text
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

