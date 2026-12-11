import { NextResponse } from 'next/server';

export const dynamic = 'force-static';

/**
 * Apple App Site Association (AASA) — Universal Links para Açaí da Rose Cashback (iOS)
 * Servido obrigatoriamente com Content-Type: application/json e sem redirect.
 */
export async function GET() {
  const payload = {
    applinks: {
      details: [
        {
          appIDs: ['6H7Q2574TW.pt.acaidarose.fidelidade'],
          components: [
            {
              '/': '/convite/*',
              comment: 'Links de convite de amigos do Açaí da Rose Cashback',
            },
          ],
        },
      ],
    },
  };

  return NextResponse.json(payload, {
    status: 200,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'public, max-age=3600',
    },
  });
}
