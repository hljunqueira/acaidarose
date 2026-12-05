import * as SecureStore from 'expo-secure-store';

const KEY_ACCESS_TOKEN = 'rose_access_token';
const KEY_REFRESH_TOKEN = 'rose_refresh_token';
const KEY_CUSTOMER_DATA = 'rose_customer_data';
const KEY_ACTIVE_STORE_ID = 'rose_active_store_id';
const KEY_BIOMETRIC_ENABLED = 'rose_biometric_enabled';
const KEY_APP_LANGUAGE = 'rose_app_language';
const KEY_CACHED_VOUCHERS = 'rose_cached_vouchers';
const KEY_FAVORITE_PRODUCTS = 'rose_favorite_products';

export const authStorage = {
  async saveTokens(accessToken: string, refreshToken: string): Promise<void> {
    try {
      await SecureStore.setItemAsync(KEY_ACCESS_TOKEN, accessToken);
      await SecureStore.setItemAsync(KEY_REFRESH_TOKEN, refreshToken);
    } catch (e) {
      console.warn('Erro ao salvar tokens no SecureStore:', e);
    }
  },

  async getAccessToken(): Promise<string | null> {
    try {
      return await SecureStore.getItemAsync(KEY_ACCESS_TOKEN);
    } catch {
      return null;
    }
  },

  async getRefreshToken(): Promise<string | null> {
    try {
      return await SecureStore.getItemAsync(KEY_REFRESH_TOKEN);
    } catch {
      return null;
    }
  },

  async saveCustomerData(customer: any): Promise<void> {
    try {
      await SecureStore.setItemAsync(KEY_CUSTOMER_DATA, JSON.stringify(customer));
    } catch (e) {
      console.warn('Erro ao salvar dados do cliente:', e);
    }
  },

  async getCustomerData(): Promise<any | null> {
    try {
      const data = await SecureStore.getItemAsync(KEY_CUSTOMER_DATA);
      return data ? JSON.parse(data) : null;
    } catch {
      return null;
    }
  },

  async saveActiveStoreId(tenantId: string): Promise<void> {
    try {
      await SecureStore.setItemAsync(KEY_ACTIVE_STORE_ID, tenantId);
    } catch (e) {
      console.warn('Erro ao salvar loja ativa:', e);
    }
  },

  async getActiveStoreId(): Promise<string | null> {
    try {
      return await SecureStore.getItemAsync(KEY_ACTIVE_STORE_ID);
    } catch {
      return null;
    }
  },

  async saveBiometricEnabled(enabled: boolean): Promise<void> {
    try {
      await SecureStore.setItemAsync(KEY_BIOMETRIC_ENABLED, enabled ? '1' : '0');
    } catch (e) {
      console.warn('Erro ao salvar preferência biométrica:', e);
    }
  },

  async getBiometricEnabled(): Promise<boolean> {
    try {
      const val = await SecureStore.getItemAsync(KEY_BIOMETRIC_ENABLED);
      return val === '1';
    } catch {
      return false;
    }
  },

  async getBiometricPreference(): Promise<'enabled' | 'disabled' | 'unset'> {
    try {
      const val = await SecureStore.getItemAsync(KEY_BIOMETRIC_ENABLED);
      if (val === '1') return 'enabled';
      if (val === '0') return 'disabled';
      return 'unset';
    } catch {
      return 'unset';
    }
  },

  async saveLanguage(lang: string): Promise<void> {
    try {
      await SecureStore.setItemAsync(KEY_APP_LANGUAGE, lang);
    } catch {}
  },

  async getLanguage(): Promise<string | null> {
    try {
      return await SecureStore.getItemAsync(KEY_APP_LANGUAGE);
    } catch {
      return null;
    }
  },

  async saveCachedVouchers(vouchers: any[]): Promise<void> {
    try {
      const compact = (vouchers || []).slice(0, 6).map((v) => ({
        id: v.id,
        voucher_code: v.voucher_code,
        status: v.status,
        expires_at: v.expires_at,
        redeemed_at: v.redeemed_at ?? null,
        reward: v.reward ? { name: v.reward.name, points_cost: v.reward.points_cost, category: v.reward.category, image_url: null } : undefined,
      }));
      await SecureStore.setItemAsync(KEY_CACHED_VOUCHERS, JSON.stringify(compact));
    } catch {}
  },

  async getCachedVouchers(): Promise<any[]> {
    try {
      const raw = await SecureStore.getItemAsync(KEY_CACHED_VOUCHERS);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  },

  async saveFavoriteProductIds(ids: string[]): Promise<void> {
    try {
      await SecureStore.setItemAsync(KEY_FAVORITE_PRODUCTS, JSON.stringify(ids.slice(0, 40)));
    } catch {}
  },

  async getFavoriteProductIds(): Promise<string[]> {
    try {
      const raw = await SecureStore.getItemAsync(KEY_FAVORITE_PRODUCTS);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  },

  async clearSession(): Promise<void> {
    try {
      await SecureStore.deleteItemAsync(KEY_ACCESS_TOKEN);
      await SecureStore.deleteItemAsync(KEY_REFRESH_TOKEN);
      await SecureStore.deleteItemAsync(KEY_CUSTOMER_DATA);
      await SecureStore.deleteItemAsync(KEY_CACHED_VOUCHERS);
    } catch (e) {
      console.warn('Erro ao limpar sessão:', e);
    }
  },
};
