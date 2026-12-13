import * as ImagePicker from 'expo-image-picker';
import { api } from './api';

/**
 * Ouvre la galerie, téléverse l’image choisie et renvoie son URL publique.
 * Renvoie null si l’utilisateur annule ou refuse l’accès.
 */
export async function pickAndUploadImage(): Promise<string | null> {
  const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (!permission.granted) return null;

  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    quality: 0.7,
    allowsEditing: true,
    aspect: [1, 1],
  });
  if (result.canceled || result.assets.length === 0) return null;

  const asset = result.assets[0];
  const formData = new FormData();
  formData.append('file', {
    uri: asset.uri,
    name: asset.fileName ?? `image-${Date.now()}.jpg`,
    type: asset.mimeType ?? 'image/jpeg',
  } as unknown as Blob);

  const uploaded = await api.upload<{ url: string }>('/uploads', formData);
  return uploaded.url;
}
