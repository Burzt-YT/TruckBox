import json
import os
import subprocess
import sys
import venv

PC_APP_DIR = os.path.dirname(os.path.abspath(__file__))
VENV_DIR = os.path.join(PC_APP_DIR, ".venv")
SETUP_MARKER = os.path.join(PC_APP_DIR, ".truckbox_setup.json")
REQUIREMENTS_FILE = os.path.join(PC_APP_DIR, "requirements.txt")

def venv_python_path() -> str:
    if os.name == "nt":
        return os.path.join(VENV_DIR, "Scripts", "python.exe")
    return os.path.join(VENV_DIR, "bin", "python")

def read_setup_marker() -> dict | None:
    if not os.path.exists(SETUP_MARKER):
        return None
    try:
        with open(SETUP_MARKER, "r") as f:
            return json.load(f)
    except (json.JSONDecodeError, OSError):
        return None

def write_setup_marker(mode: str) -> None:
    with open(SETUP_MARKER, "w") as f:
        json.dump({"mode": mode}, f)

def prompt_setup_mode() -> str:
    print("=" * 50)
    print("TruckBox PC - first-time setup")
    print("=" * 50)
    print()
    print("How would you like to install the required packages?")
    print()
    print("  1) Install on this system's Python (quick, affects your")
    print("     global/user Python packages)")
    print("  2) Create a dedicated virtual environment just for TruckBox")
    print("     (recommended - keeps things isolated, slightly slower")
    print("     first run)")
    print()

    while True:
        choice = input("Enter 1 or 2: ").strip()
        if choice == "1":
            return "system"
        if choice == "2":
            return "venv"
        print("Please enter 1 or 2.")

def install_system() -> str:
    print("\nInstalling dependencies into your system Python...\n")
    subprocess.check_call([
        sys.executable, "-m", "pip", "install", "--user", "-r", REQUIREMENTS_FILE,
    ])
    return sys.executable

def install_venv() -> str:
    if not os.path.exists(VENV_DIR):
        print(f"\nCreating virtual environment at {VENV_DIR} ...\n")
        venv.EnvBuilder(with_pip=True).create(VENV_DIR)

    venv_python = venv_python_path()
    print("\nInstalling dependencies into the virtual environment...\n")
    subprocess.check_call([
        venv_python, "-m", "pip", "install", "--upgrade", "pip",
    ])
    subprocess.check_call([
        venv_python, "-m", "pip", "install", "-r", REQUIREMENTS_FILE,
    ])
    return venv_python

_CHECK_SCRIPT = r"""
import re
import sys
from importlib import metadata

req_file = sys.argv[1]
missing = []

def parse_spec(line):
    m = re.match(r"^([A-Za-z0-9_.\-]+)\s*(>=|==|~=)?\s*([0-9][0-9A-Za-z.\-]*)?$", line)
    if not m:
        return None
    return m.group(1), m.group(2), m.group(3)

def version_tuple(v):
    return tuple(int(p) if p.isdigit() else 0 for p in re.split(r"[.\-]", v))

with open(req_file) as f:
    for raw in f:
        line = raw.strip()
        if not line or line.startswith("#"):
            continue
        parsed = parse_spec(line)
        if not parsed:
            continue
        name, op, required_version = parsed
        try:
            installed_version = metadata.version(name)
        except metadata.PackageNotFoundError:
            missing.append(line)
            continue

        if op and required_version:
            installed_t = version_tuple(installed_version)
            required_t = version_tuple(required_version)
            ok = (
                installed_t >= required_t if op in (">=", "~=") else
                installed_t == required_t
            )
            if not ok:
                missing.append(line)

if missing:
    print("\n".join(missing))
    sys.exit(1)
sys.exit(0)
"""

def find_missing_or_outdated(python_exe: str) -> list[str]:
    result = subprocess.run(
        [python_exe, "-c", _CHECK_SCRIPT, REQUIREMENTS_FILE],
        capture_output=True, text=True,
    )
    if result.returncode == 0:
        return []
    return [line for line in result.stdout.splitlines() if line.strip()]

def install_requirements(python_exe: str, mode: str) -> None:
    args = [python_exe, "-m", "pip", "install"]
    if mode == "system":
        args.append("--user")
    args += ["-r", REQUIREMENTS_FILE]
    subprocess.check_call(args)

def ensure_requirements_satisfied(python_exe: str, mode: str) -> None:
    missing = find_missing_or_outdated(python_exe)
    if not missing:
        return

    print("Some dependencies are missing or out of date:")
    for line in missing:
        print(f"  - {line}")
    print("Installing/updating now...\n")
    install_requirements(python_exe, mode)
    print("\nDependencies are up to date.\n")

def relaunch_with(python_exe: str) -> None:
    main_py = os.path.join(PC_APP_DIR, "main.py")
    subprocess.check_call([python_exe, main_py])

def main() -> None:
    setup = read_setup_marker()

    if setup is None:
        mode = prompt_setup_mode()
        if mode == "system":
            python_exe = install_system()
        else:
            python_exe = install_venv()
        write_setup_marker(mode)
        print("\nSetup complete.\n")
    else:
        mode = setup.get("mode", "system")
        python_exe = venv_python_path() if mode == "venv" else sys.executable
        if mode == "venv" and not os.path.exists(python_exe):
            print("Virtual environment missing, recreating it...")
            python_exe = install_venv()
        else:
            ensure_requirements_satisfied(python_exe, mode)

    relaunch_with(python_exe)

if __name__ == "__main__":
    try:
        main()
    except subprocess.CalledProcessError as e:
        print(f"\nSetup failed: {e}")
        try:
            input("Press Enter to exit...")
        except EOFError:
            pass
        sys.exit(1)
    except KeyboardInterrupt:
        sys.exit(0)
