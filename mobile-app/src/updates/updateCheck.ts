import { Directory, File, Paths } from "expo-file-system";
import * as Sharing from "expo-sharing";

const GITHUB_OWNER = "Burzt-YT";
const GITHUB_REPO = "TruckBox";
const RELEASES_API_URL = `https://api.github.com/repos/${GITHUB_OWNER}/${GITHUB_REPO}/releases/latest`;
const RELEASE_PAGE_URL = `https://github.com/${GITHUB_OWNER}/${GITHUB_REPO}/releases/latest`;

const DOWNLOAD_DIR_NAME = "truckbox_updates";

export interface ParsedVersion {
  major: number;
  minor: number;
  patch: number;
}

export interface UpdateCheckResult {
  updateAvailable: boolean;
  latestTag: string;
  releaseNotes: string;
  releaseUrl: string;
  apkDownloadUrl?: string;
}

export class UpdateCheckError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "UpdateCheckError";
  }
}

export function parseVersion(raw: string): ParsedVersion {
  const stripped = raw.trim().replace(/^v/i, "");
  const match = stripped.match(/^(\d+)\.(\d+)\.(\d+)/);
  if (!match) {
    throw new UpdateCheckError(`"${raw}" doesn't look like a semver tag (expected vMAJOR.MINOR.PATCH).`);
  }
  return {
    major: parseInt(match[1], 10),
    minor: parseInt(match[2], 10),
    patch: parseInt(match[3], 10),
  };
}

export function isNewerVersion(a: ParsedVersion, b: ParsedVersion): boolean {
  if (a.major !== b.major) return a.major > b.major;
  if (a.minor !== b.minor) return a.minor > b.minor;
  return a.patch > b.patch;
}

interface GitHubReleaseAsset {
  name: string;
  browser_download_url: string;
}

interface GitHubReleaseResponse {
  tag_name: string;
  html_url: string;
  body: string | null;
  assets: GitHubReleaseAsset[];
  draft: boolean;
  prerelease: boolean;
}

export async function checkForUpdate(currentVersion: string): Promise<UpdateCheckResult> {
  let response: Response;
  try {
    response = await fetch(RELEASES_API_URL, {
      headers: { Accept: "application/vnd.github+json" },
    });
  } catch (err) {
    throw new UpdateCheckError("Couldn't reach GitHub. Check your internet connection and try again.");
  }

  if (response.status === 404) {
    throw new UpdateCheckError("No releases have been published yet for this app.");
  }
  if (!response.ok) {
    throw new UpdateCheckError(`GitHub returned an error (${response.status}). Try again in a moment.`);
  }

  let data: GitHubReleaseResponse;
  try {
    data = await response.json();
  } catch {
    throw new UpdateCheckError("GitHub's response wasn't in the format expected.");
  }

  if (data.draft || data.prerelease) {
    throw new UpdateCheckError("The latest release isn't published yet.");
  }

  const latestVersion = parseVersion(data.tag_name);
  const current = parseVersion(currentVersion);
  const apkAsset = data.assets.find((asset) => asset.name.toLowerCase().endsWith(".apk"));

  return {
    updateAvailable: isNewerVersion(latestVersion, current),
    latestTag: data.tag_name,
    releaseNotes: data.body ?? "",
    releaseUrl: data.html_url || RELEASE_PAGE_URL,
    apkDownloadUrl: apkAsset?.browser_download_url,
  };
}

function getDownloadDirectory(): Directory {
  const dir = new Directory(Paths.cache, DOWNLOAD_DIR_NAME);
  if (!dir.exists) {
    dir.create({ intermediates: true });
  }
  return dir;
}

export type DownloadProgressListener = (fractionComplete: number) => void;

export async function downloadApk(url: string, onProgress?: DownloadProgressListener): Promise<string> {
  const dir = getDownloadDirectory();
  const destination = new File(dir, "truckbox_update.apk");

  if (destination.exists) {
    destination.delete();
  }

  try {
    const task = File.createDownloadTask(url, destination, {
      onProgress: ({ bytesWritten, totalBytes }) => {
        if (onProgress && totalBytes > 0) {
          onProgress(Math.min(1, bytesWritten / totalBytes));
        }
      },
    });
    const file = await task.downloadAsync();
    return file.uri;
  } catch {
    throw new UpdateCheckError("The download failed. Check your connection and try again.");
  }
}

export async function promptInstall(localApkUri: string): Promise<void> {
  const available = await Sharing.isAvailableAsync();
  if (!available) {
    throw new UpdateCheckError(
      "Installing isn't available on this device. Download the APK from the GitHub release page instead."
    );
  }

  try {
    await Sharing.shareAsync(localApkUri, {
      mimeType: "application/vnd.android.package-archive",
      dialogTitle: "Install TruckBox update",
    });
  } catch {
    throw new UpdateCheckError("Couldn't open the installer. Try again, or download the APK from GitHub instead.");
  }
}

export function clearDownloadedApk(): void {
  try {
    const dir = getDownloadDirectory();
    const file = new File(dir, "truckbox_update.apk");
    if (file.exists) {
      file.delete();
    }
  } catch {}
}
