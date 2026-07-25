import logging
import sys

from PySide6.QtWidgets import QApplication

from ui.main_window import MainWindow

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(name)s] %(levelname)s: %(message)s",
)
logging.getLogger("websockets").setLevel(logging.WARNING)

def main():
    app = QApplication(sys.argv)
    app.setApplicationName("TruckBox")

    window = MainWindow()
    window.show()

    sys.exit(app.exec())

if __name__ == "__main__":
    main()
