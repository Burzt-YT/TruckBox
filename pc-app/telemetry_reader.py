from __future__ import annotations

import logging
import struct
import mmap
import time
from typing import Optional

logger = logging.getLogger("truckbox.telemetry")

SHM_NAME = "Local\\TruckBoxSharedMemory"
SCHEMA_VERSION_SUPPORTED = 1

STRUCT_FORMAT = (
    "<"
    "II"
    "BB2x"
    "ff"
    "ii"
    "ffff"
    "f"
    "BBBBBBBB"
)
STRUCT_SIZE = struct.calcsize(STRUCT_FORMAT)

MS_TO_KMH = 3.6

NO_SPEED_LIMIT_SENTINEL = -1.0

class TelemetryReader:
    def __init__(self) -> None:
        self._mmap: Optional[mmap.mmap] = None
        self._last_logged_speed_limit_ms: float | None = None

    def _try_open(self) -> bool:
        if self._mmap is not None:
            return True
        try:
            self._mmap = mmap.mmap(-1, STRUCT_SIZE, tagname=SHM_NAME, access=mmap.ACCESS_READ)
            logger.info(
                "Opened shared memory tagname=%r requested_size=%d actual_mmap_len=%d",
                SHM_NAME, STRUCT_SIZE, len(self._mmap),
            )
            self._mmap.seek(0)
            raw_head = self._mmap.read(16)
            self._mmap.seek(0)
            logger.info("First 16 raw bytes at open: %s", raw_head.hex(" "))
            return True
        except OSError as e:
            logger.warning("mmap.mmap open failed: %r", e)
            self._mmap = None
            return False

    def close(self) -> None:
        if self._mmap is not None:
            self._mmap.close()
            self._mmap = None

    def read(self) -> dict | None:
        if not self._try_open():
            return None

        assert self._mmap is not None
        for _ in range(8):
            self._mmap.seek(0)
            raw = self._mmap.read(STRUCT_SIZE)
            if len(raw) != STRUCT_SIZE:
                return None

            seq1 = struct.unpack_from("<I", raw, 4)[0]
            if seq1 % 2 == 1:
                time.sleep(0.0005)
                continue

            unpacked = struct.unpack(STRUCT_FORMAT, raw)
            (
                schema_version, seq,
                game_connected, game_paused,
                speed_ms, speed_limit_ms,
                gear, gear_dashboard,
                engine_rpm, engine_rpm_max, cruise_control_speed_ms, fuel,
                fuel_capacity,
                fuel_warning, park_brake, motor_brake,
                blinker_left_on, blinker_right_on,
                lights_hazards, lights_beam_low, lights_beam_high,
            ) = unpacked

            if seq != seq1:
                continue

            if schema_version != SCHEMA_VERSION_SUPPORTED:
                logger.warning(
                    "TruckBox plugin schema mismatch (got %s, expected %s) - "
                    "is the plugin DLL out of date?", schema_version, SCHEMA_VERSION_SUPPORTED,
                )
                return None

            if not game_connected:
                return None

            cruise_active = cruise_control_speed_ms > 0.0

            if speed_limit_ms != self._last_logged_speed_limit_ms:
                logger.info(
                    "speed_limit_ms changed: %r m/s (%.1f km/h)",
                    speed_limit_ms, speed_limit_ms * MS_TO_KMH,
                )
                self._last_logged_speed_limit_ms = speed_limit_ms

            return {
                "speed": speed_ms * MS_TO_KMH,
                "speedLimit": (
                    speed_limit_ms * MS_TO_KMH if speed_limit_ms > NO_SPEED_LIMIT_SENTINEL else None
                ),
                "gear": gear,
                "gearDashboard": gear_dashboard,
                "engineRpm": engine_rpm,
                "engineRpmMax": engine_rpm_max if engine_rpm_max > 0.0 else None,
                "cruiseControl": cruise_active,
                "cruiseControlSpeed": cruise_control_speed_ms * MS_TO_KMH if cruise_active else None,
                "fuel": fuel,
                "fuelCapacity": fuel_capacity if fuel_capacity > 0.0 else None,
                "fuelWarning": bool(fuel_warning),
                "parkBrake": bool(park_brake),
                "motorBrake": bool(motor_brake),
                "blinkerLeftOn": bool(blinker_left_on),
                "blinkerRightOn": bool(blinker_right_on),
                "lightsHazards": bool(lights_hazards),
                "lightsBeamLow": bool(lights_beam_low),
                "lightsBeamHigh": bool(lights_beam_high),
                "paused": bool(game_paused),
            }

        return None
