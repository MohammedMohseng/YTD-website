"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  CircleAlert,
  Clock3,
  Download,
  Link2,
  LoaderCircle,
  ShieldCheck,
  Video,
  X,
} from "lucide-react";
import { Button, Panel, StatusBadge } from "@/src/components/ui";
import { useLanguage } from "@/src/components/language-provider";
import { getApiErrorMessage, type ApiErrorPayload } from "@/src/lib/api-errors";
import type {
  AnalyzedVideo,
  DownloadTask,
  PlaylistAnalysis,
  VideoDownloadOption,
} from "@/src/shared/types";

type VideoWithOptions = AnalyzedVideo & {
  downloadOptions: VideoDownloadOption[];
};

type ApiPayload = ApiErrorPayload;

type TaskListPayload = ApiPayload & {
  tasks?: DownloadTask[];
  pointsCost?: string;
  creditBalance?: string;
};

type AnalysisPayload = ApiPayload & {
  analysis?: Omit<PlaylistAnalysis, "videos"> & { videos: VideoWithOptions[] };
  ffmpegAvailable?: boolean;
};

class ApiResponseError extends Error {
  constructor(
    message: string,
    readonly code?: string,
  ) {
    super(message);
  }
}

function messageFromPayload(
  payload: ApiPayload,
  fallbackKey: string,
  t: (key: string) => string,
): string {
  return getApiErrorMessage(payload, t, fallbackKey);
}

function errorCodeFromPayload(payload: ApiPayload): string | undefined {
  return typeof payload.error === "object" ? payload.error?.code : undefined;
}

function fileSize(bytes: number | null, t: (key: string) => string): string {
  if (bytes === null) return t("tools.sizeUnavailable");
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} ${t("tools.kilobytes")}`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} ${t("tools.megabytes")}`;
}

function formatTaskTime(seconds: number | null, t: (key: string) => string): string | null {
  if (seconds === null || !Number.isFinite(seconds)) return null;
  const minutes = Math.floor(seconds / 60);
  const remainder = Math.floor(seconds % 60);
  return minutes > 0
    ? `${minutes}${t("tools.minutesShort")} ${remainder}${t("tools.secondsShort")}`
    : `${remainder}${t("tools.secondsShort")}`;
}

export function VideoDownloaderWorkspace() {
  const { t, language } = useLanguage();
  const locale = language === "ar" ? "ar" : "en-US";
  const [url, setUrl] = useState("");
  const [analysis, setAnalysis] = useState<AnalysisPayload["analysis"]>(undefined);
  const [selectedVideoIds, setSelectedVideoIds] = useState<string[]>([]);
  const [selectedOptions, setSelectedOptions] = useState<Record<string, string>>({});
  const [tasks, setTasks] = useState<DownloadTask[]>([]);
  const [pointsCost, setPointsCost] = useState<string | null>(null);
  const [creditBalance, setCreditBalance] = useState<string | null>(null);
  const [ffmpegAvailable, setFfmpegAvailable] = useState(true);
  const [sessionReady, setSessionReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [loadingTaskId, setLoadingTaskId] = useState("");
  const [error, setError] = useState("");
  const [authRequired, setAuthRequired] = useState(false);
  const [notice, setNotice] = useState("");

  const refreshTasks = useCallback(async () => {
    const response = await fetch("/api/video/downloads", { cache: "no-store" });
    const payload = (await response.json()) as TaskListPayload;
    if (!response.ok) {
      throw new ApiResponseError(
        messageFromPayload(payload, "tools.loadDownloadsError", t),
        errorCodeFromPayload(payload),
      );
    }
    setTasks(payload.tasks ?? []);
    setPointsCost(payload.pointsCost ?? null);
    setCreditBalance(payload.creditBalance ?? null);
  }, [t]);

  useEffect(() => {
    let active = true;
    void refreshTasks()
      .then(() => {
        if (active) setSessionReady(true);
      })
      .catch((requestError: unknown) => {
        if (!active) return;
        if (
          requestError instanceof ApiResponseError &&
          requestError.code === "UNAUTHENTICATED"
        ) {
          setAuthRequired(true);
          return;
        }
        setError(
          requestError instanceof Error
            ? requestError.message
            : t("tools.loadDownloadsError"),
        );
      });
    return () => {
      active = false;
    };
  }, [refreshTasks]);

  useEffect(() => {
    if (!sessionReady) return;
    let active = true;

    async function pollTasks() {
      try {
        await refreshTasks();
      } catch (requestError) {
        if (active) {
          setError(
            requestError instanceof Error
              ? requestError.message
              : t("tools.refreshDownloadsError"),
          );
        }
      }
    }

    void pollTasks();
    const timer = window.setInterval(() => void pollTasks(), 2500);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [refreshTasks, sessionReady]);

  async function analyzeUrl(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setNotice("");
    setAuthRequired(false);
    setAnalysis(undefined);
    setSelectedVideoIds([]);

    try {
      const response = await fetch("/api/video/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url }),
      });
      const payload = (await response.json()) as AnalysisPayload;
      if (!response.ok) {
        if (
          typeof payload.error === "object" &&
          payload.error?.code === "UNAUTHENTICATED"
        ) {
          setAuthRequired(true);
        }
        throw new Error(messageFromPayload(payload, "tools.analyzeError", t));
      }
      if (!payload.analysis) throw new Error(t("tools.incompleteAnalysis"));

      setAnalysis(payload.analysis);
      setFfmpegAvailable(payload.ffmpegAvailable ?? false);
      const defaults: Record<string, string> = {};
      for (const video of payload.analysis.videos) {
        const firstOption = video.downloadOptions[0];
        if (video.id && firstOption) defaults[video.id] = firstOption.id;
      }
      setSelectedOptions(defaults);
      setSessionReady(true);
      setNotice(
        payload.analysis.videoCount > 0
          ? t("tools.authorizedResults").replace(
              "{count}",
              String(payload.analysis.videoCount),
            )
          : t("tools.noAuthorizedVideos"),
      );
      await refreshTasks();
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : t("tools.analyzeError"),
      );
    } finally {
      setBusy(false);
    }
  }

  async function startDownloads() {
    if (!analysis) return;
    const selected = analysis.videos.filter(
      (video) => video.id && selectedVideoIds.includes(video.id),
    );
    if (selected.length === 0) {
      setError(t("tools.selectVideo"));
      return;
    }

    setBusy(true);
    setError("");
    setNotice("");
    let started = 0;
    try {
      for (const video of selected) {
        if (!video.id) continue;
        const optionId = selectedOptions[video.id] ?? video.downloadOptions[0]?.id;
        if (!optionId) {
          setError(t("tools.noDownloadFormats"));
          break;
        }
        const response = await fetch("/api/video/downloads", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ videoId: video.id, optionId }),
        });
        const payload = (await response.json()) as ApiPayload;
        if (!response.ok) {
          setError(messageFromPayload(payload, "tools.queueVideoError", t));
          break;
        }
        started += 1;
      }

      await refreshTasks();
      if (started > 0) {
        setNotice(
          t("tools.downloadsQueued").replace("{count}", String(started)),
        );
      }
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : t("tools.queueSelectedError"),
      );
    } finally {
      setBusy(false);
    }
  }

  async function cancelTask(taskId: string) {
    setLoadingTaskId(taskId);
    setError("");
    try {
      const response = await fetch(`/api/video/downloads/${taskId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "cancel" }),
      });
      const payload = (await response.json()) as ApiPayload;
      if (!response.ok) {
        setError(messageFromPayload(payload, "tools.cancelError", t));
        return;
      }
      await refreshTasks();
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : t("tools.cancelError"),
      );
    } finally {
      setLoadingTaskId("");
    }
  }

  function toggleVideo(videoId: string, checked: boolean) {
    setSelectedVideoIds((current) =>
      checked
        ? [...new Set([...current, videoId])]
        : current.filter((id) => id !== videoId),
    );
  }

  const activeTasks = tasks.filter((task) =>
    ["queued", "downloading", "paused"].includes(task.status),
  );
  const completedTasks = tasks.filter((task) => task.status === "completed");
  const statusTone = (task: DownloadTask) =>
    task.status === "completed"
      ? "success"
      : task.status === "failed" || task.status === "cancelled"
        ? "neutral"
        : "warning";

  return (
    <div className="tool-page">
      <div className="tool-breadcrumb">
        <Link href="/">
          <ArrowLeft size={15} /> Digital Hub
        </Link>
        <span>/</span>
        <Link href="/#services">{t("tools.breadcrumbServices")}</Link>
      </div>
      <div className="tool-title-row">
        <div>
          <div className="tool-category">
            <span className="tool-video-dot"><Video size={14} /></span>
            {t("tools.videoCategory")} <span className="dot-separator">·</span>
            <span>{pointsCost ? new Intl.NumberFormat(locale).format(BigInt(pointsCost)) : "20"} {t("tools.perJob")}</span>
          </div>
          <h1>{t("tools.videoTitle")}</h1>
          <p>{t("tools.videoDescription")}</p>
        </div>
        <div className="tool-credits">
          <ShieldCheck size={16} />
          <strong>{creditBalance ? new Intl.NumberFormat(locale).format(BigInt(creditBalance)) : "—"}</strong> {t("common.pointsAbbreviation")}
        </div>
      </div>

      <div className="tool-layout">
        <div className="tool-main-column">
          <Panel className="url-panel">
            <label className="tool-field-label" htmlFor="video-url">
              {t("tools.videoSource")}
            </label>
            <form className="video-url-form" onSubmit={analyzeUrl}>
              <span><Link2 size={18} /></span>
              <input
                id="video-url"
                type="url"
                placeholder={t("tools.pasteVideoLink")}
                value={url}
                onChange={(event) => {
                  setUrl(event.target.value);
                  setError("");
                  setNotice("");
                  setAnalysis(undefined);
                  setSelectedVideoIds([]);
                }}
                required
              />
              <Button type="submit" disabled={busy}>
                {busy ? <LoaderCircle className="spin" size={15} /> : t("tools.fetchInfo")}
                {!busy && <ArrowRight size={15} />}
              </Button>
            </form>
            {error && (
              <p className="form-error" role="alert">
                <CircleAlert size={14} /> {error}
              </p>
            )}
            {authRequired && (
              <p className="info-note">
                <Link href="/login">{t("tools.signInToDownload")}</Link>
              </p>
            )}
            {notice && (
              <p className="info-note" role="status">
                <ShieldCheck size={14} /> {notice}
              </p>
            )}
            <div className="supported-note">
              <ShieldCheck size={15} /> {t("tools.authorizedOnly")}
            </div>
          </Panel>

          <Panel className="operation-panel">
            <div className="tool-panel-heading">
              <span>
                <strong>{t("tools.authorizedVideos")}</strong>
                <small>{t("tools.selectAllowedVideos")}</small>
              </span>
              {analysis && (
                <StatusBadge tone="neutral">
                  {analysis.videoCount} {t("tools.videos")}
                </StatusBadge>
              )}
            </div>
            {!analysis || analysis.videos.length === 0 ? (
              <div className="processing-empty">
                <span className="processing-empty-icon"><Video size={20} /></span>
                <strong>
                  {analysis ? t("tools.noAuthorizedVideos") : t("tools.analyzeToList")}
                </strong>
                <p>{analysis ? t("tools.channelAllowlistHint") : t("tools.supportedUrl")}</p>
              </div>
            ) : (
              <div className="authorized-video-list">
                {analysis.videos.map((video) => {
                  const videoId = video.id;
                  if (!videoId) return null;
                  const optionId =
                    selectedOptions[videoId] ?? video.downloadOptions[0]?.id ?? "";
                  return (
                    <div className="authorized-video" key={videoId}>
                      <label className="authorized-video-select">
                        <input
                          type="checkbox"
                          checked={selectedVideoIds.includes(videoId)}
                          onChange={(event) => toggleVideo(videoId, event.target.checked)}
                        />
                        <span>
                          <strong>{video.title ?? videoId}</strong>
                          <small>
                            {video.channelTitle ?? video.channelId} · {fileSize(
                              video.downloadOptions.find((option) => option.id === optionId)?.estimatedBytes ?? null,
                              t,
                            )}
                          </small>
                        </span>
                      </label>
                      {video.downloadOptions.length > 0 ? (
                        <select
                          aria-label={`${t("tools.outputFormat")} — ${video.title ?? videoId}`}
                          value={optionId}
                          onChange={(event) =>
                            setSelectedOptions((current) => ({
                              ...current,
                              [videoId]: event.target.value,
                            }))
                          }
                        >
                          {video.downloadOptions.map((option) => (
                            <option value={option.id} key={option.id}>{option.label}</option>
                          ))}
                        </select>
                      ) : (
                        <small className="form-error">{t("tools.noDownloadFormats")}</small>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
            {!ffmpegAvailable && analysis && (
              <p className="supported-note">{t("tools.ffmpegUnavailable")}</p>
            )}
          </Panel>

          <Panel className="processing-panel">
            <div className="tool-panel-heading">
              <span>
                <strong>{t("tools.processing")}</strong>
                <small>{t("tools.jobsAppear")}</small>
              </span>
              <span className="status-live"><i /> {t("tools.ready")}</span>
            </div>
            {tasks.length === 0 ? (
              <div className="processing-empty">
                <span className="processing-empty-icon"><Clock3 size={20} /></span>
                <strong>{t("tools.noJobs")}</strong>
                <p>{t("tools.finishedFiles")}</p>
              </div>
            ) : (
              <div className="video-task-list">
                {[...activeTasks, ...completedTasks, ...tasks.filter(
                  (task) => !activeTasks.includes(task) && !completedTasks.includes(task),
                )].map((task) => (
                  <div className="video-task" key={task.id}>
                    <div className="video-task-heading">
                      <strong>{task.title}</strong>
                      <StatusBadge tone={statusTone(task)}>{t(`tools.status.${task.status}`)}</StatusBadge>
                    </div>
                    {["queued", "downloading", "paused"].includes(task.status) && (
                      <progress max={100} value={task.progressPercent} />
                    )}
                    <div className="video-task-meta">
                      <span>{new Intl.NumberFormat(locale, { maximumFractionDigits: 1 }).format(task.progressPercent)}%</span>
                      {task.speedBytesPerSecond !== null && (
                        <span>{fileSize(task.speedBytesPerSecond, t)}/s</span>
                      )}
                      {formatTaskTime(task.etaSeconds, t) && (
                        <span>{t("tools.eta")} {formatTaskTime(task.etaSeconds, t)}</span>
                      )}
                      {task.error && <span className="video-task-error">{t("tools.taskFailed")}</span>}
                    </div>
                    <div className="video-task-actions">
                      {task.status === "completed" && (
                        <a className="text-link" href={`/api/video/downloads/${task.id}/file`}>
                          <Download size={14} /> {t("tools.downloadFile")}
                        </a>
                      )}
                      {["queued", "downloading", "paused"].includes(task.status) && (
                        <button
                          type="button"
                          className="catalog-admin-icon-button"
                          onClick={() => cancelTask(task.id)}
                          disabled={loadingTaskId === task.id}
                          aria-label={`${t("tools.cancelDownload")} ${task.title}`}
                        >
                          {loadingTaskId === task.id ? <LoaderCircle className="spin" size={14} /> : <X size={14} />}
                          {t("tools.cancelDownload")}
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Panel>

          <Button
            className="tool-submit-button"
            onClick={startDownloads}
            disabled={busy || selectedVideoIds.length === 0 || !analysis}
          >
            {busy ? <LoaderCircle className="spin" size={16} /> : <Download size={16} />}
            {t("tools.prepareDownload")}
            <ArrowRight size={16} />
          </Button>
        </div>

        <aside className="tool-aside">
          <Panel className="tool-side-card">
            <div className="side-card-icon"><ShieldCheck size={19} /></div>
            <strong>{t("tools.private")}</strong>
            <p>{t("tools.videoPrivacy")}</p>
            <div className="security-points">
              <span><ShieldCheck size={14} /> {t("tools.authorizedOnly")}</span>
              <span><Download size={14} /> {t("tools.secureTransfer")}</span>
              <span><CircleAlert size={14} /> {t("tools.clearPricing")}</span>
            </div>
          </Panel>
          <Panel className="tool-side-card">
            <div className="side-card-icon side-card-muted"><Clock3 size={18} /></div>
            <strong>{t("tools.howItWorks")}</strong>
            <ol className="steps-list">
              <li><span>1</span><div><b>{t("tools.pasteLink")}</b><small>{t("tools.supportedUrl")}</small></div></li>
              <li><span>2</span><div><b>{t("tools.chooseOptions")}</b><small>{t("tools.chooseFormatOperation")}</small></div></li>
              <li><span>3</span><div><b>{t("tools.getResult")}</b><small>{t("tools.fileReady")}</small></div></li>
            </ol>
          </Panel>
          <div className="tool-help">
            <ShieldCheck size={15} /> {t("tools.authorizedOnly")}
            <Link href="/account/settings">{t("tools.learnMore")} <ArrowRight size={12} /></Link>
          </div>
        </aside>
      </div>
    </div>
  );
}
