import asyncio
import logging
import threading

from PySide6.QtCore import QObject, Signal, Qt, QUrl
from PySide6.QtGui import QDesktopServices
from PySide6.QtWidgets import (
    QWidget, QVBoxLayout, QHBoxLayout, QLabel, QPushButton, QFrame,
)

from network_info import get_local_ip
from server import TruckBoxServer
from ui.qr_widget import QRCodeLabel
from update_checker import UpdateChecker, UpdateCheckResult
from _version import __version__

logger = logging.getLogger("truckbox.ui")

class ServerBridge(QObject):
    client_changed = Signal(bool, str)

class MainWindow(QWidget):
    def __init__(self):
        super().__init__()
        self.setWindowTitle(f"TruckBox v{__version__}")
        self.setMinimumSize(360, 520)

        self._bridge = ServerBridge()
        self._bridge.client_changed.connect(self._on_client_changed)

        self._server: TruckBoxServer | None = None
        self._asyncio_loop: asyncio.AbstractEventLoop | None = None
        self._asyncio_thread: threading.Thread | None = None

        self._update_checker = UpdateChecker()
        self._update_checker.check_succeeded.connect(self._on_update_check_succeeded)
        self._update_checker.check_failed.connect(self._on_update_check_failed)

        self._build_ui()
        self._start_server()
        self._update_checker.check_for_update_async()

    def _build_ui(self):
        layout = QVBoxLayout(self)
        layout.setSpacing(16)
        layout.setContentsMargins(24, 24, 24, 24)

        title = QLabel("TruckBox")
        title.setStyleSheet("font-size: 22px; font-weight: 600;")
        layout.addWidget(title)

        self.status_label = QLabel("Starting server...")
        self.status_label.setStyleSheet("font-size: 13px; color: #888;")
        layout.addWidget(self.status_label)

        divider = QFrame()
        divider.setFrameShape(QFrame.Shape.HLine)
        divider.setStyleSheet("color: #333;")
        layout.addWidget(divider)

        self.update_banner = QFrame()
        self.update_banner.setStyleSheet(
            "background-color: #1e2530; border: 1px solid #e0a030; border-radius: 8px;"
        )
        update_banner_layout = QHBoxLayout(self.update_banner)
        update_banner_layout.setContentsMargins(12, 8, 12, 8)

        update_text_layout = QVBoxLayout()
        self.update_title_label = QLabel("")
        self.update_title_label.setStyleSheet("font-size: 13px; font-weight: 600; color: #f2f2f2;")
        update_text_layout.addWidget(self.update_title_label)
        update_banner_layout.addLayout(update_text_layout)

        update_banner_layout.addStretch()

        view_release_btn = QPushButton("View release")
        view_release_btn.setFlat(True)
        view_release_btn.setStyleSheet("color: #e0a030; font-weight: 600;")
        view_release_btn.clicked.connect(self._open_release_page)
        update_banner_layout.addWidget(view_release_btn)

        dismiss_btn = QPushButton("Dismiss")
        dismiss_btn.setFlat(True)
        dismiss_btn.setStyleSheet("color: #666666;")
        dismiss_btn.clicked.connect(lambda: self.update_banner.hide())
        update_banner_layout.addWidget(dismiss_btn)

        self.update_banner.hide()
        layout.addWidget(self.update_banner)

        self.pairing_panel = QWidget()
        pairing_layout = QVBoxLayout(self.pairing_panel)
        pairing_layout.setContentsMargins(0, 0, 0, 0)
        pairing_layout.setSpacing(16)

        scan_label = QLabel("Scan this code in the TruckBox app to connect:")
        scan_label.setWordWrap(True)
        pairing_layout.addWidget(scan_label)

        self.qr_label = QRCodeLabel()
        pairing_layout.addWidget(self.qr_label, alignment=Qt.AlignmentFlag.AlignCenter)

        self.connection_info_label = QLabel("")
        self.connection_info_label.setStyleSheet("font-size: 12px; color: #888;")
        self.connection_info_label.setAlignment(Qt.AlignmentFlag.AlignCenter)
        self.connection_info_label.setWordWrap(True)
        pairing_layout.addWidget(self.connection_info_label)

        self.token_label = QLabel("")
        self.token_label.setStyleSheet("font-size: 12px; color: #888;")
        self.token_label.setAlignment(Qt.AlignmentFlag.AlignCenter)
        pairing_layout.addWidget(self.token_label)

        self.regenerate_btn = QPushButton("Generate new pairing code")
        self.regenerate_btn.clicked.connect(self._regenerate_token)
        pairing_layout.addWidget(self.regenerate_btn)

        layout.addWidget(self.pairing_panel)

        self.connected_panel = QFrame()
        self.connected_panel.setStyleSheet(
            "background-color: #1e2530; border: 1px solid #3ecf6e; border-radius: 8px;"
        )
        connected_layout = QVBoxLayout(self.connected_panel)
        connected_layout.setContentsMargins(16, 16, 16, 16)
        connected_layout.setSpacing(6)

        connected_icon_label = QLabel("Device connected")
        connected_icon_label.setStyleSheet("font-size: 15px; font-weight: 700; color: #3ecf6e;")
        connected_icon_label.setAlignment(Qt.AlignmentFlag.AlignCenter)
        connected_layout.addWidget(connected_icon_label)

        self.connected_device_label = QLabel("")
        self.connected_device_label.setStyleSheet("font-size: 13px; color: #ccc;")
        self.connected_device_label.setAlignment(Qt.AlignmentFlag.AlignCenter)
        connected_layout.addWidget(self.connected_device_label)

        disconnect_hint = QLabel("The pairing code is hidden while a device is connected.")
        disconnect_hint.setStyleSheet("font-size: 11px; color: #888;")
        disconnect_hint.setAlignment(Qt.AlignmentFlag.AlignCenter)
        disconnect_hint.setWordWrap(True)
        connected_layout.addWidget(disconnect_hint)

        self.connected_panel.hide()
        layout.addWidget(self.connected_panel)

        layout.addStretch()

        self.device_status_label = QLabel("No device connected")
        self.device_status_label.setStyleSheet("font-size: 13px; font-weight: 500;")
        layout.addWidget(self.device_status_label)

    def _start_server(self):
        self._asyncio_thread = threading.Thread(target=self._run_asyncio_loop, daemon=True)
        self._asyncio_thread.start()

    def _run_asyncio_loop(self):
        self._asyncio_loop = asyncio.new_event_loop()
        asyncio.set_event_loop(self._asyncio_loop)

        self._server = TruckBoxServer(
            on_client_change=lambda connected, name: self._bridge.client_changed.emit(connected, name)
        )

        self._asyncio_loop.run_until_complete(self._server.start())
        self._asyncio_loop.call_soon(self._update_pairing_display)
        self._asyncio_loop.run_forever()

    def _update_pairing_display(self):
        ip = get_local_ip()
        port = self._server.port
        token = self._server.token
        uri = f"truckbox://{ip}:{port}?token={token}"

        self.qr_label.set_pairing_uri(uri)
        self.connection_info_label.setText(f"{ip}:{port}")
        self.token_label.setText(f"Code: {token}")
        self.status_label.setText("Server running - waiting for connection")

    def _regenerate_token(self):
        if not self._server or not self._asyncio_loop:
            return
        if self.connected_panel.isVisible():
            return
        self._server.regenerate_token()
        self._asyncio_loop.call_soon_threadsafe(self._update_pairing_display)

    def _on_client_changed(self, connected: bool, device_name: str):
        if connected:
            self.device_status_label.setText(f"Connected: {device_name}")
            self.status_label.setText("Device connected")
            self.connected_device_label.setText(device_name)
            self.pairing_panel.hide()
            self.connected_panel.show()
        else:
            self.device_status_label.setText("No device connected")
            self.status_label.setText("Server running - waiting for connection")
            self.connected_panel.hide()
            self.pairing_panel.show()

    def _on_update_check_succeeded(self, result: UpdateCheckResult):
        self._latest_release_url = result.release_url
        if result.update_available:
            self.update_title_label.setText(f"Update available - {result.latest_tag} (you have {__version__})")
            self.update_banner.show()
        else:
            logger.info("TruckBox PC is up to date (%s)", __version__)

    def _on_update_check_failed(self, message: str):
        logger.info("Update check failed: %s", message)

    def _open_release_page(self):
        url = getattr(self, "_latest_release_url", None)
        if url:
            QDesktopServices.openUrl(QUrl(url))

    def closeEvent(self, event):
        if self._server and self._asyncio_loop:
            future = asyncio.run_coroutine_threadsafe(self._server.stop(), self._asyncio_loop)
            try:
                future.result(timeout=2)
            except Exception:
                pass
            self._asyncio_loop.call_soon_threadsafe(self._asyncio_loop.stop)
        event.accept()
