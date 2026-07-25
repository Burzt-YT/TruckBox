import json
import logging
import re
import threading
import urllib.error
import urllib.request
from dataclasses import dataclass

from PySide6.QtCore import QObject, Signal

from _version import __version__

logger = logging.getLogger("truckbox.update")

GITHUB_OWNER = "Burzt-YT"
GITHUB_REPO = "TruckBox"
GITHUB_API_URL = f"https://api.github.com/repos/{GITHUB_OWNER}/{GITHUB_REPO}/releases/latest"
RELEASE_PAGE_URL = f"https://github.com/{GITHUB_OWNER}/{GITHUB_REPO}/releases/latest"

REQUEST_HEADERS = {
    "User-Agent": "TruckBox-PC-App",
    "Accept": "application/vnd.github+json",
}
REQUEST_TIMEOUT_SECONDS = 8

@dataclass
class UpdateCheckResult:
    latest_tag: str
    release_url: str
    update_available: bool

def _parse_version(tag: str) -> tuple[int, ...] | None:
    match = re.search(r"(\d+(?:\.\d+)*)", tag)
    if not match:
        return None
    try:
        return tuple(int(part) for part in match.group(1).split("."))
    except ValueError:
        return None

def _is_newer(latest: str, current: str) -> bool:
    latest_parsed = _parse_version(latest)
    current_parsed = _parse_version(current)
    if latest_parsed is None or current_parsed is None:
        return False

    length = max(len(latest_parsed), len(current_parsed))
    latest_padded = latest_parsed + (0,) * (length - len(latest_parsed))
    current_padded = current_parsed + (0,) * (length - len(current_parsed))
    return latest_padded > current_padded

class UpdateChecker(QObject):

    check_started = Signal()
    check_succeeded = Signal(object)
    check_failed = Signal(str)

    def check_for_update_async(self) -> None:
        self.check_started.emit()
        thread = threading.Thread(target=self._check, daemon=True)
        thread.start()

    def _check(self) -> None:
        try:
            request = urllib.request.Request(GITHUB_API_URL, headers=REQUEST_HEADERS)
            with urllib.request.urlopen(request, timeout=REQUEST_TIMEOUT_SECONDS) as response:
                data = json.loads(response.read().decode("utf-8"))
        except urllib.error.HTTPError as e:
            if e.code == 404:
                logger.info("No GitHub releases found for %s/%s", GITHUB_OWNER, GITHUB_REPO)
                self.check_failed.emit("No releases found.")
            else:
                logger.warning("GitHub update check failed: HTTP %s", e.code)
                self.check_failed.emit(f"Couldn't check for updates (HTTP {e.code}).")
            return
        except (urllib.error.URLError, TimeoutError) as e:
            logger.warning("GitHub update check failed: %s", e)
            self.check_failed.emit("Couldn't reach GitHub - check your internet connection.")
            return
        except (json.JSONDecodeError, KeyError) as e:
            logger.warning("GitHub update check returned unexpected data: %s", e)
            self.check_failed.emit("Couldn't check for updates (unexpected response).")
            return

        latest_tag = data.get("tag_name")
        release_url = data.get("html_url", RELEASE_PAGE_URL)
        if not latest_tag:
            self.check_failed.emit("Couldn't check for updates (no version tag on release).")
            return

        result = UpdateCheckResult(
            latest_tag=latest_tag,
            release_url=release_url,
            update_available=_is_newer(latest_tag, __version__),
        )
        self.check_succeeded.emit(result)
