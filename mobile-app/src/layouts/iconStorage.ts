import { Image } from "react-native";
import * as ImagePicker from "expo-image-picker";
import { Asset } from "expo-asset";
import { Directory, File, Paths } from "expo-file-system";

export interface ImageDimensions {
  width: number;
  height: number;
}

function getImageDimensions(uri: string): Promise<ImageDimensions> {
  return new Promise((resolve, reject) => {
    Image.getSize(
      uri,
      (width, height) => resolve({ width, height }),
      (error) => reject(error)
    );
  });
}

const ICONS_DIR_NAME = "truckbox_icons";

function getIconsDirectory(): Directory {
  const dir = new Directory(Paths.document, ICONS_DIR_NAME);
  if (!dir.exists) {
    dir.create({ intermediates: true });
  }
  return dir;
}

export interface IconPickResult {
  uri: string;
  dimensions: ImageDimensions;
}

export async function pickIconFromLibrary(): Promise<IconPickResult | null> {
  const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (!permission.granted) {
    return null;
  }

  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ["images"],
    quality: 1,
    allowsEditing: false,
  });

  if (result.canceled || result.assets.length === 0) {
    return null;
  }

  return persistPickedAsset(result.assets[0].uri);
}

export async function pickIconFromCamera(): Promise<IconPickResult | null> {
  const permission = await ImagePicker.requestCameraPermissionsAsync();
  if (!permission.granted) {
    return null;
  }

  const result = await ImagePicker.launchCameraAsync({
    quality: 1,
    allowsEditing: false,
  });

  if (result.canceled || result.assets.length === 0) {
    return null;
  }

  return persistPickedAsset(result.assets[0].uri);
}

async function persistPickedAsset(sourceUri: string): Promise<IconPickResult> {
  const iconsDir = getIconsDirectory();
  const extension = sourceUri.split(".").pop()?.split("?")[0] || "png";
  const filename = `icon_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}.${extension}`;

  const sourceFile = new File(sourceUri);
  const destinationFile = new File(iconsDir, filename);
  await sourceFile.copy(destinationFile);

  const dimensions = await getImageDimensions(destinationFile.uri);

  return { uri: destinationFile.uri, dimensions };
}

export async function resolveBuiltInIconUri(moduleId: number): Promise<IconPickResult> {
  const asset = Asset.fromModule(moduleId);
  await asset.downloadAsync();
  if (!asset.localUri) {
    throw new Error("Could not resolve built-in icon to a local file.");
  }

  const dimensions =
    asset.width != null && asset.height != null
      ? { width: asset.width, height: asset.height }
      : await getImageDimensions(asset.localUri);
  return { uri: asset.localUri, dimensions };
}

export function deletePersistedIcon(uri: string): void {
  if (!uri.includes(ICONS_DIR_NAME)) return;
  try {
    const file = new File(uri);
    if (file.exists) {
      file.delete();
    }
  } catch {

  }
}
