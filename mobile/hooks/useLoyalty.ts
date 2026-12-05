import { useCallback, useEffect, useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/services/api';
import { authStorage } from '@/services/authStorage';
import { useAuth } from './useAuth';

export interface CampaignItem {
  id: string;
  tenant_id?: string | null;
  campaign_type: 'MULTIPLIER' | 'HIGHLIGHT' | 'AD';
  title: string;
  subtitle?: string | null;
  description?: string | null;
  content?: string | null;
  multiplier: number;
  banner_url: string | null;
  link_url?: string | null;
  start_date?: string;
  end_date?: string;
}

export interface RewardItem {
  id: string;
  name: string;
  description: string | null;
  points_cost: number;
  category: string;
  image_url: string | null;
  preco_base?: number | null;
  weight_grams?: number | null;
}

export interface VoucherItem {
  id: string;
  voucher_code: string;
  status: 'ACTIVE' | 'REDEEMED' | 'EXPIRED' | 'REFUNDED';
  expires_at: string;
  redeemed_at: string | null;
  reward?: {
    name: string;
    points_cost: number;
    category: string;
    image_url: string | null;
  };
}

export interface TransactionItem {
  id: string;
  type: 'CREDIT' | 'DEBIT';
  points: number;
  description: string;
  status: string;
  created_at: string;
  tenant_id?: string;
  tenant_name?: string | null;
  tenant_city?: string | null;
}

const TX_PAGE_SIZE = 30;

export function useLoyalty() {
  const queryClient = useQueryClient();
  const { activeStoreId, isAuthenticated, customer, updatePointsBalance } = useAuth();
  const [redeemingRewardId, setRedeemingRewardId] = useState<string | null>(null);
  const [cachedVouchers, setCachedVouchers] = useState<VoucherItem[]>([]);
  const [extraTransactions, setExtraTransactions] = useState<TransactionItem[]>([]);
  const [hasMoreTransactions, setHasMoreTransactions] = useState(false);
  const [isLoadingMoreTransactions, setIsLoadingMoreTransactions] = useState(false);

  // Hidrata cache local de vouchers ativos para contingência offline no balcão
  useEffect(() => {
    if (!isAuthenticated) {
      setCachedVouchers([]);
      return;
    }
    authStorage
      .getCachedVouchers()
      .then((list) => setCachedVouchers(list as VoucherItem[]))
      .catch(() => {});
  }, [isAuthenticated, customer?.id]);

  // 1. Catálogo de Prémios Ativos da loja selecionada
  const rewardsQuery = useQuery({
    queryKey: ['loyalty_rewards', activeStoreId],
    queryFn: async () => {
      const res = await api.get('/api/loyalty/rewards', {
        params: activeStoreId ? { tenantId: activeStoreId } : undefined,
      });
      return res.data as {
        rewards: RewardItem[];
        campaign: {
          title: string;
          multiplier: number;
          description?: string | null;
          banner_url: string | null;
        } | null;
        campaigns?: CampaignItem[];
        referral?: {
          enabled: boolean;
          bonus_points: number;
        };
      };
    },
    staleTime: 1000 * 30,
    refetchInterval: 1000 * 60,
    refetchOnWindowFocus: true,
  });

  // 2. Vouchers do Cliente (só quando autenticado) com persistência offline dos ativos
  const vouchersQuery = useQuery({
    queryKey: ['loyalty_vouchers', customer?.id],
    enabled: isAuthenticated,
    queryFn: async () => {
      const res = await api.get('/api/loyalty/vouchers');
      const list = (res.data?.vouchers || []) as VoucherItem[];
      const activeOnly = list.filter(
        (v) => v.status === 'ACTIVE' && new Date(v.expires_at) > new Date()
      );
      authStorage.saveCachedVouchers(activeOnly).catch(() => {});
      return list;
    },
    staleTime: 1000 * 15,
    refetchInterval: isAuthenticated ? 1000 * 30 : false,
    refetchOnWindowFocus: true,
  });

  // 3. Extrato de Transações (com suporte a paginação incremental)
  const transactionsQuery = useQuery({
    queryKey: ['loyalty_transactions', customer?.id],
    enabled: isAuthenticated,
    queryFn: async () => {
      const res = await api.get('/api/loyalty/transactions', {
        params: { limit: TX_PAGE_SIZE, offset: 0 },
      });
      if (res.data?.balance !== undefined) {
        updatePointsBalance(res.data.balance);
      }
      const list = (res.data?.transactions || []) as TransactionItem[];
      setExtraTransactions([]);
      setHasMoreTransactions(list.length >= TX_PAGE_SIZE);
      return {
        balance: res.data?.balance ?? 0,
        transactions: list,
      };
    },
    staleTime: 1000 * 15,
    refetchInterval: isAuthenticated ? 1000 * 30 : false,
    refetchOnWindowFocus: true,
  });

  const loadMoreTransactions = useCallback(async () => {
    if (!isAuthenticated || isLoadingMoreTransactions || !hasMoreTransactions) return;
    const baseList = transactionsQuery.data?.transactions || [];
    const offset = baseList.length + extraTransactions.length;
    try {
      setIsLoadingMoreTransactions(true);
      const res = await api.get('/api/loyalty/transactions', {
        params: { limit: TX_PAGE_SIZE, offset },
      });
      const nextBatch = (res.data?.transactions || []) as TransactionItem[];
      if (nextBatch.length > 0) {
        setExtraTransactions((prev) => {
          const existingIds = new Set([...baseList.map((t) => t.id), ...prev.map((t) => t.id)]);
          const unique = nextBatch.filter((t) => !existingIds.has(t.id));
          return [...prev, ...unique];
        });
      }
      setHasMoreTransactions(nextBatch.length >= TX_PAGE_SIZE);
    } catch {
      // mantém estado atual em falha de rede
    } finally {
      setIsLoadingMoreTransactions(false);
    }
  }, [
    isAuthenticated,
    isLoadingMoreTransactions,
    hasMoreTransactions,
    transactionsQuery.data?.transactions,
    extraTransactions.length,
  ]);

  // 4. Mutação de Resgate de Prémio
  const redeemMutation = useMutation({
    mutationFn: async (rewardId: string) => {
      setRedeemingRewardId(rewardId);
      const res = await api.post('/api/loyalty/rewards/redeem', {
        reward_id: rewardId,
        tenant_id: activeStoreId || undefined,
      });
      return res.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['loyalty_vouchers'] });
      queryClient.invalidateQueries({ queryKey: ['loyalty_transactions'] });
    },
    onSettled: () => {
      setRedeemingRewardId(null);
    },
  });

  const allVouchers =
    vouchersQuery.data !== undefined ? vouchersQuery.data : cachedVouchers;
  const activeVouchers = allVouchers.filter(
    (v) => v.status === 'ACTIVE' && new Date(v.expires_at) > new Date()
  );
  const combinedTransactions = [
    ...(transactionsQuery.data?.transactions || []),
    ...extraTransactions,
  ];

  return {
    rewards: rewardsQuery.data?.rewards || [],
    campaign: rewardsQuery.data?.campaign || null,
    campaigns: rewardsQuery.data?.campaigns || [],
    referralConfig: rewardsQuery.data?.referral ?? { enabled: false, bonus_points: 10 },
    isLoadingRewards: rewardsQuery.isLoading,
    isRefetchingRewards: rewardsQuery.isRefetching,
    isErrorRewards: rewardsQuery.isError,
    refetchRewards: rewardsQuery.refetch,

    vouchers: allVouchers,
    activeVouchers,
    isOfflineVouchersCache: vouchersQuery.isError && cachedVouchers.length > 0,
    isLoadingVouchers: vouchersQuery.isLoading && cachedVouchers.length === 0,
    isRefetchingVouchers: vouchersQuery.isRefetching,
    isErrorVouchers: vouchersQuery.isError,
    refetchVouchers: vouchersQuery.refetch,

    transactions: combinedTransactions,
    balance: transactionsQuery.data?.balance ?? customer?.points_balance ?? 0,
    hasMoreTransactions,
    isLoadingMoreTransactions,
    loadMoreTransactions,
    isLoadingTransactions: transactionsQuery.isLoading,
    isRefetchingTransactions: transactionsQuery.isRefetching,
    isErrorTransactions: transactionsQuery.isError,
    refetchTransactions: transactionsQuery.refetch,

    redeemReward: redeemMutation.mutateAsync,
    isRedeeming: redeemMutation.isPending,
    redeemingRewardId,
  };
}
