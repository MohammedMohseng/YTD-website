"use client";

import Link from "next/link";
import { useRef, useState, type FormEvent } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CircleAlert,
  Clock3,
  FileText,
  Link2,
  LockKeyhole,
  ShieldCheck,
  Sparkles,
  Upload,
  Video,
  X,
} from "lucide-react";
import { Button, Panel, StatusBadge } from "@/src/components/ui";
import { useLanguage } from "@/src/components/language-provider";

type ToolKind = "pdf" | "video";

export function ServiceWorkspace({ kind }: { kind: ToolKind }) {
  const isPdf = kind === "pdf";
  const { t } = useLanguage();
  const fileInput = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [operation, setOperation] = useState(
    isPdf ? "Compress & optimize" : "1080p MP4",
  );
  const [url, setUrl] = useState("");
  const [linkMessage, setLinkMessage] = useState("");
  const [feedback, setFeedback] = useState("");
  const [urlError, setUrlError] = useState("");

  function selectPdf(selected: File | undefined) {
    if (!selected) return;
    if (
      selected.type !== "application/pdf" &&
      !selected.name.toLowerCase().endsWith(".pdf")
    ) {
      setFile(null);
      setFeedback(t("service.invalidPdf"));
      return;
    }
    setFile(selected);
    setFeedback("");
  }

  function submitUrl(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setUrlError("");
    try {
      const parsed = new URL(url);
      if (!["http:", "https:"].includes(parsed.protocol)) throw new Error();
      setLinkMessage(
        t("service.goodLink"),
      );
    } catch {
      setUrlError(t("service.invalidLink"));
      setLinkMessage("");
    }
  }

  const operationTranslations: Record<string, { label: string; hint: string }> = {
    "Compress & optimize": { label: "tools.compressOptimize", hint: "tools.compressHint" },
    "Merge & reorder pages": { label: "tools.mergePages", hint: "tools.mergeHint" },
    "OCR searchable text": { label: "tools.ocr", hint: "tools.ocrHint" },
    "Watermark & protect": { label: "tools.watermark", hint: "tools.watermarkHint" },
    "4K MP4": { label: "4K MP4", hint: "tools.originalQuality" },
    "1080p MP4": { label: "1080p MP4", hint: "tools.balancedQuality" },
    "720p MP4": { label: "720p MP4", hint: "tools.smallerFile" },
    "Audio only · MP3": { label: "tools.audioOnly", hint: "tools.audioBitrate" },
  };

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
            <span className={isPdf ? "tool-pdf-dot" : "tool-video-dot"}>
              {isPdf ? <FileText size={14} /> : <Video size={14} />}
            </span>
            {isPdf ? t("tools.pdfCategory") : t("tools.videoCategory")}{" "}
            <span className="dot-separator">·</span>
            <span>{isPdf ? "15" : "20"} {t("tools.perJob")}</span>
          </div>
          <h1>{isPdf ? t("tools.pdfTitle") : t("tools.videoTitle")}</h1>
          <p>
            {isPdf
              ? t("tools.pdfDescription")
              : t("tools.videoDescription")}
          </p>
        </div>
        <div className="tool-credits">
          <Sparkles size={16} />
          <strong>1,250</strong> pts
        </div>
      </div>
      <div className="tool-layout">
        <div className="tool-main-column">
          {isPdf ? (
            <Panel className="upload-panel">
              <div
                className={`upload-dropzone ${file ? "upload-has-file" : ""}`}
                onClick={() => fileInput.current?.click()}
                onDragOver={(event) => event.preventDefault()}
                onDrop={(event) => {
                  event.preventDefault();
                  selectPdf(event.dataTransfer.files[0]);
                }}
              >
                <input
                  ref={fileInput}
                  type="file"
                  accept="application/pdf,.pdf"
                  hidden
                  onChange={(event) => selectPdf(event.target.files?.[0])}
                />
                <span className="upload-icon">
                  <Upload size={20} />
                </span>
                <strong>{file ? file.name : t("tools.dropPdf")}</strong>
                <p>
                  {file
                    ? `${(file.size / (1024 * 1024)).toFixed(1)} MB · Ready to configure`
                    : t("tools.browseDevice")}
                </p>
                <small>{t("tools.pdfLimit")}</small>
                {file && (
                  <button
                    className="remove-file"
                    onClick={(event) => {
                      event.stopPropagation();
                      setFile(null);
                    }}
                    aria-label={t("tools.removeFile")}
                  >
                    <X size={15} />
                  </button>
                )}
              </div>
            </Panel>
          ) : (
            <Panel className="url-panel">
              <label className="tool-field-label" htmlFor="video-url">
                {t("tools.videoSource")}
              </label>
              <form className="video-url-form" onSubmit={submitUrl}>
                <span>
                  <Link2 size={18} />
                </span>
                <input
                  id="video-url"
                  type="url"
                  placeholder={t("tools.pasteVideoLink")}
                  value={url}
                  onChange={(event) => {
                    setUrl(event.target.value);
                    setUrlError("");
                    setLinkMessage("");
                  }}
                />
                <Button type="submit">
                  {t("tools.fetchInfo")} <ArrowRight size={15} />
                </Button>
              </form>
              {urlError && (
                <p className="form-error">
                  <CircleAlert size={14} />
                  {urlError}
                </p>
              )}
              <div className="supported-note">
                <ShieldCheck size={15} /> {t("tools.authorizedOnly")}
              </div>
              {linkMessage && (
                <div className="info-note">
                  <CircleAlert size={15} />
                  {linkMessage}
                </div>
              )}
            </Panel>
          )}
          <Panel className="operation-panel">
            <div className="tool-panel-heading">
              <span>
                <strong>
                  {isPdf ? t("tools.choosePdfAction") : t("tools.chooseVideoFormat")}
                </strong>
                <small>
                  {isPdf
                    ? t("tools.choosePdfHint")
                    : t("tools.chooseVideoHint")}
                </small>
              </span>
              {isPdf && <StatusBadge tone="neutral">15 pts / job</StatusBadge>}
            </div>
            <div className="operation-options">
              {(isPdf
                ? [
                    [
                      "Compress & optimize",
                      "Reduce file size while preserving clarity",
                    ],
                    [
                      "Merge & reorder pages",
                      "Combine files and arrange pages",
                    ],
                    ["OCR searchable text", "Extract text from scanned pages"],
                    ["Watermark & protect", "Add a password or stamp overlay"],
                  ]
                : [
                    ["4K MP4", "H.264 · Original quality"],
                    ["1080p MP4", "H.264 · Balanced"],
                    ["720p MP4", "H.264 · Smaller file"],
                    ["Audio only · MP3", "320 kbps · Audio"],
                  ]
              ).map(([label, hint]) => (
                <button
                  className={`operation-option ${operation === label ? "operation-selected" : ""}`}
                  onClick={() => setOperation(label)}
                  key={label}
                >
                  <span className="operation-radio">
                    {operation === label && <i />}
                  </span>
                  <span>
                    <strong>{t(operationTranslations[label]?.label ?? label)}</strong>
                    <small>{t(operationTranslations[label]?.hint ?? hint)}</small>
                  </span>
                  <span className="operation-points">
                    {isPdf ? "15 pts" : "20 pts"}
                  </span>
                </button>
              ))}
            </div>
          </Panel>
          <Panel className="processing-panel">
            <div className="tool-panel-heading">
              <span>
                <strong>{t("tools.processing")}</strong>
                <small>{t("tools.jobsAppear")}</small>
              </span>
              <span className="status-live">
                <i /> {t("tools.ready")}
              </span>
            </div>
            <div className="processing-empty">
              <span className="processing-empty-icon">
                {isPdf ? <FileText size={20} /> : <Video size={20} />}
              </span>
              <strong>{t("tools.noJobs")}</strong>
              <p>
                {file || url
                  ? t("tools.selectionReady")
                  : t("tools.finishedFiles")}
              </p>
            </div>
          </Panel>
          <Button
            className="tool-submit-button"
            onClick={() =>
              setFeedback(
                (isPdf ? file : url)
                  ? t("tools.processingNotConnected")
                  : isPdf
                    ? t("service.invalidPdf")
                    : t("tools.enterVideo"),
              )
            }
          >
            {isPdf ? t("tools.continuePdf") : t("tools.prepareDownload")}{" "}
            <ArrowRight size={16} />
          </Button>
          {feedback && (
            <div className="info-note tool-feedback">
              <CircleAlert size={15} />
              {feedback}
            </div>
          )}
        </div>
        <aside className="tool-aside">
          <Panel className="tool-side-card">
            <div className="side-card-icon">
              <ShieldCheck size={19} />
            </div>
            <strong>{t("tools.private")}</strong>
            <p>
              {isPdf
                ? t("tools.pdfPrivacy")
                : t("tools.videoPrivacy")}
            </p>
            <div className="security-points">
              <span>
                <Check size={14} /> {t("tools.secureTransfer")}
              </span>
              <span>
                <Check size={14} /> {t("tools.noSharing")}
              </span>
              <span>
                <Check size={14} /> {t("tools.clearPricing")}
              </span>
            </div>
          </Panel>
          <Panel className="tool-side-card">
            <div className="side-card-icon side-card-muted">
              <Clock3 size={18} />
            </div>
            <strong>{t("tools.howItWorks")}</strong>
            <ol className="steps-list">
              <li>
                <span>1</span>
                <div>
                  <b>{isPdf ? t("tools.addFile") : t("tools.pasteLink")}</b>
                  <small>
                    {isPdf
                      ? t("tools.chooseFile")
                      : t("tools.supportedUrl")}
                  </small>
                </div>
              </li>
              <li>
                <span>2</span>
                <div>
                  <b>{t("tools.chooseOptions")}</b>
                  <small>{t("tools.chooseFormatOperation")}</small>
                </div>
              </li>
              <li>
                <span>3</span>
                <div>
                  <b>{t("tools.getResult")}</b>
                  <small>{t("tools.fileReady")}</small>
                </div>
              </li>
            </ol>
          </Panel>
          <div className="tool-help">
            <LockKeyhole size={15} /> {t("tools.yourFiles")}{" "}
            <Link href="/account/settings">
              {t("tools.learnMore")} <ArrowRight size={12} />
            </Link>
          </div>
        </aside>
      </div>
    </div>
  );
}
