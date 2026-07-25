export interface BuiltInIcon {
  id: string;
  label: string;
  source: number;
}

export interface PackCredit {
  author: string;
  source?: string;
  url?: string;
  license?: string;
}

export interface BuiltInIconPackDef {
  id: string;
  label: string;
  files: Record<string, number>;
  credit?: PackCredit;
}

export interface BuiltInIconPack {
  id: string;
  label: string;
  icons: BuiltInIcon[];
  credit?: PackCredit;
}

function filenameToId(filename: string): string {
  return filename.replace(/\.[^.]+$/, "");
}

function filenameToLabel(filename: string): string {
  return filenameToId(filename)
    .replace(/[_-]+/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

const PACK_DEFS: BuiltInIconPackDef[] = [
  {
    id: "white",
    label: "White",
    files: {
      "air_horn.png": require("./icons/white/air_horn.png"),
      "beacon.png": require("./icons/white/beacon.png"),
      "cb_talk.png": require("./icons/white/cb_talk.png"),
      "center_headtracking.png": require("./icons/white/center_headtracking.png"),
      "check_v1.png": require("./icons/white/check_v1.png"),
      "check_v2.png": require("./icons/white/check_v2.png"),
      "cruise_decrease.png": require("./icons/white/cruise_decrease.png"),
      "cruise_increase.png": require("./icons/white/cruise_increase.png"),
      "cruise_resume.png": require("./icons/white/cruise_resume.png"),
      "cruise_set.png": require("./icons/white/cruise_set.png"),
      "diff_lock.png": require("./icons/white/diff_lock.png"),
      "display_zoom.png": require("./icons/white/display_zoom.png"),
      "emergency_brake_assist.png": require("./icons/white/emergency_brake_assist.png"),
      "engine_brake_decrease.png": require("./icons/white/engine_brake_decrease.png"),
      "engine_brake_increase.png": require("./icons/white/engine_brake_increase.png"),
      "engine_start_stop_v1.png": require("./icons/white/engine_start_stop_v1.png"),
      "engine_start_stop_v2.png": require("./icons/white/engine_start_stop_v2.png"),
      "engine_start_stop_v3.png": require("./icons/white/engine_start_stop_v3.png"),
      "engine_start_stop_v4.png": require("./icons/white/engine_start_stop_v4.png"),
      "enter_v1.png": require("./icons/white/enter_v1.png"),
      "enter_v2.png": require("./icons/white/enter_v2.png"),
      "enter_v3.png": require("./icons/white/enter_v3.png"),
      "hazards.png": require("./icons/white/hazards.png"),
      "headtracking.png": require("./icons/white/headtracking.png"),
      "highbeam.png": require("./icons/white/highbeam.png"),
      "horn.png": require("./icons/white/horn.png"),
      "info_v1.png": require("./icons/white/info_v1.png"),
      "info_v2.png": require("./icons/white/info_v2.png"),
      "lane_assistant_v1.png": require("./icons/white/lane_assistant_v1.png"),
      "lane_assistant_v2.png": require("./icons/white/lane_assistant_v2.png"),
      "left_window_down.png": require("./icons/white/left_window_down.png"),
      "left_window_up.png": require("./icons/white/left_window_up.png"),
      "lowbeam.png": require("./icons/white/lowbeam.png"),
      "lower_front_suspension.png": require("./icons/white/lower_front_suspension.png"),
      "lower_rear_suspension.png": require("./icons/white/lower_rear_suspension.png"),
      "map.png": require("./icons/white/map.png"),
      "parking_brake.png": require("./icons/white/parking_brake.png"),
      "photo_mode_v1.png": require("./icons/white/photo_mode_v1.png"),
      "photo_mode_v2.png": require("./icons/white/photo_mode_v2.png"),
      "raise_front_suspension.png": require("./icons/white/raise_front_suspension.png"),
      "raise_rear_suspension.png": require("./icons/white/raise_rear_suspension.png"),
      "reset_suspension.png": require("./icons/white/reset_suspension.png"),
      "reset_trip_v1.png": require("./icons/white/reset_trip_v1.png"),
      "reset_trip_v2.png": require("./icons/white/reset_trip_v2.png"),
      "retarder_decrease_long.png": require("./icons/white/retarder_decrease_long.png"),
      "retarder_increase_long.png": require("./icons/white/retarder_increase_long.png"),
      "right_window_down.png": require("./icons/white/right_window_down.png"),
      "right_window_up.png": require("./icons/white/right_window_up.png"),
      "service.png": require("./icons/white/service.png"),
      "service_options.png": require("./icons/white/service_options.png"),
      "tag_axle.png": require("./icons/white/tag_axle.png"),
      "tag_axle_trailer.png": require("./icons/white/tag_axle_trailer.png"),
      "trailer.png": require("./icons/white/trailer.png"),
      "trailer_brake.png": require("./icons/white/trailer_brake.png"),
      "trailer_wheels_spacing.png": require("./icons/white/trailer_wheels_spacing.png"),
      "wipers_decrease.png": require("./icons/white/wipers_decrease.png"),
      "wipers_increase.png": require("./icons/white/wipers_increase.png"),
    },
    credit: {
      author: "Weird-Refrigerator46",
      source: "Reddit (r/trucksim)",
      url: "https://www.reddit.com/user/Weird-Refrigerator46/",
    },
  },
  {
    id: "color",
    label: "Color",
    files: {
    },
  },
];

export const BUILT_IN_ICON_PACKS: BuiltInIconPack[] = PACK_DEFS.map((pack) => ({
  id: pack.id,
  label: pack.label,
  credit: pack.credit,
  icons: Object.entries(pack.files).map(([filename, source]) => ({
    id: filenameToId(filename),
    label: filenameToLabel(filename),
    source,
  })),
}));

export const BUILT_IN_ICONS: BuiltInIcon[] = BUILT_IN_ICON_PACKS.flatMap((pack) => pack.icons);

export function getBuiltInIcon(id: string): BuiltInIcon | undefined {
  return BUILT_IN_ICONS.find((icon) => icon.id === id);
}

export function getCreditedPacks(): BuiltInIconPack[] {
  return BUILT_IN_ICON_PACKS.filter((pack) => pack.credit && pack.icons.length > 0);
}
