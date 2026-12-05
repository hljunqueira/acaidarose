import React from 'react';
import {
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Colors } from '@/constants/Colors';
import { Camera, Image as ImageIcon, Trash2 } from 'lucide-react-native';

interface AvatarActionSheetProps {
  visible: boolean;
  hasAvatar: boolean;
  onClose: () => void;
  onPickLibrary: () => void;
  onTakePhoto: () => void;
  onRemove?: () => void;
}

export function AvatarActionSheet({
  visible,
  hasAvatar,
  onClose,
  onPickLibrary,
  onTakePhoto,
  onRemove,
}: AvatarActionSheetProps) {
  const insets = useSafeAreaInsets();

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <View style={styles.overlay}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
        <View
          style={[
            styles.sheet,
            { paddingBottom: Math.max(insets.bottom, 18) },
          ]}
        >
          <Text style={styles.title}>Foto de Perfil</Text>
          <Text style={styles.subtitle}>
            Seleciona como queres atualizar a tua foto
          </Text>

          <TouchableOpacity
            style={styles.optionBtn}
            onPress={() => {
              onClose();
              onPickLibrary();
            }}
            activeOpacity={0.75}
          >
            <ImageIcon size={20} color={Colors.primary} />
            <Text style={styles.optionText}>Escolher da Galeria</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.optionBtn}
            onPress={() => {
              onClose();
              onTakePhoto();
            }}
            activeOpacity={0.75}
          >
            <Camera size={20} color={Colors.primary} />
            <Text style={styles.optionText}>Tirar Foto</Text>
          </TouchableOpacity>

          {hasAvatar && onRemove ? (
            <TouchableOpacity
              style={[styles.optionBtn, styles.dangerBtn]}
              onPress={() => {
                onClose();
                onRemove();
              }}
              activeOpacity={0.75}
            >
              <Trash2 size={20} color={Colors.danger} />
              <Text style={styles.dangerText}>Remover Foto</Text>
            </TouchableOpacity>
          ) : null}

          <TouchableOpacity
            style={styles.cancelBtn}
            onPress={onClose}
            activeOpacity={0.75}
          >
            <Text style={styles.cancelText}>Cancelar</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(18, 6, 24, 0.5)',
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: Colors.card,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 20,
    paddingTop: 20,
    gap: 10,
  },
  title: {
    fontSize: 18,
    fontWeight: '800',
    color: Colors.text,
    textAlign: 'center',
  },
  subtitle: {
    fontSize: 13,
    color: Colors.textMuted,
    textAlign: 'center',
    marginBottom: 6,
  },
  optionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderRadius: 14,
    backgroundColor: Colors.primarySurface,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  optionText: {
    fontSize: 15,
    fontWeight: '700',
    color: Colors.text,
  },
  dangerBtn: {
    backgroundColor: Colors.dangerLight,
    borderColor: 'rgba(220, 38, 38, 0.25)',
  },
  dangerText: {
    fontSize: 15,
    fontWeight: '700',
    color: Colors.danger,
  },
  cancelBtn: {
    marginTop: 4,
    paddingVertical: 14,
    borderRadius: 14,
    alignItems: 'center',
    backgroundColor: Colors.background,
  },
  cancelText: {
    fontSize: 15,
    fontWeight: '700',
    color: Colors.textMuted,
  },
});
