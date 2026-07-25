#ifdef _WIN32
#  define WINVER 0x0600
#  define _WIN32_WINNT 0x0600
#  include <windows.h>
#endif

#include <cstdio>
#include <cstring>
#include <cstdlib>

#include "scssdk_telemetry.h"
#include "eurotrucks2/scssdk_eut2.h"
#include "eurotrucks2/scssdk_telemetry_eut2.h"
#include "common/scssdk_telemetry_common_channels.h"
#include "common/scssdk_telemetry_common_configs.h"
#include "common/scssdk_telemetry_truck_common_channels.h"

#define UNUSED(x)

#pragma pack(push, 1)
struct SharedState
{
	scs_u32_t schema_version;
	scs_u32_t seq;
	scs_u8_t  game_connected;
	scs_u8_t  game_paused;
	scs_u8_t  _pad0[2];

	float     speed_ms;
	float     speed_limit_ms;
	scs_s32_t gear;
	scs_s32_t gear_dashboard;
	float     engine_rpm;
	float     engine_rpm_max;

	float     cruise_control_speed_ms;

	float     fuel;
	float     fuel_capacity;
	scs_u8_t  fuel_warning;
	scs_u8_t  park_brake;
	scs_u8_t  motor_brake;
	scs_u8_t  blinker_left_on;
	scs_u8_t  blinker_right_on;
	scs_u8_t  lights_hazards;
	scs_u8_t  lights_beam_low;
	scs_u8_t  lights_beam_high;
};
#pragma pack(pop)

static const scs_u32_t SCHEMA_VERSION = 1;
static const wchar_t* SHM_NAME = L"Local\\TruckBoxSharedMemory";

static HANDLE g_map_handle = NULL;
static SharedState* g_shm = NULL;

struct LocalState
{
	bool game_paused;

	float speed_ms;
	float speed_limit_ms;
	scs_s32_t gear;
	scs_s32_t gear_dashboard;
	float engine_rpm;
	float engine_rpm_max;

	float cruise_control_speed_ms;

	float fuel;
	float fuel_capacity;
	bool fuel_warning;
	bool park_brake;
	bool motor_brake;
	bool blinker_left_on;
	bool blinker_right_on;
	bool lights_hazards;
	bool lights_beam_low;
	bool lights_beam_high;
} g_state;

static scs_log_t game_log = NULL;

static void log_msg(const scs_log_type_t type, const char* text)
{
	if (game_log) {
		game_log(type, text);
	}
}

static bool init_shared_memory(void)
{
#ifdef _WIN32
	g_map_handle = CreateFileMappingW(
		INVALID_HANDLE_VALUE,
		NULL,
		PAGE_READWRITE,
		0,
		sizeof(SharedState),
		SHM_NAME
	);
	if (!g_map_handle) {
		DWORD err = GetLastError();
		char buf[128];
		snprintf(buf, sizeof(buf), "[TruckBox] CreateFileMappingW failed, GetLastError=%lu", static_cast<unsigned long>(err));
		log_msg(SCS_LOG_TYPE_error, buf);
		return false;
	}

	{
		DWORD created_err = GetLastError();
		if (created_err == ERROR_ALREADY_EXISTS) {
			log_msg(SCS_LOG_TYPE_warning, "[TruckBox] CreateFileMappingW opened a PRE-EXISTING mapping (ERROR_ALREADY_EXISTS) - a stale handle from a previous run may be holding this name open with different size/permissions.");
		}
	}

	g_shm = static_cast<SharedState*>(MapViewOfFile(
		g_map_handle,
		FILE_MAP_ALL_ACCESS,
		0, 0,
		sizeof(SharedState)
	));
	if (!g_shm) {
		DWORD err = GetLastError();
		char buf[128];
		snprintf(buf, sizeof(buf), "[TruckBox] MapViewOfFile failed, GetLastError=%lu", static_cast<unsigned long>(err));
		log_msg(SCS_LOG_TYPE_error, buf);
		CloseHandle(g_map_handle);
		g_map_handle = NULL;
		return false;
	}

	memset(g_shm, 0, sizeof(SharedState));
	g_shm->schema_version = SCHEMA_VERSION;
	return true;
#else
	return false;
#endif
}

static void shutdown_shared_memory(void)
{
#ifdef _WIN32
	if (g_shm) {

		g_shm->game_connected = 0;
		UnmapViewOfFile(g_shm);
		g_shm = NULL;
	}
	if (g_map_handle) {
		CloseHandle(g_map_handle);
		g_map_handle = NULL;
	}
#endif
}

static void publish_state(void)
{
	if (!g_shm) {
		return;
	}

	g_shm->seq++;

	g_shm->game_connected = 1;
	g_shm->game_paused = g_state.game_paused ? 1 : 0;

	g_shm->speed_ms = g_state.speed_ms;
	g_shm->speed_limit_ms = g_state.speed_limit_ms;
	g_shm->gear = g_state.gear;
	g_shm->gear_dashboard = g_state.gear_dashboard;
	g_shm->engine_rpm = g_state.engine_rpm;
	g_shm->engine_rpm_max = g_state.engine_rpm_max;

	g_shm->cruise_control_speed_ms = g_state.cruise_control_speed_ms;

	g_shm->fuel = g_state.fuel;
	g_shm->fuel_capacity = g_state.fuel_capacity;
	g_shm->fuel_warning = g_state.fuel_warning ? 1 : 0;
	g_shm->park_brake = g_state.park_brake ? 1 : 0;
	g_shm->motor_brake = g_state.motor_brake ? 1 : 0;
	g_shm->blinker_left_on = g_state.blinker_left_on ? 1 : 0;
	g_shm->blinker_right_on = g_state.blinker_right_on ? 1 : 0;
	g_shm->lights_hazards = g_state.lights_hazards ? 1 : 0;
	g_shm->lights_beam_low = g_state.lights_beam_low ? 1 : 0;
	g_shm->lights_beam_high = g_state.lights_beam_high ? 1 : 0;

	g_shm->seq++;
}

SCSAPI_VOID cb_store_float(const scs_string_t UNUSED(name), const scs_u32_t UNUSED(index), const scs_value_t* const value, const scs_context_t context)
{
	if (!value || !context) return;
	*static_cast<float*>(context) = value->value_float.value;
}

SCSAPI_VOID cb_store_s32(const scs_string_t UNUSED(name), const scs_u32_t UNUSED(index), const scs_value_t* const value, const scs_context_t context)
{
	if (!value || !context) return;
	*static_cast<scs_s32_t*>(context) = value->value_s32.value;
}

SCSAPI_VOID cb_store_bool(const scs_string_t UNUSED(name), const scs_u32_t UNUSED(index), const scs_value_t* const value, const scs_context_t context)
{
	if (!value || !context) return;
	*static_cast<bool*>(context) = (value->value_bool.value != 0);
}

SCSAPI_VOID cb_store_float_or_reset(const scs_string_t UNUSED(name), const scs_u32_t UNUSED(index), const scs_value_t* const value, const scs_context_t context)
{
	if (!context) return;
	if (!value) {
		*static_cast<float*>(context) = -1.0f;
		return;
	}
	*static_cast<float*>(context) = value->value_float.value;
}

SCSAPI_VOID on_frame_end(const scs_event_t UNUSED(event), const void* const UNUSED(event_info), const scs_context_t UNUSED(context))
{
	publish_state();
}

SCSAPI_VOID on_pause(const scs_event_t event, const void* const UNUSED(event_info), const scs_context_t UNUSED(context))
{
	g_state.game_paused = (event == SCS_TELEMETRY_EVENT_paused);
}

static const scs_named_value_t* find_attribute(const scs_named_value_t* attributes, const char* name)
{
	for (const scs_named_value_t* cur = attributes; cur->name; ++cur) {
		if (strcmp(cur->name, name) == 0) {
			return cur;
		}
	}
	return NULL;
}

SCSAPI_VOID on_configuration(const scs_event_t UNUSED(event), const void* const event_info, const scs_context_t UNUSED(context))
{
	const scs_telemetry_configuration_t* const info = static_cast<const scs_telemetry_configuration_t*>(event_info);
	if (!info || !info->id || !info->attributes) {
		return;
	}

	if (strcmp(info->id, SCS_TELEMETRY_CONFIG_truck) != 0) {
		return;
	}

	if (const scs_named_value_t* v = find_attribute(info->attributes, SCS_TELEMETRY_CONFIG_ATTRIBUTE_rpm_limit)) {
		if (v->value.type == SCS_VALUE_TYPE_float) g_state.engine_rpm_max = v->value.value_float.value;
	}
	if (const scs_named_value_t* v = find_attribute(info->attributes, SCS_TELEMETRY_CONFIG_ATTRIBUTE_fuel_capacity)) {
		if (v->value.type == SCS_VALUE_TYPE_float) g_state.fuel_capacity = v->value.value_float.value;
	}
}

SCSAPI_RESULT scs_telemetry_init(const scs_u32_t version, const scs_telemetry_init_params_t* const params)
{
	if (version != SCS_TELEMETRY_VERSION_1_01) {
		return SCS_RESULT_unsupported;
	}

	const scs_telemetry_init_params_v101_t* const p =
		static_cast<const scs_telemetry_init_params_v101_t*>(params);

	game_log = p->common.log;

	if (strcmp(p->common.game_id, SCS_GAME_ID_EUT2) != 0) {

		log_msg(SCS_LOG_TYPE_warning, "[TruckBox] Non-ETS2 game detected; plugin will still attempt to run.");
	}

	memset(&g_state, 0, sizeof(g_state));
	g_state.speed_limit_ms = -1.0f;

	if (!init_shared_memory()) {
		log_msg(SCS_LOG_TYPE_error, "[TruckBox] Failed to create shared memory mapping.");
		return SCS_RESULT_generic_error;
	}

	const bool events_ok =
		(p->register_for_event(SCS_TELEMETRY_EVENT_frame_end, on_frame_end, NULL) == SCS_RESULT_ok) &&
		(p->register_for_event(SCS_TELEMETRY_EVENT_paused, on_pause, NULL) == SCS_RESULT_ok) &&
		(p->register_for_event(SCS_TELEMETRY_EVENT_started, on_pause, NULL) == SCS_RESULT_ok);

	if (!events_ok) {
		log_msg(SCS_LOG_TYPE_error, "[TruckBox] Failed to register core events.");
		shutdown_shared_memory();
		return SCS_RESULT_generic_error;
	}

	p->register_for_event(SCS_TELEMETRY_EVENT_configuration, on_configuration, NULL);

	p->register_for_channel(SCS_TELEMETRY_TRUCK_CHANNEL_speed, SCS_U32_NIL, SCS_VALUE_TYPE_float, SCS_TELEMETRY_CHANNEL_FLAG_none, cb_store_float, &g_state.speed_ms);
	p->register_for_channel(SCS_TELEMETRY_TRUCK_CHANNEL_navigation_speed_limit, SCS_U32_NIL, SCS_VALUE_TYPE_float, SCS_TELEMETRY_CHANNEL_FLAG_no_value, cb_store_float_or_reset, &g_state.speed_limit_ms);

	p->register_for_channel(SCS_TELEMETRY_TRUCK_CHANNEL_engine_rpm, SCS_U32_NIL, SCS_VALUE_TYPE_float, SCS_TELEMETRY_CHANNEL_FLAG_none, cb_store_float, &g_state.engine_rpm);
	p->register_for_channel(SCS_TELEMETRY_TRUCK_CHANNEL_engine_gear, SCS_U32_NIL, SCS_VALUE_TYPE_s32, SCS_TELEMETRY_CHANNEL_FLAG_none, cb_store_s32, &g_state.gear);
	p->register_for_channel(SCS_TELEMETRY_TRUCK_CHANNEL_displayed_gear, SCS_U32_NIL, SCS_VALUE_TYPE_s32, SCS_TELEMETRY_CHANNEL_FLAG_none, cb_store_s32, &g_state.gear_dashboard);
	p->register_for_channel(SCS_TELEMETRY_TRUCK_CHANNEL_cruise_control, SCS_U32_NIL, SCS_VALUE_TYPE_float, SCS_TELEMETRY_CHANNEL_FLAG_none, cb_store_float, &g_state.cruise_control_speed_ms);

	p->register_for_channel(SCS_TELEMETRY_TRUCK_CHANNEL_fuel, SCS_U32_NIL, SCS_VALUE_TYPE_float, SCS_TELEMETRY_CHANNEL_FLAG_none, cb_store_float, &g_state.fuel);
	p->register_for_channel(SCS_TELEMETRY_TRUCK_CHANNEL_fuel_warning, SCS_U32_NIL, SCS_VALUE_TYPE_bool, SCS_TELEMETRY_CHANNEL_FLAG_none, cb_store_bool, &g_state.fuel_warning);

	p->register_for_channel(SCS_TELEMETRY_TRUCK_CHANNEL_parking_brake, SCS_U32_NIL, SCS_VALUE_TYPE_bool, SCS_TELEMETRY_CHANNEL_FLAG_none, cb_store_bool, &g_state.park_brake);
	p->register_for_channel(SCS_TELEMETRY_TRUCK_CHANNEL_motor_brake, SCS_U32_NIL, SCS_VALUE_TYPE_bool, SCS_TELEMETRY_CHANNEL_FLAG_none, cb_store_bool, &g_state.motor_brake);

	p->register_for_channel(SCS_TELEMETRY_TRUCK_CHANNEL_light_lblinker, SCS_U32_NIL, SCS_VALUE_TYPE_bool, SCS_TELEMETRY_CHANNEL_FLAG_none, cb_store_bool, &g_state.blinker_left_on);
	p->register_for_channel(SCS_TELEMETRY_TRUCK_CHANNEL_light_rblinker, SCS_U32_NIL, SCS_VALUE_TYPE_bool, SCS_TELEMETRY_CHANNEL_FLAG_none, cb_store_bool, &g_state.blinker_right_on);
	p->register_for_channel(SCS_TELEMETRY_TRUCK_CHANNEL_hazard_warning, SCS_U32_NIL, SCS_VALUE_TYPE_bool, SCS_TELEMETRY_CHANNEL_FLAG_none, cb_store_bool, &g_state.lights_hazards);
	p->register_for_channel(SCS_TELEMETRY_TRUCK_CHANNEL_light_low_beam, SCS_U32_NIL, SCS_VALUE_TYPE_bool, SCS_TELEMETRY_CHANNEL_FLAG_none, cb_store_bool, &g_state.lights_beam_low);
	p->register_for_channel(SCS_TELEMETRY_TRUCK_CHANNEL_light_high_beam, SCS_U32_NIL, SCS_VALUE_TYPE_bool, SCS_TELEMETRY_CHANNEL_FLAG_none, cb_store_bool, &g_state.lights_beam_high);

	log_msg(SCS_LOG_TYPE_message, "[TruckBox] Plugin initialized.");
	return SCS_RESULT_ok;
}

SCSAPI_VOID scs_telemetry_shutdown(void)
{
	log_msg(SCS_LOG_TYPE_message, "[TruckBox] Plugin shutting down.");
	shutdown_shared_memory();
	game_log = NULL;
}

#ifdef _WIN32
BOOL APIENTRY DllMain(HMODULE UNUSED(module), DWORD reason_for_call, LPVOID UNUSED(reserved))
{
	if (reason_for_call == DLL_PROCESS_DETACH) {
		shutdown_shared_memory();
	}
	return TRUE;
}
#endif
