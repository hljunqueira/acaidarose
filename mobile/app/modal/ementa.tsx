import React, { useMemo, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
  Platform,
  Modal,
  Pressable,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Image } from 'expo-image';
import { useVideoPlayer, VideoView } from 'expo-video';
import {
  CalendarClock,
  ChevronRight,
  MapPin,
  UtensilsCrossed,
  X,
} from 'lucide-react-native';
import { Colors } from '@/constants/Colors';
import { ModalHeader } from '@/components/ModalHeader';
import { SkeletonBox } from '@/components/Skeleton';
import { EmptyState } from '@/components/EmptyState';
import { useStores, getStoreShortLabel } from '@/hooks/useStores';
import { useMenu, CatalogContainer } from '@/hooks/useMenu';
import { useLanguage } from '@/hooks/useLanguage';
import { resolveMediaUrl } from '@/services/api';
import { getActiveVacationNotice, isProductTimeAvailable } from '@/utils/storeVacation';

function ProductVideoThumb({ uri, large = false }: { uri: string; large?: boolean }) {
  const player = useVideoPlayer(uri, (p) => {
    p.loop = true;
    p.muted = true;
    p.play();
  });

  return (
    <VideoView
      player={player}
      style={large ? styles.detailMedia : styles.productMedia}
      contentFit="cover"
      nativeControls={false}
    />
  );
}

function formatWeightLabel(weightGrams?: number | null): string | null {
  if (!weightGrams || weightGrams <= 0) return null;
  if (weightGrams >= 1000) {
    const kg = weightGrams / 1000;
    return `${Number.isInteger(kg) ? kg : kg.toFixed(1).replace('.', ',')} Kg`;
  }
  return `${weightGrams}g`;
}

function formatEuro(val: number): string {
  return `${Number(val || 0).toFixed(2).replace('.', ',')} €`;
}

export default function EmentaModal() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { activeStore, activeStoreId, refetch: refetchStores } = useStores();
  const { language, t } = useLanguage();
  const { data, isLoading, isRefetching, isError, refetch } = useMenu(activeStoreId);

  const [selectedMenuId, setSelectedMenuId] = useState<string | null>(null);
  const [selectedCategoryId, setSelectedCategoryId] = useState<string | null>(null);
  const [detailProduct, setDetailProduct] = useState<CatalogContainer | null>(null);

  const menus = useMemo(() => {
    return (data?.menus || [])
      .filter((m) => m.active !== false)
      .sort((a, b) => (a.displayOrder ?? 0) - (b.displayOrder ?? 0));
  }, [data?.menus]);

  const activeMenuId = useMemo(() => {
    if (selectedMenuId && menus.some((m) => m.id === selectedMenuId)) {
      return selectedMenuId;
    }
    return menus[0]?.id || null;
  }, [menus, selectedMenuId]);

  const categoriesForMenu = useMemo(() => {
    const all = (data?.categories || [])
      .filter((c) => c.active !== false)
      .sort((a, b) => (a.displayOrder ?? 0) - (b.displayOrder ?? 0));
    if (!activeMenuId) return all;
    return all.filter((c) => !c.menuId || c.menuId === activeMenuId);
  }, [data?.categories, activeMenuId]);

  const products = useMemo(() => {
    const all = (data?.containers || [])
      .filter(
        (p) =>
          p.active !== false &&
          p.isAvailableInStore !== false &&
          !p.isCategoryPaused &&
          isProductTimeAvailable(p.availableHours)
      )
      .sort((a, b) => (a.displayOrder ?? 0) - (b.displayOrder ?? 0));

    const catIdsInMenu = new Set(categoriesForMenu.map((c) => c.id));
    return all.filter((item) => {
      if (selectedCategoryId) {
        return item.categoryId === selectedCategoryId;
      }
      if (activeMenuId && item.menuId) {
        return item.menuId === activeMenuId;
      }
      if (activeMenuId && item.categoryId && catIdsInMenu.size > 0) {
        return catIdsInMenu.has(item.categoryId);
      }
      return true;
    });
  }, [data?.containers, categoriesForMenu, activeMenuId, selectedCategoryId]);

  const vacationNotice = useMemo(
    () => getActiveVacationNotice(data?.tenantOpeningHours || activeStore?.openingHours),
    [data?.tenantOpeningHours, activeStore?.openingHours]
  );

  const getLocalizedName = (item: { name: string; nameEn?: string | null; nameEs?: string | null }) => {
    if (language === 'EN' && item.nameEn) return item.nameEn;
    if (language === 'ES' && item.nameEs) return item.nameEs;
    return item.name;
  };

  const getLocalizedDesc = (item: CatalogContainer) => {
    if (language === 'EN' && item.descriptionEn) return item.descriptionEn;
    if (language === 'ES' && item.descriptionEs) return item.descriptionEs;
    return item.description;
  };

  const getLocalizedSubtitle = (g: {
    subtitle?: string | null;
    subtitleEn?: string | null;
    subtitleEs?: string | null;
  }) => {
    if (language === 'EN' && g.subtitleEn) return g.subtitleEn;
    if (language === 'ES' && g.subtitleEs) return g.subtitleEs;
    return g.subtitle;
  };

  const sortedDetailGroups = useMemo(() => {
    if (!detailProduct?.optionGroups) return [];
    return [...detailProduct.optionGroups]
      .filter((g) => g.active !== false)
      .sort((a, b) => (a.displayOrder ?? 0) - (b.displayOrder ?? 0));
  }, [detailProduct]);

  return (
    <View
      style={[
        styles.container,
        {
          paddingTop: Platform.OS === 'ios' ? 8 : insets.top,
          paddingBottom: Math.max(insets.bottom, 12),
        },
      ]}
    >
      <ModalHeader
        title={t('menuTitle')}
        subtitle={activeStore ? getStoreShortLabel(activeStore) : undefined}
        icon={<UtensilsCrossed size={18} color={Colors.primary} />}
        showGrabber={Platform.OS === 'ios'}
      />

      {/* Barra rápida de seleção de unidade */}
      {activeStore && (
        <TouchableOpacity
          style={styles.storeBar}
          onPress={() => router.push('/modal/lojas')}
          activeOpacity={0.75}
        >
          <View style={styles.storeBarLeft}>
            <MapPin size={14} color={Colors.primary} />
            <Text style={styles.storeBarText} numberOfLines={1}>
              {getStoreShortLabel(activeStore)}
            </Text>
          </View>
          <View style={styles.storeBarRight}>
            <Text style={styles.storeBarAction}>Trocar loja</Text>
            <ChevronRight size={14} color={Colors.primary} />
          </View>
        </TouchableOpacity>
      )}

      {isLoading || (!data && !isError) ? (
        <View style={styles.skeletonWrap}>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <SkeletonBox width={120} height={36} borderRadius={18} />
            <SkeletonBox width={100} height={36} borderRadius={18} />
          </View>
          {[0, 1, 2, 3].map((i) => (
            <View key={i} style={styles.skeletonCard}>
              <SkeletonBox width={84} height={84} borderRadius={14} />
              <View style={{ flex: 1, gap: 8 }}>
                <SkeletonBox width="70%" height={16} />
                <SkeletonBox width="90%" height={12} />
                <SkeletonBox width="35%" height={16} />
              </View>
            </View>
          ))}
        </View>
      ) : isError ? (
        <EmptyState
          variant="error"
          title={t('loadErrorTitle')}
          description={t('loadErrorSub')}
          actionText={t('retryBtn')}
          onAction={() => {
            refetchStores();
            refetch();
          }}
        />
      ) : (
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={isRefetching}
              onRefresh={() => {
                refetch();
              }}
              tintColor={Colors.primary}
            />
          }
        >
          {/* Aviso de Férias da Unidade (se ativo) */}
          {vacationNotice && (
            <View style={styles.vacationBanner}>
              <CalendarClock size={18} color="#B45309" />
              <View style={{ flex: 1 }}>
                <Text style={styles.vacationTitle}>
                  Em férias ({vacationNotice.startFormatted} a {vacationNotice.endFormatted})
                </Text>
                <Text style={styles.vacationMsg}>{vacationNotice.message}</Text>
              </View>
            </View>
          )}

          {/* Abas de Menu (dinâmicas da API ordenadas por displayOrder) */}
          {menus.length > 0 && (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.menuTabsRow}
            >
              {menus.map((m) => {
                const active = m.id === activeMenuId;
                return (
                  <TouchableOpacity
                    key={m.id}
                    style={[styles.menuTab, active && styles.menuTabActive]}
                    onPress={() => {
                      setSelectedMenuId(m.id);
                      setSelectedCategoryId(null);
                    }}
                    activeOpacity={0.8}
                  >
                    <Text style={[styles.menuTabText, active && styles.menuTabTextActive]}>
                      {getLocalizedName(m)}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          )}

          {/* Filtros de Categoria */}
          {categoriesForMenu.length > 1 && (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.categoryScroll}
            >
              <TouchableOpacity
                style={[styles.catChip, !selectedCategoryId && styles.catChipActive]}
                onPress={() => setSelectedCategoryId(null)}
              >
                <Text style={[styles.catChipText, !selectedCategoryId && styles.catChipTextActive]}>
                  {t('filterAll')}
                </Text>
              </TouchableOpacity>
              {categoriesForMenu.map((cat) => {
                const active = selectedCategoryId === cat.id;
                return (
                  <TouchableOpacity
                    key={cat.id}
                    style={[styles.catChip, active && styles.catChipActive]}
                    onPress={() => setSelectedCategoryId(cat.id)}
                  >
                    <Text style={[styles.catChipText, active && styles.catChipTextActive]}>
                      {getLocalizedName(cat)}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          )}

          {/* Lista de Produtos Reais da Loja */}
          {products.length === 0 ? (
            <EmptyState
              title={t('menuEmpty')}
              description={t('emptyRewardsSub')}
              actionText={t('retryBtn')}
              onAction={refetch}
            />
          ) : (
            <View style={styles.productsList}>
              {products.map((item) => {
                const desc = getLocalizedDesc(item);
                const videoUri = resolveMediaUrl(item.videoUrl);
                const posterOrImage = resolveMediaUrl(item.image || item.videoPoster);
                const weightLabel = formatWeightLabel(item.weightGrams);
                const groupsCount = (item.optionGroups || []).filter(
                  (g) => g.active !== false
                ).length;

                return (
                  <TouchableOpacity
                    key={item.id}
                    style={styles.productCard}
                    onPress={() => setDetailProduct(item)}
                    activeOpacity={0.78}
                  >
                    <View style={styles.mediaBox}>
                      {videoUri ? (
                        <ProductVideoThumb uri={videoUri} />
                      ) : posterOrImage ? (
                        <Image
                          source={{ uri: posterOrImage }}
                          style={styles.productMedia}
                          contentFit="cover"
                          transition={200}
                        />
                      ) : (
                        <View style={styles.mediaFallback}>
                          <UtensilsCrossed size={24} color={Colors.primary} />
                        </View>
                      )}
                      {weightLabel ? (
                        <View style={styles.weightBadge}>
                          <Text style={styles.weightBadgeText}>{weightLabel}</Text>
                        </View>
                      ) : null}
                    </View>

                    <View style={styles.productBody}>
                      <Text style={styles.productTitle} numberOfLines={2}>
                        {getLocalizedName(item)}
                      </Text>
                      {desc ? (
                        <Text style={styles.productDesc} numberOfLines={2}>
                          {desc}
                        </Text>
                      ) : null}
                      <View style={styles.productFooter}>
                        <Text style={styles.productPrice}>{formatEuro(item.precoBase)}</Text>
                        {groupsCount > 0 && (
                          <Text style={styles.productOptionsHint}>Ver opções</Text>
                        )}
                      </View>
                    </View>
                  </TouchableOpacity>
                );
              })}
            </View>
          )}
        </ScrollView>
      )}

      {/* Modal de Detalhes do Produto com optionGroups reais da API */}
      <Modal
        visible={!!detailProduct}
        animationType="slide"
        transparent
        onRequestClose={() => setDetailProduct(null)}
      >
        <View style={styles.modalBackdrop}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setDetailProduct(null)} />
          <View
            style={[
              styles.modalSheet,
              { paddingBottom: Math.max(insets.bottom, 20) },
            ]}
          >
            {detailProduct && (
              <>
                <View style={styles.modalHeader}>
                  <Text style={styles.modalTitle} numberOfLines={2}>
                    {getLocalizedName(detailProduct)}
                  </Text>
                  <Pressable
                    onPress={() => setDetailProduct(null)}
                    hitSlop={16}
                    style={styles.modalCloseBtn}
                    accessibilityRole="button"
                    accessibilityLabel="Fechar detalhes"
                  >
                    <View pointerEvents="none">
                      <X size={20} color={Colors.text} />
                    </View>
                  </Pressable>
                </View>

                <ScrollView
                  showsVerticalScrollIndicator={false}
                  contentContainerStyle={styles.modalBody}
                >
                  <View style={styles.detailMediaBox}>
                    {resolveMediaUrl(detailProduct.videoUrl) ? (
                      <ProductVideoThumb
                        uri={resolveMediaUrl(detailProduct.videoUrl)!}
                        large
                      />
                    ) : resolveMediaUrl(detailProduct.image || detailProduct.videoPoster) ? (
                      <Image
                        source={{
                          uri: resolveMediaUrl(detailProduct.image || detailProduct.videoPoster)!,
                        }}
                        style={styles.detailMedia}
                        contentFit="cover"
                        transition={200}
                      />
                    ) : (
                      <View style={styles.mediaFallback}>
                        <UtensilsCrossed size={32} color={Colors.primary} />
                      </View>
                    )}
                  </View>

                  <View style={styles.detailPriceRow}>
                    <Text style={styles.detailPrice}>
                      {formatEuro(detailProduct.precoBase)}
                    </Text>
                    {formatWeightLabel(detailProduct.weightGrams) && (
                      <View style={styles.detailWeightPill}>
                        <Text style={styles.detailWeightText}>
                          {formatWeightLabel(detailProduct.weightGrams)}
                        </Text>
                      </View>
                    )}
                  </View>

                  {getLocalizedDesc(detailProduct) ? (
                    <Text style={styles.detailDesc}>{getLocalizedDesc(detailProduct)}</Text>
                  ) : null}

                  {sortedDetailGroups.length > 0 && (
                    <View style={styles.groupsWrap}>
                      {sortedDetailGroups.map((group, idx) => {
                        const activeOpts = (group.options || []).filter(
                          (o) => o.active !== false
                        );
                        if (activeOpts.length === 0) return null;
                        const sub = getLocalizedSubtitle(group);
                        return (
                          <View key={group.id || idx} style={styles.groupCard}>
                            <View style={styles.groupHeader}>
                              <Text style={styles.groupTitle}>
                                {getLocalizedName(group)}
                              </Text>
                              {group.maxQty && group.maxQty >= 999 ? (
                                <Text style={styles.groupFreeBadge}>Livre</Text>
                              ) : group.maxQty ? (
                                <Text style={styles.groupQtyBadge}>
                                  Até {group.maxQty}
                                </Text>
                              ) : null}
                            </View>
                            {sub ? <Text style={styles.groupSub}>{sub}</Text> : null}
                            <View style={styles.optionsChipsWrap}>
                              {activeOpts.map((opt, oIdx) => {
                                const extra = Number(opt.price || 0);
                                return (
                                  <View key={opt.id || oIdx} style={styles.optionChip}>
                                    <Text style={styles.optionChipText}>
                                      {getLocalizedName(opt)}
                                      {extra > 0 ? ` (+${formatEuro(extra)})` : ''}
                                    </Text>
                                  </View>
                                );
                              })}
                            </View>
                          </View>
                        );
                      })}
                    </View>
                  )}
                </ScrollView>
              </>
            )}
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  storeBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 10,
    backgroundColor: Colors.primarySurface,
    borderBottomWidth: 1,
    borderBottomColor: Colors.borderLight,
  },
  storeBarLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flex: 1,
  },
  storeBarText: {
    fontSize: 13,
    fontWeight: '700',
    color: Colors.text,
  },
  storeBarRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  storeBarAction: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.primary,
  },
  vacationBanner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    padding: 12,
    borderRadius: 14,
    backgroundColor: '#FFFBEB',
    borderWidth: 1,
    borderColor: '#FCD34D',
    marginBottom: 14,
  },
  vacationTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: '#92400E',
  },
  vacationMsg: {
    fontSize: 12,
    color: '#78350F',
    marginTop: 2,
    lineHeight: 17,
  },
  skeletonWrap: {
    padding: 16,
    gap: 14,
  },
  skeletonCard: {
    flexDirection: 'row',
    gap: 12,
    padding: 12,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: Colors.borderLight,
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 40,
  },
  menuTabsRow: {
    flexDirection: 'row',
    gap: 8,
    paddingBottom: 12,
  },
  menuTab: {
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 14,
    backgroundColor: Colors.primarySurface,
    borderWidth: 1,
    borderColor: Colors.border,
    alignItems: 'center',
  },
  menuTabActive: {
    backgroundColor: Colors.primary,
    borderColor: Colors.primary,
  },
  menuTabText: {
    color: Colors.text,
    fontSize: 14,
    fontWeight: '700',
  },
  menuTabTextActive: {
    color: Colors.textInverse,
  },
  categoryScroll: {
    gap: 8,
    paddingBottom: 12,
  },
  catChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
    backgroundColor: Colors.card,
    borderWidth: 1,
    borderColor: Colors.borderLight,
  },
  catChipActive: {
    backgroundColor: Colors.primarySurface,
    borderColor: Colors.primary,
  },
  catChipText: {
    fontSize: 12,
    fontWeight: '600',
    color: Colors.textSecondary,
  },
  catChipTextActive: {
    color: Colors.primary,
    fontWeight: '700',
  },
  productsList: {
    gap: 12,
  },
  productCard: {
    flexDirection: 'row',
    backgroundColor: Colors.card,
    borderRadius: 16,
    padding: 12,
    gap: 12,
    borderWidth: 1,
    borderColor: Colors.borderLight,
  },
  mediaBox: {
    width: 88,
    height: 88,
    borderRadius: 14,
    overflow: 'hidden',
    backgroundColor: Colors.primarySurface,
    position: 'relative',
  },
  productMedia: {
    width: '100%',
    height: '100%',
  },
  mediaFallback: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.primarySurface,
  },
  weightBadge: {
    position: 'absolute',
    bottom: 5,
    left: 5,
    backgroundColor: 'rgba(255,255,255,0.92)',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 8,
  },
  weightBadgeText: {
    fontSize: 10,
    fontWeight: '800',
    color: Colors.primary,
  },
  productBody: {
    flex: 1,
    justifyContent: 'space-between',
  },
  productTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: Colors.text,
  },
  productDesc: {
    fontSize: 12,
    color: Colors.textSecondary,
    lineHeight: 16,
    marginTop: 2,
  },
  productFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 6,
  },
  productPrice: {
    fontSize: 15,
    fontWeight: '800',
    color: Colors.primary,
  },
  productOptionsHint: {
    fontSize: 11,
    fontWeight: '700',
    color: Colors.primary,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(26, 10, 28, 0.45)',
    justifyContent: 'flex-end',
  },
  modalSheet: {
    backgroundColor: Colors.background,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    maxHeight: '85%',
    overflow: 'hidden',
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: Colors.borderLight,
  },
  modalTitle: {
    flex: 1,
    fontSize: 18,
    fontWeight: '800',
    color: Colors.text,
    marginRight: 12,
  },
  modalCloseBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: Colors.primarySurface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalBody: {
    padding: 20,
    gap: 14,
  },
  detailMediaBox: {
    width: '100%',
    height: 200,
    borderRadius: 18,
    overflow: 'hidden',
    backgroundColor: Colors.primarySurface,
  },
  detailMedia: {
    width: '100%',
    height: '100%',
  },
  detailPriceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  detailPrice: {
    fontSize: 22,
    fontWeight: '800',
    color: Colors.primary,
  },
  detailWeightPill: {
    backgroundColor: Colors.primarySurface,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 10,
  },
  detailWeightText: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.primary,
  },
  detailDesc: {
    fontSize: 14,
    color: Colors.textSecondary,
    lineHeight: 20,
  },
  groupsWrap: {
    gap: 12,
    marginTop: 4,
  },
  groupCard: {
    backgroundColor: Colors.card,
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: Colors.borderLight,
    gap: 6,
  },
  groupHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  groupTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: Colors.text,
    flex: 1,
  },
  groupFreeBadge: {
    fontSize: 11,
    fontWeight: '700',
    color: '#059669',
  },
  groupQtyBadge: {
    fontSize: 11,
    fontWeight: '700',
    color: Colors.textSecondary,
  },
  groupSub: {
    fontSize: 12,
    color: Colors.textSecondary,
  },
  optionsChipsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 4,
  },
  optionChip: {
    backgroundColor: Colors.primarySurface,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  optionChipText: {
    fontSize: 12,
    fontWeight: '600',
    color: Colors.text,
  },
});
