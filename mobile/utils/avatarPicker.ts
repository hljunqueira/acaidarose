import { Alert, Platform } from 'react-native';

export interface PickedAvatar {
  base64: string;
  mimeType: string;
}

const MAX_BASE64_LENGTH = 3_900_000; // ~2.9MB em binário (abaixo do limite de 3MB do backend)

export async function pickAvatarFromLibrary(): Promise<PickedAvatar | null> {
  try {
    const ImagePicker = await import('expo-image-picker');

    // No Android 13+, launchImageLibraryAsync usa o System Photo Picker sem precisar de READ_MEDIA_IMAGES
    if (Platform.OS === 'ios') {
      const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert(
          'Permissão Necessária',
          'Precisamos de acesso à tua galeria para escolheres uma foto de perfil.'
        );
        return null;
      }
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.45,
      base64: true,
    });

    if (result.canceled || !result.assets?.[0]?.base64) {
      return null;
    }

    const asset = result.assets[0];
    if (asset.base64!.length > MAX_BASE64_LENGTH) {
      Alert.alert(
        'Imagem Muito Grande',
        'Escolhe uma imagem mais leve (máximo 3 MB).'
      );
      return null;
    }

    return {
      base64: asset.base64!,
      mimeType: asset.mimeType || 'image/jpeg',
    };
  } catch {
    Alert.alert(
      'Indisponível',
      'Não foi possível abrir a galeria neste dispositivo. Tenta novamente.'
    );
    return null;
  }
}

export async function takeAvatarPhoto(): Promise<PickedAvatar | null> {
  if (Platform.OS === 'web') {
    return pickAvatarFromLibrary();
  }

  try {
    const ImagePicker = await import('expo-image-picker');
    const { status } = await ImagePicker.requestCameraPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert(
        'Permissão Necessária',
        'Precisamos de acesso à câmara para tirares uma foto de perfil.'
      );
      return null;
    }

    const result = await ImagePicker.launchCameraAsync({
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.45,
      base64: true,
    });

    if (result.canceled || !result.assets?.[0]?.base64) {
      return null;
    }

    const asset = result.assets[0];
    if (asset.base64!.length > MAX_BASE64_LENGTH) {
      Alert.alert(
        'Imagem Muito Grande',
        'A fotografia excede o tamanho máximo de 3 MB. Tenta novamente.'
      );
      return null;
    }

    return {
      base64: asset.base64!,
      mimeType: asset.mimeType || 'image/jpeg',
    };
  } catch {
    Alert.alert(
      'Indisponível',
      'Não foi possível abrir a câmara neste dispositivo. Tenta novamente.'
    );
    return null;
  }
}
