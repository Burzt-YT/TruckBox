# TruckBox

A virtual button box for truck sim players. A mobile app sends button
presses over WiFi to a small PC companion app, which translates them into
keyboard input for the game.

## PC app

**Windows:** double-click `pc-app/run.bat`.

**macOS/Linux:** run `pc-app/run.sh` (or `python3 pc-app/run.py`).

The first time you run it, you'll be asked to choose:

1. **Install on this system's Python** - quick, uses `pip install --user`
2. **Create a dedicated virtual environment** - recommended, keeps
   TruckBox's dependencies isolated in `pc-app/.venv`

Your choice is remembered (`pc-app/.truckbox_setup.json`) so future runs
skip straight to launching the app. Delete that file (or `pc-app/.venv`) to
be asked again.

Requires Python 3.10+.

## Mobile app

Just install the app via the apk file, then run the pc-app program, a qr code will appear that you can scan within the app to connect them
