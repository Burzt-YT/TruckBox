import logging
import pydirectinput

from keymap import resolve_combo

pydirectinput.PAUSE = 0

logger = logging.getLogger("truckbox.input")

class InputHandler:
    def __init__(self):
        self._held: dict[str, dict[str, list[str]]] = {}

    def handle_key_event(self, connection_id: str, button_id: str, key_string: str, action: str) -> None:
        if action == "down":
            self._press_down(connection_id, button_id, key_string)
        elif action == "up":
            self._press_up(connection_id, button_id)
        else:
            logger.warning("Unknown key_event action: %s", action)

    def _press_down(self, connection_id: str, button_id: str, key_string: str) -> None:
        conn_held = self._held.setdefault(connection_id, {})
        if button_id in conn_held:
            return

        try:
            keys = resolve_combo(key_string)
        except KeyError as e:
            logger.error(str(e))
            return

        for key in keys:
            pydirectinput.keyDown(key)
        conn_held[button_id] = keys
        logger.debug("DOWN %s -> %s", button_id, keys)

    def _press_up(self, connection_id: str, button_id: str) -> None:
        conn_held = self._held.get(connection_id)
        if not conn_held or button_id not in conn_held:
            return

        keys = conn_held.pop(button_id)
        for key in reversed(keys):
            pydirectinput.keyUp(key)
        logger.debug("UP %s -> %s", button_id, keys)

    def release_all_for_connection(self, connection_id: str) -> None:
        conn_held = self._held.pop(connection_id, None)
        if not conn_held:
            return
        for button_id, keys in conn_held.items():
            for key in reversed(keys):
                pydirectinput.keyUp(key)
            logger.info("Released stuck key(s) for %s after disconnect: %s", button_id, keys)
