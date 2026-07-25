#!/usr/bin/env bash
set -e
cd "$(dirname "$0")"

if ! command -v python3 &> /dev/null; then
    echo "python3 was not found on this system."
    echo "Please install Python 3.10 or newer, then re-run this script."
    exit 1
fi

python3 run.py
