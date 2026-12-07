'use client'

import React from 'react'
import { Order } from '@/types'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { formatCurrency, formatOrderNumber } from '@/lib/i18n/formatters'
import { CheckCircle2, Printer } from 'lucide-react'
import { QRCodeSVG } from 'qrcode.react'
import { generateOrderReceiptUrl } from '@/lib/services/qrCodeService'

export interface OrderReceiptLoyaltySummary {
  customerName: string
  pointsCredited: number
  newBalance: number
}

interface OrderReceiptModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  order: Order | null
  loyaltySummary?: OrderReceiptLoyaltySummary | null
  onNewOrder: () => void
}

export default function OrderReceiptModal({
  open,
  onOpenChange,
  order,
  loyaltySummary,
  onNewOrder,
}: OrderReceiptModalProps) {
  if (!order) return null

  const receiptUrl = generateOrderReceiptUrl(order.id)

  const handlePrint = () => {
    const loyaltyParams = loyaltySummary
      ? `&lp=${encodeURIComponent(String(loyaltySummary.pointsCredited))}&lb=${encodeURIComponent(String(loyaltySummary.newBalance))}`
      : ''
    const win = window.open(`/receipt/${order.id}?print=true${loyaltyParams}`, '_blank', 'width=400,height=600')
    if (!win) {
      window.location.href = `/receipt/${order.id}?print=true${loyaltyParams}`
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-sm p-6 text-center">
        <DialogHeader className="flex flex-col items-center">
          <div className="h-12 w-12 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mb-2">
            <CheckCircle2 className="h-7 w-7" />
          </div>
          <DialogTitle className="text-lg font-bold">Comanda Registada!</DialogTitle>
          <DialogDescription className="text-xs">
            Comanda <b className="text-foreground">{formatOrderNumber(order.orderNumber)}</b> finalizada com sucesso.
          </DialogDescription>
        </DialogHeader>

        <div className="my-3 p-3 bg-muted/30 rounded-xl border flex flex-col items-center">
          <div className="p-2 bg-white rounded-lg shadow-sm mb-2 border">
            <QRCodeSVG value={receiptUrl} size={110} level="M" />
          </div>
          <div className="text-[11px] text-muted-foreground">QR Code da comanda</div>
          <div className="font-bold text-sm text-purple-700 mt-1">{formatCurrency(order.total)}</div>

          {loyaltySummary && (
            <div className="mt-2.5 w-full pt-2.5 border-t border-purple-200/70 text-xs">
              <div className="font-bold text-purple-900">
                Cashback · {loyaltySummary.customerName}
              </div>
              <div className="font-mono font-black text-emerald-700 mt-0.5">
                +{loyaltySummary.pointsCredited} pts ganhos · Saldo: {loyaltySummary.newBalance} pts
              </div>
            </div>
          )}
        </div>

        <DialogFooter className="flex flex-col sm:flex-row gap-2">
          <Button variant="outline" size="sm" onClick={handlePrint} className="w-full text-xs font-bold gap-1.5">
            <Printer className="h-3.5 w-3.5" />
            <span>Imprimir Talão</span>
          </Button>
          <Button size="sm" onClick={onNewOrder} className="w-full text-xs font-bold bg-purple-600 hover:bg-purple-700 cursor-pointer">
            <span>Novo Pedido</span>
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
