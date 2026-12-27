import { Alert, Platform } from 'react-native';

/**
 * Web-compatible alert/confirm helper.
 * On web: uses window.alert / window.confirm.
 * On native: uses Alert.alert with buttons.
 */
export function showAlert(title: string, message?: string, buttons?: { text: string; style?: 'default' | 'cancel' | 'destructive'; onPress?: () => void }[]): Promise<boolean> {
  if (Platform.OS === 'web') {
    // On web, Alert.alert is a stub — use native window methods
    if (buttons && buttons.some(b => b.style === 'destructive')) {
      // Confirm case: destructive button present
      const confirmMsg = message ? `${title}\n\n${message}` : title;
      const confirmed = window.confirm(confirmMsg);
      const confirmBtn = buttons.find(b => b.style === 'destructive');
      if (confirmed && confirmBtn?.onPress) {
        confirmBtn.onPress();
      }
      return Promise.resolve(confirmed);
    } else {
      // Simple alert case
      const alertMsg = message ? `${title}\n\n${message}` : title;
      window.alert(alertMsg);
      return Promise.resolve(true);
    }
  } else {
    // Native: use React Native Alert
    return new Promise((resolve) => {
      const mappedButtons = buttons?.map((b) => ({
        text: b.text,
        style: b.style,
        onPress: () => {
          b.onPress?.();
          resolve(true);
        },
      }));
      Alert.alert(title, message, mappedButtons || [{ text: 'OK', onPress: () => resolve(true) }]);
    });
  }
}

/**
 * Simple confirm dialog on web (returns Promise<boolean>).
 * On native, uses Alert.alert with cancel/destructive buttons.
 */
export function showConfirm(title: string, message?: string, confirmLabel = 'Hapus', cancelLabel = 'Batal'): Promise<boolean> {
  return showAlert(title, message, [
    { text: cancelLabel, style: 'cancel' },
    { text: confirmLabel, style: 'destructive' },
  ]);
}
