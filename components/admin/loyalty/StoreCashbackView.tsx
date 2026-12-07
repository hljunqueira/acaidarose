'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { toast } from 'sonner';
import { RefreshCw, Search, Plus, CheckCircle2, Clock, XCircle, ArrowRightLeft } from 'lucide-react';

interface StoreCashbackViewProps {
  tenantId: string;
  tenantName?: string;
}

interface StoreOverviewData {
  tenant: { id: string; name: string; city: string | null };
  stats: {
    total_points_issued: number;
    unspent_points_liability: number;
    pending_requests_count: number;
    receivable_clearing_eur: number;
    payable_clearing_eur: number;
  };
  requests: any[];
  transactions: any[];
  clearing: any[];
}

export default function StoreCashbackView({ tenantId, tenantName }: StoreCashbackViewProps) {
  const [data, setData] = useState<StoreOverviewData | null>(null);
  const [loading, setLoading] = useState(true);
  const [subTab, setSubTab] = useState<'REQUESTS' | 'TRANSACTIONS' | 'CLEARING'>('REQUESTS');

  // Formulário de Nova Solicitação de Pontos
  const [showModal, setShowModal] = useState(false);
  const [customerQuery, setCustomerQuery] = useState('');
  const [searchingCustomer, setSearchingCustomer] = useState(false);
  const [foundCustomer, setFoundCustomer] = useState<{
    id: string;
    name: string;
    username: string;
    phone: string;
    points_balance: number;
  } | null>(null);
  const [pointsDelta, setPointsDelta] = useState('');
  const [orderReference, setOrderReference] = useState('');
  const [reason, setReason] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/loyalty/store/overview?tenantId=${encodeURIComponent(tenantId)}`, {
        cache: 'no-store',
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error || 'Erro ao carregar dados de cashback da loja.');
      setData(json);
    } catch (err: any) {
      toast.error(err?.message || 'Não foi possível carregar o painel da loja.');
    } finally {
      setLoading(false);
    }
  }, [tenantId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleSearchCustomer = async () => {
    const q = customerQuery.trim();
    if (q.length < 2) {
      toast.error('Indica o telemóvel, @username ou nome do cliente.');
      return;
    }
    setSearchingCustomer(true);
    setFoundCustomer(null);
    try {
      const res = await fetch(
        `/api/pdv/loyalty/lookup?q=${encodeURIComponent(q)}&tenantId=${encodeURIComponent(tenantId)}`
      );
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error || 'Erro ao pesquisar cliente.');
      if (!json?.customer) {
        toast.error('Nenhum cliente encontrado com estes dados.');
        return;
      }
      setFoundCustomer(json.customer);
    } catch (err: any) {
      toast.error(err?.message || 'Erro ao pesquisar cliente.');
    } finally {
      setSearchingCustomer(false);
    }
  };

  const handleSubmitRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!foundCustomer) {
      toast.error('Pesquisa e seleciona primeiro o cliente.');
      return;
    }
    const pts = Math.round(Number(pointsDelta));
    if (!Number.isFinite(pts) || pts <= 0) {
      toast.error('Indica uma quantidade de pontos maior que 0.');
      return;
    }
    if (reason.trim().length < 4) {
      toast.error('Indica o motivo da solicitação.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/loyalty/point-requests', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tenant_id: tenantId,
          customer_id: foundCustomer.id,
          points_delta: pts,
          order_reference: orderReference.trim() || null,
          reason: reason.trim(),
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error || 'Erro ao enviar solicitação.');
      toast.success('Solicitação enviada para aprovação da Matriz.');
      setShowModal(false);
      setCustomerQuery('');
      setFoundCustomer(null);
      setPointsDelta('');
      setOrderReference('');
      setReason('');
      loadData();
    } catch (err: any) {
      toast.error(err?.message || 'Erro ao enviar solicitação.');
    } finally {
      setSubmitting(false);
    }
  };

  const formatEur = (v: number) =>
    `${Number(v || 0).toFixed(2).replace('.', ',')} €`;

  const formatDate = (iso?: string | null) => {
    if (!iso) return '—';
    return new Date(iso).toLocaleString('pt-PT', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const stats = data?.stats;
  const netClearing = (stats?.receivable_clearing_eur || 0) - (stats?.payable_clearing_eur || 0);
  const resolvedStoreName = data?.tenant?.name || tenantName || 'Minha Loja';

  return (
    <div className="space-y-6">
      {/* Cabeçalho */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Cashback & Solicitações</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Unidade: <span className="font-semibold text-slate-700">{resolvedStoreName}</span> — visualização isolada aos movimentos e solicitações desta loja.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={loadData}
            disabled={loading}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            Atualizar
          </button>
          <button
            type="button"
            onClick={() => setShowModal(true)}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-purple-700 hover:bg-purple-800 text-white text-sm font-semibold shadow-sm transition-colors"
          >
            <Plus className="w-4 h-4" />
            Solicitar Pontos
          </button>
        </div>
      </div>

      {/* KPIs da Loja */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl border border-slate-200 p-4">
          <p className="text-xs font-medium text-slate-500 uppercase tracking-wide">Pontos Emitidos na Loja</p>
          <p className="text-2xl font-bold text-slate-900 mt-1">
            {(stats?.total_points_issued || 0).toLocaleString('pt-PT')} pts
          </p>
          <p className="text-xs text-slate-500 mt-1">
            Em aberto (FIFO): {(stats?.unspent_points_liability || 0).toLocaleString('pt-PT')} pts
          </p>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-4">
          <p className="text-xs font-medium text-slate-500 uppercase tracking-wide">Solicitações Pendentes</p>
          <p className="text-2xl font-bold text-amber-600 mt-1">
            {stats?.pending_requests_count || 0}
          </p>
          <p className="text-xs text-slate-500 mt-1">A aguardar aprovação da Matriz</p>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-4">
          <p className="text-xs font-medium text-slate-500 uppercase tracking-wide">A Receber (Compensação B2B)</p>
          <p className="text-2xl font-bold text-emerald-700 mt-1">
            {formatEur(stats?.receivable_clearing_eur || 0)}
          </p>
          <p className="text-xs text-slate-500 mt-1">Vouchers de outras lojas entregues aqui</p>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-4">
          <p className="text-xs font-medium text-slate-500 uppercase tracking-wide">Saldo Líquido B2B Pendente</p>
          <p className={`text-2xl font-bold mt-1 ${netClearing >= 0 ? 'text-emerald-700' : 'text-rose-700'}`}>
            {netClearing >= 0 ? '+' : ''}{formatEur(netClearing)}
          </p>
          <p className="text-xs text-slate-500 mt-1">
            A pagar: {formatEur(stats?.payable_clearing_eur || 0)}
          </p>
        </div>
      </div>

      {/* Abas */}
      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-2">
        <button
          type="button"
          onClick={() => setSubTab('REQUESTS')}
          className={`px-4 py-2 rounded-xl text-sm font-semibold transition-colors ${
            subTab === 'REQUESTS'
              ? 'bg-purple-700 text-white'
              : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          Solicitações de Pontos
          {(stats?.pending_requests_count || 0) > 0 && (
            <span className="ml-2 px-1.5 py-0.5 text-xs rounded-full bg-amber-400 text-slate-900 font-bold">
              {stats?.pending_requests_count}
            </span>
          )}
        </button>
        <button
          type="button"
          onClick={() => setSubTab('TRANSACTIONS')}
          className={`px-4 py-2 rounded-xl text-sm font-semibold transition-colors ${
            subTab === 'TRANSACTIONS'
              ? 'bg-purple-700 text-white'
              : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          Movimentos da Loja
        </button>
        <button
          type="button"
          onClick={() => setSubTab('CLEARING')}
          className={`px-4 py-2 rounded-xl text-sm font-semibold transition-colors ${
            subTab === 'CLEARING'
              ? 'bg-purple-700 text-white'
              : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          Compensação B2B da Loja
        </button>
      </div>

      {/* Conteúdo das Abas */}
      {loading && !data ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-sm text-slate-500">
          A carregar dados de cashback da loja...
        </div>
      ) : subTab === 'REQUESTS' ? (
        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-slate-900">Solicitações Enviadas à Matriz</h2>
              <p className="text-xs text-slate-500">
                Quando um cliente não acumula pontos no momento da venda, solicita o crédito aqui para validação da Matriz.
              </p>
            </div>
          </div>
          {!data?.requests?.length ? (
            <div className="p-10 text-center text-sm text-slate-500">
              Ainda não existem solicitações de pontos registadas para esta loja.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-slate-50 text-slate-500 text-xs uppercase">
                  <tr>
                    <th className="px-4 py-3 text-left">Data</th>
                    <th className="px-4 py-3 text-left">Cliente</th>
                    <th className="px-4 py-3 text-right">Pontos</th>
                    <th className="px-4 py-3 text-left">Referência / Motivo</th>
                    <th className="px-4 py-3 text-left">Estado</th>
                    <th className="px-4 py-3 text-left">Resposta Matriz</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {data.requests.map((r) => (
                    <tr key={r.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3 text-xs text-slate-500 whitespace-nowrap">
                        {formatDate(r.created_at)}
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-semibold text-slate-900">{r.customer_name}</div>
                        <div className="text-xs text-slate-500">
                          {r.customer_username} • {r.customer_phone}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-right font-bold text-purple-700 whitespace-nowrap">
                        +{r.points_delta} pts
                      </td>
                      <td className="px-4 py-3 max-w-xs">
                        {r.order_reference && (
                          <span className="inline-block text-[11px] font-mono bg-slate-100 text-slate-700 px-1.5 py-0.5 rounded mr-1.5">
                            {r.order_reference}
                          </span>
                        )}
                        <span className="text-slate-700">{r.reason}</span>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        {r.status === 'PENDING' && (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-amber-100 text-amber-800">
                            <Clock className="w-3.5 h-3.5" /> Pendente
                          </span>
                        )}
                        {r.status === 'APPROVED' && (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-800">
                            <CheckCircle2 className="w-3.5 h-3.5" /> Aprovada
                          </span>
                        )}
                        {r.status === 'REJECTED' && (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-rose-100 text-rose-800">
                            <XCircle className="w-3.5 h-3.5" /> Rejeitada
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-500">
                        {r.reviewed_at ? (
                          <div>
                            <div className="font-medium text-slate-700">{r.reviewed_by_name || 'Matriz'}</div>
                            {r.review_notes && <div className="text-slate-500">{r.review_notes}</div>}
                          </div>
                        ) : (
                          '—'
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      ) : subTab === 'TRANSACTIONS' ? (
        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100">
            <h2 className="text-base font-bold text-slate-900">Movimentos de Pontos desta Loja</h2>
            <p className="text-xs text-slate-500">
              Registo de pontos acumulados e resgatados com origem nesta unidade.
            </p>
          </div>
          {!data?.transactions?.length ? (
            <div className="p-10 text-center text-sm text-slate-500">
              Sem movimentos de pontos registados para esta loja.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-slate-50 text-slate-500 text-xs uppercase">
                  <tr>
                    <th className="px-4 py-3 text-left">Data</th>
                    <th className="px-4 py-3 text-left">Cliente</th>
                    <th className="px-4 py-3 text-left">Descrição</th>
                    <th className="px-4 py-3 text-right">Pontos</th>
                    <th className="px-4 py-3 text-right">Saldo FIFO</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {data.transactions.map((tx) => (
                    <tr key={tx.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3 text-xs text-slate-500 whitespace-nowrap">
                        {formatDate(tx.created_at)}
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-semibold text-slate-900">{tx.customer_name}</div>
                        <div className="text-xs text-slate-500">{tx.customer_username}</div>
                      </td>
                      <td className="px-4 py-3 text-slate-700">{tx.description}</td>
                      <td className={`px-4 py-3 text-right font-bold whitespace-nowrap ${
                        tx.type === 'CREDIT' ? 'text-emerald-700' : 'text-rose-700'
                      }`}>
                        {tx.type === 'CREDIT' ? '+' : '-'}{tx.points} pts
                      </td>
                      <td className="px-4 py-3 text-right text-xs text-slate-500 whitespace-nowrap">
                        {tx.type === 'CREDIT' ? `${tx.remaining_points ?? 0} pts` : '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100 flex items-center gap-2">
            <ArrowRightLeft className="w-4 h-4 text-purple-700" />
            <div>
              <h2 className="text-base font-bold text-slate-900">Compensação Interlojas (B2B)</h2>
              <p className="text-xs text-slate-500">
                Quando um cliente acumula pontos numa loja e resgata noutra, a Matriz gere a compensação financeira entre as unidades.
              </p>
            </div>
          </div>
          {!data?.clearing?.length ? (
            <div className="p-10 text-center text-sm text-slate-500">
              Sem lançamentos de compensação interlojas para esta unidade.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-slate-50 text-slate-500 text-xs uppercase">
                  <tr>
                    <th className="px-4 py-3 text-left">Data</th>
                    <th className="px-4 py-3 text-left">Voucher / Prémio</th>
                    <th className="px-4 py-3 text-left">Origem dos Pontos</th>
                    <th className="px-4 py-3 text-left">Entrega do Prémio</th>
                    <th className="px-4 py-3 text-right">Pontos</th>
                    <th className="px-4 py-3 text-right">Valor B2B</th>
                    <th className="px-4 py-3 text-left">Estado</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {data.clearing.map((s) => {
                    const isReceivable = s.redeeming_tenant_id === data.tenant.id;
                    return (
                      <tr key={s.id} className="hover:bg-slate-50/70">
                        <td className="px-4 py-3 text-xs text-slate-500 whitespace-nowrap">
                          {formatDate(s.created_at)}
                        </td>
                        <td className="px-4 py-3">
                          <div className="font-mono font-bold text-purple-700 text-xs">{s.voucher_code}</div>
                          <div className="text-xs text-slate-600">{s.reward_name || 'Prémio'}</div>
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-700">{s.issuing_tenant_name || '—'}</td>
                        <td className="px-4 py-3 text-xs text-slate-700">{s.redeeming_tenant_name || '—'}</td>
                        <td className="px-4 py-3 text-right text-xs text-slate-600">
                          {s.points_covered || 0} pts
                        </td>
                        <td className={`px-4 py-3 text-right font-bold whitespace-nowrap ${
                          s.status === 'NEEDS_COST_REVIEW'
                            ? 'text-amber-700'
                            : isReceivable
                              ? 'text-emerald-700'
                              : 'text-rose-700'
                        }`}>
                          {s.status === 'NEEDS_COST_REVIEW'
                            ? 'Em revisão'
                            : `${isReceivable ? '+' : '-'}${formatEur(s.cost_amount)}`}
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap">
                          {s.status === 'SETTLED_IN_ROYALTIES' ? (
                            <span className="px-2 py-0.5 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-800">
                              Liquidado
                            </span>
                          ) : s.status === 'NEEDS_COST_REVIEW' ? (
                            <span className="px-2 py-0.5 rounded-full text-xs font-semibold bg-amber-100 text-amber-800">
                              Aguardando CMV (Matriz)
                            </span>
                          ) : (
                            <span className="px-2 py-0.5 rounded-full text-xs font-semibold bg-slate-100 text-slate-700">
                              Pendente
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Modal: Nova Solicitação de Pontos */}
      {showModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-xl border border-slate-200 w-full max-w-lg overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
              <div>
                <h3 className="text-lg font-bold text-slate-900">Solicitar Pontos para Cliente</h3>
                <p className="text-xs text-slate-500">
                  A solicitação fica associada a {resolvedStoreName} e será validada pela Matriz.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="text-slate-400 hover:text-slate-600 text-sm font-semibold px-2 py-1"
              >
                Fechar
              </button>
            </div>

            <form onSubmit={handleSubmitRequest} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Pesquisar Cliente (telemóvel ou @username)
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={customerQuery}
                    onChange={(e) => setCustomerQuery(e.target.value)}
                    placeholder="Ex: +351912345678 ou @cliente"
                    className="flex-1 rounded-xl border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-purple-500"
                  />
                  <button
                    type="button"
                    onClick={handleSearchCustomer}
                    disabled={searchingCustomer}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-900 text-white text-sm font-semibold"
                  >
                    <Search className="w-4 h-4" />
                    {searchingCustomer ? 'A procurar...' : 'Procurar'}
                  </button>
                </div>
                {foundCustomer && (
                  <div className="mt-2.5 p-3 rounded-xl bg-purple-50 border border-purple-200 flex items-center justify-between">
                    <div>
                      <div className="text-sm font-bold text-purple-950">{foundCustomer.name}</div>
                      <div className="text-xs text-purple-700">
                        {foundCustomer.username} • {foundCustomer.phone}
                      </div>
                    </div>
                    <div className="text-xs font-bold text-purple-900 bg-white px-2.5 py-1 rounded-lg border border-purple-200">
                      {foundCustomer.points_balance} pts
                    </div>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Quantidade de Pontos *
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={50000}
                    required
                    value={pointsDelta}
                    onChange={(e) => setPointsDelta(e.target.value)}
                    placeholder="Ex: 15"
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-purple-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Referência do Pedido / Talão
                  </label>
                  <input
                    type="text"
                    value={orderReference}
                    onChange={(e) => setOrderReference(e.target.value)}
                    placeholder="Ex: Pedido #42"
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-purple-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Motivo da Solicitação *
                </label>
                <textarea
                  rows={3}
                  required
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="Ex: Cliente esqueceu-se de apresentar o QR Code no balcão na compra de 15,00 €."
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-purple-500"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={submitting || !foundCustomer}
                  className="px-4 py-2 rounded-xl bg-purple-700 hover:bg-purple-800 disabled:opacity-50 text-white text-sm font-semibold"
                >
                  {submitting ? 'A enviar...' : 'Enviar para Matriz'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
