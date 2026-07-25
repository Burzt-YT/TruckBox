import { useCallback, useEffect, useState } from "react";
import { Platform } from "react-native";
import * as Application from "expo-application";

import {
  checkForUpdate,
  clearDownloadedApk,
  downloadApk,
  promptInstall,
  UpdateCheckError,
  UpdateCheckResult,
} from "./updateCheck";

export type UpdatePhase =
  | "idle"
  | "checking"
  | "available"
  | "downloading"
  | "downloaded"
  | "error";

export interface UpdateState {
  phase: UpdatePhase;
  result: UpdateCheckResult | null;
  downloadProgress?: number;
  localApkUri?: string;
  errorMessage?: string;
}

const INITIAL_STATE: UpdateState = { phase: "idle", result: null };

export function useUpdateChecker() {
  const [state, setState] = useState<UpdateState>(INITIAL_STATE);

  const check = useCallback(async () => {
    setState({ phase: "checking", result: null });
    try {
      const currentVersion = Application.nativeApplicationVersion;
      if (!currentVersion) {
        throw new UpdateCheckError("Couldn't determine the current app version.");
      }
      const result = await checkForUpdate(currentVersion);
      setState({
        phase: result.updateAvailable ? "available" : "idle",
        result,
      });
    } catch (err) {
      const message = err instanceof UpdateCheckError ? err.message : "Couldn't check for updates.";
      setState({ phase: "error", result: null, errorMessage: message });
    }
  }, []);

  useEffect(() => {
    check();
  }, [check]);

  const download = useCallback(async () => {
    const apkUrl = state.result?.apkDownloadUrl;
    if (!apkUrl || Platform.OS !== "android") return;

    setState((current) => ({ ...current, phase: "downloading", downloadProgress: 0 }));
    try {
      const localUri = await downloadApk(apkUrl, (fraction) => {
        setState((current) => ({ ...current, downloadProgress: fraction }));
      });
      setState((current) => ({ ...current, phase: "downloaded", downloadProgress: 1, localApkUri: localUri }));
    } catch (err) {
      const message = err instanceof UpdateCheckError ? err.message : "The download failed.";
      setState((current) => ({ ...current, phase: "error", errorMessage: message }));
    }
  }, [state.result]);

  const install = useCallback(async () => {
    if (!state.localApkUri) return;
    try {
      await promptInstall(state.localApkUri);
    } catch (err) {
      const message = err instanceof UpdateCheckError ? err.message : "Couldn't open the installer.";
      setState((current) => ({ ...current, phase: "error", errorMessage: message }));
    }
  }, [state.localApkUri]);

  const dismiss = useCallback(() => {
    setState(INITIAL_STATE);
    clearDownloadedApk();
  }, []);

  return {
    ...state,
    checkForUpdate: check,
    download,
    install,
    dismiss,
  };
}
