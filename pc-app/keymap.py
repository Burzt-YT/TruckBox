KEY_MAP = {
    **{c: c for c in "abcdefghijklmnopqrstuvwxyz"},
    **{str(n): str(n) for n in range(10)},

    **{f"f{n}": f"f{n}" for n in range(1, 13)},

    "left_shift": "shiftleft",
    "right_shift": "shiftright",
    "left_ctrl": "ctrlleft",
    "right_ctrl": "ctrlright",
    "left_alt": "altleft",
    "right_alt": "altright",

    "space": "space",
    "enter": "enter",
    "tab": "tab",
    "escape": "esc",
    "backspace": "backspace",

    "up": "up",
    "down": "down",
    "left": "left",
    "right": "right",

    "page_up": "pageup",
    "page_down": "pagedown",
    "home": "home",
    "end": "end",
    "insert": "insert",
    "delete": "delete",

    "minus": "-",
    "equals": "=",
    "comma": ",",
    "period": ".",
    "semicolon": ";",
    "quote": "'",
    "slash": "/",
    "backslash": "\\",
    "bracket_left": "[",
    "bracket_right": "]",
}

def resolve_key(protocol_key: str) -> str:
    try:
        return KEY_MAP[protocol_key.lower()]
    except KeyError:
        raise KeyError(f"Unknown key name in layout/protocol: '{protocol_key}'")

def resolve_combo(key_string: str) -> list[str]:
    parts = key_string.split("+")
    return [resolve_key(part.strip()) for part in parts]
