# SCRATCHPAD - Status de Implementação

## [Status Atual: 21/12/2026]

### Fluxo de Pedido no QR Code (`/menu`) — Abertura Automática do Pedido, Seletor Rápido Interno & Rótulos PT-PT:
- `app/menu/page.tsx`: unificado `handleAddToCart()` para `CustomerProductDetail`, `CustomerMenuHome` e `CustomerItemDetailModal`, abrindo automaticamente o modal **O Seu Pedido** (`setCartOpen(true)`). Adicionados `handleQuickAddProduct()` (soma itens simples na hora, incrementando quantidade se idêntico) e `handleCustomizeFromCart()` (abre customizador e retorna automaticamente ao pedido).
- `components/menu/CartQuickAddView.tsx`: seletor rápido interno da ementa com pesquisa, abas dinâmicas dos menus do PostgreSQL, adição em 1 toque (`+ Adicionar`) para itens simples e `Personalizar` para recipientes/itens com opções.
- `components/menu/CustomerCartSheet.tsx`:
  - Nova vista interna `ADD_ITEMS` acionada por **`+ Adicionar mais itens`** (com cabeçalho `← Adicionar ao Pedido` e rodapé `Ver Ementa` + `Voltar ao Pedido (N · €)`).
  - Faixa discreta de confirmação pendente no topo do pedido (*"Falta apenas confirmar abaixo para enviar o seu pedido."*, PT/EN/ES).
  - Rodapé do carrinho com **`Ver Ementa`** (eliminando duplicidade com `+ Adicionar mais itens`) e **`Concluir Pedido no Balcão`**.
  - Ocultada a caixa branca vazia de detalhes nos cards sem acompanhamentos/observações selecionados.
  - Sanitização do subtítulo da loja via `getDisplayStoreLocation()` (remove `Loja 1 -` / `(Matriz)`) e uso de `tableLabel` (suporta `Esplanada` e `Balcão`).
- `components/menu/CustomerBottomNav.tsx`: CTA flutuante atualizado de `Ver Pedido` para **`Finalizar Pedido`** com `formatCurrency(cartTotal)` e rótulos PT-PT na barra inferior (`Cardápio` → `Ementa`, `Buscar` → `Pesquisar`) com suporte PT/EN/ES.
- `components/admin/company/StoreCompanySettingsView.tsx`: adicionado switch ON/OFF (`Aberto` / `Fechado`) por dia em `Horário de Funcionamento Semanal`, gravando `openingHours[day].closed` e preservando horários anteriores ao reativar.

---

## [Status Anterior: 07/12/2026]

### Implementação Concluída (5 Frentes — Impressão, Zero Fallbacks, Segurança PDV, Clearing FIFO & Solicitações por Loja):
1. **Impressão Térmica & Recibos (Frente 1)**:
   - Corrigido vazamento de HTML no rodapé após clicar em "Imprimir" (`KitchenOrderPrintModal.tsx` + `#kitchen-print-mount { display: none !important }` permanente em `app/globals.css` + limpeza em `afterprint`/unmount).
   - Criado `encodeWin1252()` (`€ -> 0x80`, `• -> 0x95`, remove emojis) e `isEmptySectionPayload()` em `lib/printers/escposBuilder.ts`, aplicados em `serverPrintQueueService.ts`, `autoPrintService.ts` e `app/api/printers/agent/jobs/route.ts`.
   - Corrigido corte duplo em `PrinterSettingsView.tsx`, rótulos de `app/receipt/[id]/page.tsx`, corte de impressão em `TableThermalReceiptDialog.tsx` e fallback de popup em `OrderReceiptModal.tsx`.
2. **Remoção de Fallbacks Estáticos & Segurança PDV (Frentes 2 e 3)**:
   - Removidos `estimatedCmv = 2.0`, telefones fictícios (`+351 912 345 678`, `+351 911 050 264`), UUID padrão hardcoded em `ordersRepository.ts`, autor fictício em `orders/[id]/route.ts` e fallbacks estáticos de FAQ/Termos/Privacidade em `CashbackManagementView.tsx`.
   - Blindados `/api/pdv/loyalty/credit`, `/api/pdv/loyalty/redeem-voucher`, `/api/pdv/loyalty/lookup` e `/api/orders/[id]` com `getAuthorizedTenantId()`, `user.id` do servidor, checagem de `disabled_tenant_ids`, `cashback_enabled` real por produto e estorno automático de pontos ao cancelar/excluir pedidos.
3. **Rastreio FIFO por Loja de Origem & Compensação B2B — Opção A (Frente 4)**:
   - Criada migração idempotente `scripts/migrations/create_loyalty_multistore_clearing.sql` + `scripts/migrate_loyalty_multistore_clearing.js` (aguardando execução na VPS).
   - `loyaltyRepository.ts`: `remaining_points` FIFO, tabela `loyalty_voucher_point_allocations`, snapshot imutável de pontos/CMV no voucher, clearing B2B proporcional usando `clearing_cost_eur` por prémio (ou `NEEDS_COST_REVIEW` se vazio — zero `2,00 €`), `FOR UPDATE OF v SKIP LOCKED` no estorno de vouchers expirados restaurando lotes originais, e `reverseOrderLoyaltyPoints()`.
   - Aba `Compensação B2B` reexibida em `CashbackManagementView.tsx` com saldo líquido por loja e definição inline de CMV para `NEEDS_COST_REVIEW`.
4. **Solicitações de Pontos Isoladas por Loja (Frente 5)**:
   - Criados `/api/loyalty/point-requests` (`GET`/`POST`/`PATCH` com isolamento estrito por `user.tenantId` para `TENANT_ADMIN` e aprovação atômica pela Matriz) e `/api/loyalty/store/overview`.
   - Criado `components/admin/loyalty/StoreCashbackView.tsx` para `TENANT_ADMIN` (3 abas: Solicitações, Movimentos da Loja, Compensação B2B da Loja), integrado em `AppSidebar.tsx` e `app/page.tsx`, e adicionada aba `Solicitações` em `CashbackManagementView.tsx` para a Matriz.

---

## [Histórico: 22/11/2026]

### Evoluções, Correções & Validações em Produção Live (Últimos Commits `37fc68ea`, `0aba04f8`, `ca13a1a5`, `c88ff78c`, `917008a3`):

1. **Ordem Dinâmica dos Opcionais (100% Definida pela Franqueadora)**:
   - Não existe sequência rígida ou padrão estático no código: a exibição respeita estritamente o `display_order` configurado livremente pela Franqueadora no painel administrativo (`product_option_models` e `option_groups`).
   - `CustomerProductDetail.tsx` e `PDVItemOptionsModal.tsx` realizam ordenação puramente baseada no `displayOrder` configurado no banco de dados, garantindo que o cardápio e o PDV sigam sempre e exclusivamente a ordem determinada pela Franqueadora.

2. **Preços de Opcionais 100% Configuráveis no Painel (Commit `c88ff78c`)**:
   - Eliminadas quaisquer regras rígidas ou escalas proporcionais fixas no código (zero hardcode por peso).
   - `productsRepository.ts`, `CustomerProductDetail.tsx` e `PDVView.tsx` leem diretamente os valores definidos pelo administrador no modelo de opções ou customizados por produto (`customProdPrice ?? opt.price ?? canonicalModel.additional_price ?? 0`), garantindo precificação configurável com total liberdade para a Franqueadora.

3. **Visibilidade e Pausa de Itens 100% Dinâmica por Loja (Commit `917008a3`)**:
   - O controle de visibilidade no `ProductEditDialog.tsx` preserva com exatidão o estado `active: opt.active !== false` configurado pelo operador, sem loops agressivos.
   - `updateOptionModel` preserva preços e configurações de opções sem sobrescrever silenciosamente os containers.
   - `toggleStoreItemStatus` no backend sincroniza os overrides de disponibilidade e visibilidade simultaneamente por ID, nome e código do item (ex: `FRU-004`) na tabela `store_product_overrides` por `tenant_id`.
   - A resolução de catálogo (`productsRepository.ts`) avalia todos os overrides ativos da loja (`matchedOverrides.some(...)`), garantindo que ativar ou pausar qualquer opcional reflita de imediato no cardápio e no PDV daquela unidade.

4. **PDV com Etapas Dinâmicas & Sem Preview Fixo (Commit `c88ff78c`)**:
   - O fluxo de montagem do PDV (`PDVView.tsx`, `StepIndicator.tsx`, `ToppingSelector.tsx`) adapta-se dinamicamente às etapas e grupos do modelo de opções configurados no banco, sem passos fixos ou restrições artificiais.

5. **Central de Ajuda e Manuais Interativos (Commits `ca13a1a5`, `0aba04f8`, `37fc68ea`)**:
   - Editor em tela cheia (Full-Screen) com Live Preview interativo, callouts visuais e categorias em destaque.
   - Mockups de tela em HTML estilizados com barra de janela (Window Frame Mockup) de alta definição.
   - Correção na troca de perfis e sincronização de token na URL.
   - Controles Super Admin: visualização de dados dos votantes, exclusão individual de feedbacks e reset de votos por manual.

6. **Módulo de Fidelidade & Cashback Próprio (Arquitetura Multi-Tenant & Banco 100% Zerado)**:
   - Plataforma S2Cashback mapeada e substituída (economia de 184,38 €/mês).
   - Banco de dados inicia **100% ZERADO** (zero seeds, zero dados pré-populados de prêmios, regras ou campanhas).
   - **Zero Campanhas Hardcoded**: "Convidar" e "Segunda Dobrada" NÃO são implementadas de forma rígida no código. Em seu lugar, existe um motor genérico de campanhas, multiplicadores e códigos promocionais configurável sob demanda no painel administrativo pela Franqueadora.
   - Pontuação exclusiva para Açaí (produtos com `cashback_enabled: true`), ignorando café, lanches e bebidas industriais. No gerenciamento administrativo, consome diretamente a API do catálogo (`GET /api/products?tenantId=...`) para incluir produtos e prêmios reais sem duplicidade.
   - Integração relacional estrita: 100% amarrada à tabela existente `tenants` (`tenant_id UUID REFERENCES tenants(id)`), com Matriz Figueira da Foz como sede oficial (`is_headquarters = true`, ID `11111111-1111-1111-1111-111111111111`). Zero tabelas de lojas duplicadas ou mocks fictícios.
   - PDR Oficial e Especificação de Integração atualizados em `docs/PDR_MOBILE_CASHBACK_E_INTEGRACAO_ADMIN.md` (Versão 2.1).
   - **Governança Centralizada (Franqueadora) vs. Operação Restrita (Lojas)**: Definida a matriz estrita de permissões. A Franqueadora (`FRANCHISOR_ADMIN`) tem controle absoluto sobre catálogo de prêmios, custos em pontos, campanhas da rede, ativação de módulos e compensação financeira B2B (Clearing). O administrador da loja (`TENANT_ADMIN`) possui interface operacional simplificada em 2 abas, sem acesso a regras ou prêmios: apenas atende clientes locais, dá baixa manual em vouchers (`REDEEMED`) e efetua créditos pontuais em contingência com justificativa obrigatória registrada em `audit_logs`, além de consultar o extrato filtrado exclusivamente pelo seu `tenant_id`.
   - **Hero Oficial & Linguagem Amigável (Zero Jargão / Sem VIP / Sem Clube)**: Aprovada a integração da essência da landing page oficial (`app.acaidarose.pt`) no topo da Home do app ("Açaí Não se Explica: Experimenta, Apaixona e Repete") com fotografia apetitosa do açaí, eliminando termos corporativos/elitistas ("VIP", "Clube", "Patamares") em favor de uma comunicação calorosa, simples e próxima ("O Teu Cartão", "O Teu Saldo", "Amigos da Rose", "Açaí Todo Mês").
   - **Auditoria de Engenharia Mobile**: Adicionadas salvaguardas para Contingência Offline no balcão (cache criptografado via `expo-secure-store` e QR Code assinado offline), proteção contra screenshots (`preventScreenCaptureAsync`) e TOTP dinâmico rotativo a cada 60s, travas de idempotência (`X-Idempotency-Key`) e concorrência (`SELECT FOR UPDATE`) no PDV, ciclo de Refresh Token Rotation silencioso e desbloqueio por Biometria (`expo-local-authentication`), além de conformidade com Apple Review Guidelines (5.1.1 para exclusão de conta e 3.1.5(a) para serviços físicos fora do app).
   - **Auditoria de Product Management**: Aprimorada a UX com Onboarding de 15 segundos no balcão (Telemóvel + Nome + PIN de 4 dígitos), equivalência tangível dos pontos em produto real ("180 pts = 1 Copo 350g grátis"), ancoragem de botões na Thumb Zone ergonômica, feedback háptico sensorial (`expo-haptics`) com animação sutil de confetes no resgate, e redução da ansiedade do cliente com garantia de estorno automático para vouchers expirados.
   - **Padrão de Redação Natural & Skill Humanizer (Seção 13.7 do PDR)**: Toda a comunicação do app móvel segue os filtros da skill Humanizer (sem fórmulas "Not X but Y", sem aforismos pomposos, sem jargões de IA) e obedece estritamente ao Glossário Canônico: "Copo" obrigatório para 250g, 350g e 500g; "Taça" exclusivo para 750g e 1kg no salão; "Caixinha Plástica" para takeaway; proibição total de "Tigela"; "Acompanhamentos" (nunca "Complementos"); "Pedido" (nunca "Carrinho"); vocabulário estrito PT-PT ("Telemóvel", "Palavra-passe", "Talão/Fatura", "Registo", "Ecrã").
   - **Herança do Catálogo & Precificação de Pontos (Single Source of Truth - Seção 4.2 e 4.3 do PDR)**: O modal de inclusão de prêmios da Franqueadora consome `GET /api/products?tenantId=...`, puxando automaticamente foto oficial (`image`/`videoPoster`), nome (`name`, `nameEn`, `nameEs`), descrição, peso em gramas (`weightGrams`) e preço em euro (`precoBase`). O custo em pontos é 100% definido pela Franqueadora (com calculadora de sugestão inteligente baseada em taxa de retorno de ~4,5% a 5% sobre o preço em euro, editável livremente). Vínculo relacional estrito por `product_container_id` (zero redundância). Mapeados os 3 fluxos completos em diagrama de sequência: Inclusão $\rightarrow$ Renderização no App $\rightarrow$ Baixa a 0,00 € e estoque no PDV.
   - **Mapeamento Exaustivo de Telas e Tarefas (Seções 2.4 e 4.2/4.4 do PDR)**: Detalhadas todas as 11 telas do app mobile (`splash`, `login`, `registo`, `recuperar`, `index` com Hero oficial, `premios`, `extrato`, `perfil` com exclusão de conta Apple 5.1.1, `qrcode` dinâmico TOTP, `voucher` com timer 24h e celebração, `lojas` com GPS Haversine) e todas as 8 abas da Franqueadora + 2 abas operacionais das Franquias no Admin, contendo componentes, tarefas do usuário, estados de tela, micro-interações e endpoints consumidos.
   - **Camada Perimetral de Segurança Cloudflare & Rate Limiting (Seção 12.7 do PDR)**: DNS proxied (Orange Cloud) mascarando IP da VPS, mitigação DDoS L3/L4 e L7 nos domínios `app.acaidarose.pt` e `api.acaidarose.pt`, regras de rate limiting cirúrgicas (login: 5 req/min, OTP/recuperação: 3 req/hora por telemóvel, registo: 3 req/10 min por IP, resgate de prêmios: 2/min), Cloudflare API Shield com inspeção de User-Agent do app móvel e validação estrita de JSON schema, SSL/TLS Full (Strict) + HSTS, e Cloudflare R2 para mídias com zero custo de tráfego de saída (*zero egress fees*) e CDN em Portugal.
   - **Racional de Armazenamento na VPS & Decisão do Mesmo Banco de Dados (Seção 5.1 do PDR)**: Manutenção do módulo de fidelidade no mesmo banco PostgreSQL da VPS. Volumetria projetada de 40 MB a 60 MB em 1 a 2 anos (< 0,10% do disco da VPS), integridade referencial canônica via `FOREIGN KEY` com `tenants(id)`, `product_containers(id)` e `orders(id)`, reutilização do pool `pg.Pool` (`max: 20`) de `lib/db/postgres.ts` economizando 150-300MB de RAM na VPS, e isolamento de domínio via prefixo `loyalty_*`.
   - **Utilitários Complementares de Produção & Migração DDL Pronta (Seção 3.3 do PDR)**: Especificados o serviço de Push Notifications nativas (`pushNotificationService.ts`), gateway OTP transacional (WhatsApp Cloud API com fallback SMS), Cron Job diário (`POST /api/cron/loyalty-maintenance`) com chave de autorização `CRON_SECRET` para estorno automático de vouchers expirados e avisos preventivos aos 150 dias de inatividade, e matriz de variáveis de ambiente de produção (`.env`). Gerados o script DDL limpo `scripts/migrations/create_loyalty_module_tables.sql` e o executor `scripts/migrate_loyalty_tables.js`.
   - **Conclusão da Fase 1 (Banco & Backend APIs Prontos)**:
     1. Migration executada com sucesso no PostgreSQL da VPS (`node scripts/migrate_loyalty_tables.js`), criando as 8 tabelas `loyalty_*`, constraints, índices e colunas `cashback_enabled` e `points_cost` em `product_containers`.
     2. Tipagem completa definida em `types/loyalty.ts` (clientes, transações, vouchers, prêmios, campanhas, clearing B2B e DTOs de PDV/Mobile).
     3. Repositório central de dados `lib/repositories/loyaltyRepository.ts` implementado com transações atômicas `withTransaction`, concorrência controlada via `SELECT FOR UPDATE`, chave de idempotência `X-Idempotency-Key` contra duplicações, pontuação exclusiva para açaí (`cashback_enabled`), queima com clearing B2B e estorno diário de vouchers expirados.
     4. Autenticação e segurança em `lib/services/loyaltyAuth.ts` (tokens HMAC-SHA256, hash de senha com `bcryptjs`).
     5. Endpoints de API operacionais: `/api/pdv/loyalty/lookup`, `/api/pdv/loyalty/credit`, `/api/pdv/loyalty/redeem-voucher`, `/api/loyalty/auth/register`, `/api/loyalty/auth/login`, `/api/loyalty/rewards`, `/api/loyalty/rewards/redeem`, `/api/loyalty/vouchers`, `/api/loyalty/transactions` e `/api/cron/loyalty-maintenance`.
     6. Verificação estrita de compilação TypeScript com `npx tsc --noEmit` validada com sucesso (código 0).
   - **Conclusão da Fase 2 (Módulo Mobile Expo Pronto em `mobile/`)**:
     1. Configuração do ecossistema Expo em `mobile/package.json`, `mobile/app.json` e `mobile/tsconfig.json`.
     2. Constantes de design profissional em `mobile/constants/Colors.ts` (Light Mode com Roxo Açaí `#4A0E4E` e Dourado `#D4AF37`) e `mobile/constants/Typography.ts` (Apple HIG).
     3. Serviços de API e sessão: `mobile/services/api.ts` (Axios com interceptor Bearer) e `mobile/services/authStorage.ts` (SecureStore criptografado).
     4. Hooks React Query e Zustand: `mobile/hooks/useAuth.ts`, `mobile/hooks/useLoyalty.ts` e `mobile/hooks/useHaptics.ts`.
     5. Componentes de UI: `GlobalHeader`, `HeroHomeCard`, `PointsCard`, `CampaignCard`, `RewardCard`, `TransactionItem` e `EmptyState`.
     6. Arquitetura de Telas Expo Router:
        - Layout Raiz: `mobile/app/_layout.tsx` (Providers, StatusBar, SafeArea).
        - Autenticação: `mobile/app/(auth)/login.tsx` (com Face ID) e `mobile/app/(auth)/registo.tsx` (onboarding 15s).
        - Tab Bar: `mobile/app/(tabs)/index.tsx`, `premios.tsx`, `extrato.tsx`, `perfil.tsx` (com exclusão Apple Guideline 5.1.1).
        - Modais: `mobile/app/modal/qrcode.tsx` (com anti-screenshot e brilho), `mobile/app/modal/voucher.tsx` (timer 24h) e `mobile/app/modal/lojas.tsx`.
     7. Sequência Cinematográfica de Onboarding & Splash (`mobile/app/index.tsx`):
        - Abertura com vídeo nativo em tela cheia (`expo-video`) com os 4 Atos oficiais em scroll vertical suave: 1º "AÇAÍ NÃO SE EXPLICA", 2º "EXPERIMENTA", 3º "APAIXONA", 4º "E REPETE".
        - Conclusão do scroll com botões de entrada: "Entrar na Minha Conta" (Login), "Criar Conta em 15 Segundos" (Registo) e "Explorar como Convidado".
        - Telas de Login e Registo com Logo oficial de alta resolução + selo elegante "CASHBACK".
        - Tela interna de Início (`mobile/app/(tabs)/index.tsx`) leve, limpa e ágil, com Hero sóbrio estático, O Teu Cartão com saldo real e vouchers ativos para o caixa.
        - Compilação mobile com `npx tsc --noEmit` validada com código 0 (zero erros).
     8. Ajustes de Refinamento de UI/UX Mobile (Design Limpo & Alta Densidade):
        - Logo Canônica `public/logo.png` adotada integralmente como ícone do app, splash, favicon e header com fundo em vidro fosco (*frosted glass* estilo iOS/Apple HIG com sombra suave).
        - Onboarding/Login: simplificado para "Criar Conta" (eliminado texto prolixo), prefixo fixo `@` incorporado nativamente, placeholders removidos e usuário canônico `@hljunqueira` / `123456` ativo no PostgreSQL.
        - Sessão restrita: remoção do modo visitante anônimo; redirecionamento obrigatório para login ao encerrar sessão ou acessar sem credenciais.
        - Tela de Início (`mobile/app/(tabs)/index.tsx`):
          - Removidas duplicatas: excluída a logo centralizada, avatar, saudação e sino de notificações do corpo da página (já presentes no `GlobalHeader` fixo do topo).
          - Início direto e monumental no Gold Cashback Card (`PointsCard`), seguido pelas Ações Rápidas, Últimos Movimentos e Vouchers Ativos.
          - Eliminados ícones decorativos de sparkles e o banner "Segunda Dobrada".
          - Menu inferior flutuante (*docked pill* com cantos arredondados, elevação e sombra); ampliado o `paddingBottom` de todas as abas (`index`, `premios`, `extrato`, `perfil`) para 120px para garantir folga e eliminar qualquer corte inferior.
        - Validação TypeScript rigorosa: `Set-Location mobile; npx tsc --noEmit` executado com código 0 (zero erros).
     9. Ajustes Dinâmicos de Dados e Topo (GPS + PointsCard + Extrato Real):
        - PointsCard (`PointsCard.tsx`): Removida a mini logo e o texto "Açaí da Rose Cashback", substituídos pelo cabeçalho direto "Seus pontos atuais". Eliminado o rótulo "SALDO ATUAL", o ícone decorativo e a frase de equivalência ("Equivale a 1 copo..."). O Identificador (`Telemóvel: +351 ...`) ocupa agora a largura inteira sem qualquer truncamento, com o botão de leitura de QR code ("Toque para Ler") posicionado ergonomicamente embaixo.
        - GlobalHeader (`GlobalHeader.tsx`): Integrada a 2ª linha no topo com detecção da loja mais próxima via GPS (`expo-location` e cálculo de distância Haversine) e seletor interativo em 1 toque ("Trocar"), abrindo o modal de lojas e sincronizando o catálogo daquela unidade.
        - Últimos Movimentos (`index.tsx`): Eliminados 100% dos dados estáticos mockados. Consome agora as transações reais do cliente do PostgreSQL via `useLoyalty().transactions`, com fallback elegante para estado vazio.
        - Ações Rápidas: Removido o badge/rótulo textual "ATALHOS".
        - Compilação validada com sucesso: `Set-Location mobile; npx tsc --noEmit` (código 0, zero erros).
     10. Tela de Cadastro Otimizada & Fecho Resiliente de Modais:
        - Tela de Registo (`mobile/app/(auth)/registo.tsx`):
          - Zero placeholders: cada campo com etiqueta e ícone contextual claro.
          - @username dinâmico com prefixo `@` nativo e badge de disponibilidade em tempo real.
          - Telemóvel PT com pill de indicativo `+351` e validação imediata de 9 dígitos.
          - Palavra-passe com alternância de visibilidade (Eye/EyeOff) e barra de força de 4 níveis.
          - Campos opcionais de Código de Amigo (+10 pts) e NIF para fatura com contribuinte.
          - Mini-card de benefício de boas-vindas e checkbox interativo de consentimento RGPD.
          - Rota de registo no backend atualizada para persistir o username personalizado.
        - Correção do Fecho de Modais (`lojas.tsx`, `qrcode.tsx`, `voucher.tsx`):
          - Migração de `<View>` para `<SafeAreaView edges={['top', 'bottom']}>`, impedindo sobreposição pela barra de status, notch ou área de arrasto.
          - Implementação de `handleClose` resiliente (`router.dismiss()` com fallback para `router.back()` e `router.replace('/(tabs)')`).
          - Adicionado `hitSlop` generoso (16px) em torno do botão (X) para resposta ao toque imediata.
        - Compilação TypeScript validada: `Set-Location mobile; npx tsc --noEmit` com código 0.
     11. DDI Global de Todos os Países, Seletor de Idioma & Modais Legais (Termos e RGPD):
        - Constante de Indicativos Internacionais (`CountryCodes.ts`): Base de dados offline e imediata com todos os países (Portugal, Brasil, Espanha, França, Reino Unido, EUA, Angola, Moçambique, etc.) com bandeira, código ISO e DDI.
        - Seletor de DDI na Tela de Cadastro: Modal interativo com pesquisa em tempo real por nome ou prefixo e fecho no botão (X).
        - Botões de Idioma & Bandeiras: Alinhamento consistente com bandeiras canónicas (`🇵🇹 PT`, `🇺🇸 EN`, `🇪🇸 ES`) no `GlobalHeader` e na tela de registo.
        - Modais Jurídicos Independentes com Botão (X) e Aceite:
          - Termos de Utilização (`modal/termos.tsx`): 6 secções detalhadas sobre adesão, validade de pontos, vouchers 24h e regras do cashback.
          - Política de Privacidade (`modal/privacidade.tsx`): Conformidade estrita com o RGPD (Regulamento UE 2016/679) e Apple Guidelines.
          - Links ativos e clicáveis no checkbox de registo e na aba Perfil.
        - Compilação TypeScript validada: `Set-Location mobile; npx tsc --noEmit` com código 0 (zero erros).
     12. Centralização de Pontos no Card & Alinhamento Uniforme das Ações Rápidas:
         - PointsCard (`mobile/components/PointsCard.tsx`):
           - Centralizado o cabeçalho superior "Seus pontos atuais".
           - Centralizada a contagem monumental de saldo ("1.053 PONTOS") no centro geométrico do cartão.
         - Ações Rápidas (`mobile/app/(tabs)/index.tsx`):
           - Padronizada a altura dos 4 cards de ações rápidas (`height: 100`, `alignItems: 'stretch'`), garantindo que "Trocar Pontos", "Convidar", "Extrato" e "Ementa" fiquem rigorosamente nivelados mesmo com quebra de linhas.
         - Compilação TypeScript validada: `Set-Location mobile; npx tsc --noEmit` com código 0 (zero erros).
     13. Resolução Definitiva do Fecho dos Botões (X) nos Modais:
         - Causa Raiz: No Expo Router / React Native Web / Android, `(router as any).canDismiss()` retornava `true`, mas `router.dismiss()` falhava silenciosamente sem fechar a rota e sem disparar o bloco `catch`. Além disso, títulos sem `flex: 1` sobrepunham a área de clique dos botões de fecho em ecrãs menores.
         - Correção Aplicada:
           - Em todos os modais (`modal/lojas.tsx`, `modal/qrcode.tsx`, `modal/voucher.tsx`, `modal/termos.tsx`, `modal/privacidade.tsx`): migrado para pilha dupla `navigation.goBack()` e `router.back()` com fallback inteligente, eliminando `canDismiss()/dismiss()`.
           - Adicionado `zIndex: 10`, `elevation: 10`, `flex: 1` nos títulos e atributos de acessibilidade nos botões (X).
           - No modal de DDI (`registo.tsx`): adicionado fecho ao tocar fora do modal no overlay escuro e botão (X) ampliado e protegido contra sobreposição de texto.
         - Validação TypeScript: `Set-Location mobile; npx tsc --noEmit` código 0.
     14. Seletor de Idiomas Global & Suporte Completo à Bandeira da Espanha (ES):
         - Causa Raiz:
           1. O estado `lang` era puramente local e isolado em cada componente, de modo que clicar em 🇪🇸 ES não refletia em nenhuma tradução nos textos das telas (Home e Criar Conta).
           2. A área de clique do 3º botão no `langPill` sofria risco de corte em telas de menor largura por falta de `hitSlop` e gap balanceado.
         - Correção Aplicada:
           - Criado o store global `useLanguage` (`mobile/hooks/useLanguage.ts`) com Zustand e persistência no SecureStore (`rose_app_language`), cobrindo dicionários completos em Português (PT), Inglês (EN) e Espanhol (ES).
           - Conectados os textos dinâmicos em `GlobalHeader.tsx`, `PointsCard.tsx`, `index.tsx`, `registo.tsx` e `login.tsx`.
           - Adicionado `hitSlop={{ top: 8, bottom: 8, left: 4, right: 4 }}` e `minWidth: 32` em todos os botões do `langPill`, garantindo toque imediato nas 3 bandeiras (`🇵🇹 PT`, `🇺🇸 EN`, `🇪🇸 ES`).
         - Validação TypeScript: `Set-Location mobile; npx tsc --noEmit` código 0.
     12. Centralização de Pontos no Card & Alinhamento Uniforme das Ações Rápidas:
         - PointsCard (`mobile/components/PointsCard.tsx`):
           - Centralizado o cabeçalho superior "Seus pontos atuais".
           - Centralizada a contagem monumental de saldo ("1.053 PONTOS") no centro geométrico do cartão.
         - Ações Rápidas (`mobile/app/(tabs)/index.tsx`):
           - Padronizada a altura dos 4 cards de ações rápidas (`height: 100`, `alignItems: 'stretch'`), garantindo que "Trocar Pontos", "Convidar", "Extrato" e "Ementa" fiquem rigorosamente nivelados mesmo com quebra de linhas.
         - Compilação TypeScript validada: `Set-Location mobile; npx tsc --noEmit` com código 0 (zero erros).
     13. Resolução Definitiva do Fecho dos Botões (X) nos Modais:
         - Causa Raiz: No Expo Router / React Native Web / Android, `(router as any).canDismiss()` retornava `true`, mas `router.dismiss()` falhava silenciosamente sem fechar a rota e sem disparar o bloco `catch`. Além disso, títulos sem `flex: 1` sobrepunham a área de clique dos botões de fecho em ecrãs menores.
         - Correção Aplicada:
           - Em todos os modais (`modal/lojas.tsx`, `modal/qrcode.tsx`, `modal/voucher.tsx`, `modal/termos.tsx`, `modal/privacidade.tsx`): migrado para pilha dupla `navigation.goBack()` e `router.back()` com fallback inteligente, eliminando `canDismiss()/dismiss()`.
           - Adicionado `zIndex: 10`, `elevation: 10`, `flex: 1` nos títulos e atributos de acessibilidade nos botões (X).
           - No modal de DDI (`registo.tsx`): adicionado fecho ao tocar fora do modal no overlay escuro e botão (X) ampliado e protegido contra sobreposição de texto.
         - Validação TypeScript: `Set-Location mobile; npx tsc --noEmit` código 0.
     14. Seletor de Idiomas Global & Suporte Completo à Bandeira da Espanha (ES):
         - Causa Raiz:
           1. O estado `lang` era puramente local e isolado em cada componente, de modo que clicar em 🇪🇸 ES não refletia em nenhuma tradução nos textos das telas (Home e Criar Conta).
           2. A área de clique do 3º botão no `langPill` sofria risco de corte em telas de menor largura por falta de `hitSlop` e gap balanceado.
         - Correção Aplicada:
           - Criado o store global `useLanguage` (`mobile/hooks/useLanguage.ts`) com Zustand e persistência no SecureStore (`rose_app_language`), cobrindo dicionários completos em Português (PT), Inglês (EN) e Espanhol (ES).
           - Conectados os textos dinâmicos em `GlobalHeader.tsx`, `PointsCard.tsx`, `index.tsx`, `registo.tsx` e `login.tsx`.
           - Adicionado `hitSlop={{ top: 8, bottom: 8, left: 4, right: 4 }}` e `minWidth: 32` em todos os botões do `langPill`, garantindo toque imediato nas 3 bandeiras (`🇵🇹 PT`, `🇺🇸 EN`, `🇪🇸 ES`).
         - Validação TypeScript: `Set-Location mobile; npx tsc --noEmit` código 0.

      15. Auditoria Completa Multi-Ângulo, Correções Críticas & Evolução UI/UX do App Mobile:
          - Backend Loyalty & Segurança (`lib/services/loyaltyAuth.ts`, `lib/repositories/loyaltyRepository.ts`, `app/api/loyalty/...`):
            - Criado `POST /api/loyalty/auth/refresh` com rotação de `refreshToken` (hash SHA-256 e verificação HMAC `timingSafeEqual`).
            - Criado `GET /api/loyalty/auth/check-username` para validação real de disponibilidade de `@username` no registo.
            - Criado `GET/PATCH/DELETE /api/loyalty/profile` para consulta, edição de perfil/NIF/palavra-passe e eliminação/anonimização real no PostgreSQL (conformidade RGPD e Apple 5.1.1).
            - Criado `POST /api/loyalty/push-token` para registo do token de notificações do dispositivo.
            - `listCustomerTransactions` enriquecido com `LEFT JOIN tenants` (`tenant_name`, `tenant_city`).
          - Arquitetura, Sessão & Multi-Tenant Mobile (`mobile/services/`, `mobile/hooks/`):
            - `api.ts` e `useAuth.ts`: rotação silenciosa de token em `401` com mutex e sincronização de sessão expirada; desbloqueio biométrico real via `refreshToken`; registo não-bloqueante de Expo push token; deep linking `/convite/:code` no `_layout.tsx`.
            - `useStores.ts`: remoção total de lojas hardcoded (`CANONICAL_STORES`); resolução 100% dinâmica via `GET /api/tenants` + cálculo opcional de distância por GPS.
            - `useLanguage.ts`: hidratação automática do idioma guardado no arranque e cobertura integral de traduções PT/EN/ES em todas as abas e modais.
            - `useMenu.ts`: consumo em tempo real de `/api/products?loja=...` para a ementa da loja ativa.
          - Design System & Polimento UI/UX (`mobile/constants/Colors.ts`, `mobile/components/`, `mobile/app/`):
            - Paleta unificada em `Colors.ts`; criados `LanguageSwitcher.tsx`, `ModalHeader.tsx` e `Skeleton.tsx`.
            - Corrigidos bugs de login por telemóvel (removido `@` forçado), opt-in explícito de termos RGPD no registo, força da palavra-passe e validação real de NIF PT.
            - `StatusBar` adaptativa (`dark` no app, `light` na Splash), `TabBar` com `useSafeAreaInsets()`, Splash com redirecionamento automático de autenticados, botão "Entrar" e indicadores de página.
            - Home com vouchers ativos no topo, progresso discreto até ao próximo prémio no `PointsCard`, `CampaignCard` apenas com campanha real do banco, e estados de skeleton/erro em todas as listas.
            - Novas telas modais `modal/ementa.tsx` (com vídeos/imagens e regras canónicas) e `modal/editar-perfil.tsx`, além de contagem regressiva real em `modal/voucher.tsx` e QR rotativo 60s + brilho/anti-print em `modal/qrcode.tsx` e `modal/voucher.tsx`.
      16. Correção Definitiva dos Botões (X) dos Modais, Foto de Perfil, Limpeza de Pontos & Redesign do Perfil:
          - Fecho de Modais (`mobile/app/_layout.tsx`, `components/ModalHeader.tsx`, `app/(auth)/registo.tsx`, `modal/lojas.tsx`, `termos.tsx`, `privacidade.tsx`):
            - Apresentação migrada de `pageSheet` para `modal` com `gestureEnabled: true`.
            - `ModalHeader` com `Pressable` (44x44 + `hitSlop={16}`), `<View pointerEvents="none">` no ícone `<X />`, `router.dismiss(1)` / `back()` e fallback automático via `setTimeout` de 180ms (`router.replace`).
            - Modal DDI em `registo.tsx` reestruturado com backdrop irmão (`StyleSheet.absoluteFill`) sem roubar toques dos filhos.
          - Foto de Perfil (`app/api/loyalty/avatar/route.ts`, `profile/route.ts`, `loyaltyRepository.ts`, `mobile/utils/avatarPicker.ts`, `GlobalHeader.tsx`, `perfil.tsx`, `editar-perfil.tsx`):
            - Instalado `expo-image-picker` (SDK 58); upload via galeria/câmara em `POST /api/loyalty/avatar` gravando em `public/uploads/avatars/` e atualizando `avatar_url`.
            - Avatar do cabeçalho exibe a foto do cliente e navega diretamente para `/(tabs)/perfil`.
          - Pontos apenas na Home e Redesign do Perfil:
            - Removidas exibições redundantes de saldo de pontos em `premios.tsx`, `extrato.tsx` e `modal/qrcode.tsx`.
            - `perfil.tsx` redesenhado com Hero Card centrado (avatar editável com badge de câmara, dados, botão de edição), cartões agrupados por secção, seletor de idioma em bloco dedicado e separação clara entre `Terminar Sessão` e `Eliminar Minha Conta`.
      17. Separação Institucional (`acaidarose.pt` Modo Claro + API Real) vs. Portal (`app.acaidarose.pt` Login/PDV), Ementa Mobile & Aviso de Férias Dinâmico:
          - Roteamento & Segurança (`middleware.ts`, `app/page.tsx`, `app/login/page.tsx`, `app/api/tenants/route.ts`):
            - `app.acaidarose.pt/` mantém-se como Portal Login + PDV/Admin (remove apenas a Landing Page da raiz `/`, redirecionando anónimos para `/login` e preservando 100% dos QR Codes `/menu`, `/receipt`, `/chamada`, `/tv`).
            - `acaidarose.pt` e `www.acaidarose.pt` reescrevem internamente para `/site`, com redirects 301 das URLs legadas do WordPress (`/franchising.html`, `/products.html`, `/about-us.html`, `/contact.html`, `/index.html`).
            - `GET /api/tenants` sanitizado para requisições públicas (remove `wifiPassword`, `royaltyPercentage`, `marketingFundPercentage`).
          - Landing Page Modo Claro (`#FFFFFF`) 100% Dinâmica (`app/site/page.tsx`, `app/site/layout.tsx`, `components/landing/*`):
            - Convertida para paleta Light Mode (`DESIGN.md`: `#FFFFFF`, `#FAF7FA`, `#6B1D73`, `#C2185B`, `#1A0A1C`, `#E9DFEB`, zero emojis decorativos).
            - `LandingShowcase.tsx` e `LandingSpecials.tsx` consomem 100% `GET /api/products?loja=...` (vídeos em loop, fallback `videoPoster`, preços reais, abas de menus/categorias ordenadas por `displayOrder` e modal de detalhes com `optionGroups`).
            - `LandingLocation.tsx`, `LandingHeader.tsx`, `LandingHero.tsx` e `LandingFooter.tsx` consomem 100% `GET /api/tenants` (zero hardcode "Torres Novas").
          - Aviso Dinâmico de Férias (`lib/utils/storeVacation.ts`, `StoreCompanySettingsView.tsx`, `app/menu/page.tsx`, `CustomerMenuMore.tsx`, `scripts/set_torres_novas_vacation.js`):
            - Armazenado em `tenants.opening_hours.vacation` (JSONB), avaliado automaticamente no fuso `Europe/Lisbon` (ex.: Torres Novas `01/12/2026` a `01/02/2027`).
            - Exibido na Announcement Bar e nos cards da Landing Page, no `/menu` QR Code, no App Mobile (`lojas.tsx`, `ementa.tsx`) e editável no Admin em Configurações da Unidade.
          - Ementa Mobile (`mobile/app/modal/ementa.tsx`, `mobile/app/modal/lojas.tsx`, `mobile/hooks/useMenu.ts`, `mobile/utils/storeVacation.ts`):
            - Ordenação por `displayOrder`, filtro `availableHours` (`Europe/Lisbon`), formatação `1 Kg`, troca rápida de loja, modal de detalhes com `optionGroups`/preços reais e aviso de férias.
          - Validação: `npx tsc --noEmit` (web: 0 erros), `Set-Location mobile; npx tsc --noEmit` (mobile: 0 erros), `next build` compilação e geração das 49 páginas com sucesso.
      18. Módulo "Gerenciamento Site" (Franqueadora Master), Timeline "Nossa Trajetória" & Controle Granular do Cardápio:
          - Banco de Dados & Repositório (`types/siteConfig.ts`, `lib/repositories/siteConfigRepository.ts`, `scripts/migrate_site_settings.js`):
            - Criadas 3 tabelas PostgreSQL: `site_settings` (JSONB `config`, `previous_config`, `version`), `site_sections` (CRUD relacional de seções personalizadas com 5 layouts) e `site_timeline_events` (CRUD relacional dos marcos de Nossa Trajetória).
          - Backend APIs REST com RBAC (`SUPER_ADMIN` | `FRANCHISOR_ADMIN`) e `recordAuditLog`:
            - `GET/PUT /api/site-config`, `POST /api/site-config/rollback`, `POST /api/site-config/reset`, `GET/POST /api/site-sections`, `PUT/DELETE /api/site-sections/[id]`, `GET/POST /api/site-timeline`, `PUT/DELETE /api/site-timeline/[id]`.
          - Painel Admin em 2 Colunas (`components/admin/site/SiteManagementView.tsx`, `SiteTimelineEditor.tsx`, `SiteCatalogVisibilityEditor.tsx`, `SiteCustomSectionEditor.tsx`, `MediaUploadField.tsx`, `AppSidebar.tsx`, `app/page.tsx`):
            - Adicionado no grupo `FRANQUEADORA MASTER` (`site_management` — "Gerenciamento Site").
            - Mapa visual da página (ON/OFF, reordenação `↑`/`↓`, `+ Nova Seção` com 5 layouts), presets de cores da logo, upload direto de fotos/vídeos (`POST /api/upload`), rollback em 1 clique, **Live Preview da Timeline em 4 formatos** e checklist granular para escolher quais Menus, Produtos e Opcionais exibir no site público.
          - Site Público (`app/site/page.tsx`, `app/site/trajetoria/page.tsx`, `middleware.ts`, `components/landing/*`, `TimelineRenderer.tsx`, `LandingCustomSection.tsx`):
            - Botão **"Ver Nossa Trajetória"** na base de Sobre Nós abrindo `/trajetoria` (`/site/trajetoria`) com 4 formatos de Timeline (`VERTICAL_ALTERNATING`, `VERTICAL_LEFT_EDITORIAL`, `HORIZONTAL_CAROUSEL`, `STORY_CHAPTERS`).
            - Todos os componentes da Landing Page conectados ao `SiteConfig` dinâmico.
          - Invalidação de Cache em 4 Camadas & Sincronização Instantânea (`lib/utils/siteSync.ts`, `app/api/site-*`, `app/site/page.tsx`, `app/site/trajetoria/page.tsx`, `SiteManagementView.tsx`, `SiteTimelineEditor.tsx`):
            - `revalidatePath('/site')`, `revalidatePath('/site/trajetoria')`, `revalidatePath('/')` em todas as mutações.
            - Headers anti-cache (`Cache-Control: no-store`, `CDN-Cache-Control: no-store`, `Cloudflare-CDN-Cache-Control: no-store`).
            - Cache-busting (`?_t=Date.now()`) + `cache: 'no-store'` nas páginas públicas.
            - Atualização instantânea em abas abertas sem F5 via `BroadcastChannel`, `localStorage` e `visibilitychange`.
          - Tipografia & Cores de Texto no CMS (`types/siteConfig.ts`, `app/site/layout.tsx`, `app/site/page.tsx`, `app/site/trajetoria/page.tsx`, `LandingHero.tsx`, `SiteManagementView.tsx`):
            - Fonte global dos títulos (`header.headingFont`) + fonte do Hero (`hero.fontFamily`) + fonte/cor individual por Ato (`Gradiente`, presets da marca e color picker) e Banner Simples, com mini-prévia em tempo real e carregamento via Google Fonts (`Outfit`, `Montserrat`, `Poppins`, `Playfair Display`, `Bebas Neue`, `Inter`).
          - Filtro por Menu no Controle Granular do Cardápio (`SiteCatalogVisibilityEditor.tsx`): clicar no menu filtra abaixo apenas os produtos e grupos de opcionais vinculados a ele.
          - Seletor de Produtos em Especialidades da Casa (`SiteSpecialsProductPicker.tsx`, `LandingSpecials.tsx`, `types/siteConfig.ts`): escolha manual com miniatura, filtro por menu, busca e ordenação (`↑`/`↓`) dos produtos exibidos em `Especialidades da Casa`.
          - Validação: `npx tsc --noEmit` (0 erros).
      19. Auditoria Pré-Play Store (Android) e Pré-App Store (iOS) + Correções P0/P1 do App Açaí da Rose Cashback:
          - Config Expo/EAS (`mobile/app.json`, `mobile/.easignore`, `mobile/app/_layout.tsx`):
            - Adicionados `android.versionCode: 1`, `android.blockedPermissions`, `ios.buildNumber: "1"`, `ios.infoPlist.ITSAppUsesNonExemptEncryption: false`, `ios.privacyManifests` (PrivacyInfo Apple), e config plugins `expo-image-picker`, `expo-location`, `expo-local-authentication` e `expo-secure-store`.
            - Criado `mobile/.easignore` excluindo `*.apk`, `*.aab`, `esbocos/`, `telas/`, `PDR.md` e `.env`.
            - Removidos 5 ecrãs modais mortos (`modal/{editar-perfil,ementa,lojas,voucher,qrcode}.tsx`), `HeroHomeCard.tsx` e `acai_copo_hero.png`.
          - Segurança Backend Loyalty (`lib/services/loyaltyAuth.ts`, `lib/repositories/loyaltyRepository.ts`, `app/api/loyalty/*`):
            - Fail-fast em produção se `JWT_LOYALTY_SECRET` / `JWT_REFRESH_SECRET` ausentes; `crypto.timingSafeEqual` em `verifyAccessToken` e `/auth/refresh`; bloqueio de refresh tokens revogados (`NULL`).
            - Criado `POST /api/loyalty/auth/logout` (limpa `push_token` e revoga `refresh_token_hash`); rotação de tokens ao alterar senha no perfil; verificação `status = 'ACTIVE'` em `transactions`, `vouchers`, `notifications`, `push-token` e `rewards/redeem`; clamp `limit`/`offset`.
            - Removida enumeração de contas em `login` e `forgot-password`; validação estrita em `register`; magic bytes + limpeza de avatar antigo em `avatar/route.ts`; removido `ALTER TABLE` de dentro da transação de resgate e adicionado `r.deleted_at IS NULL` em `listActiveRewards`.
          - Bugs & UX Mobile (`mobile/`):
            - Novo `AvatarActionSheet.tsx` substituindo `Alert.alert` de 4 botões em `perfil.tsx` e `editar-perfil.tsx` (limite de 3 botões no Android).
            - `useStores.ts` + `lojas.tsx`: GPS não dispara mais prompt no boot (acionado via botão explícito em Lojas; consulta passiva se já autorizado).
            - `voucher.tsx` e `QRCodeContent.tsx`: restaura brilho automático do sistema no Android (`restoreSystemBrightnessAsync`).
            - `convidar.tsx`: corrigida leitura `res.data?.customer?.referrals_count`.
            - `(tabs)/_layout.tsx`: `backBehavior="history"` para botão Voltar físico do Android; `KeyboardAvoidingView` Android em `registo.tsx` e `editar-perfil.tsx`; `insets.bottom` em `app/index.tsx` e `(tabs)/index.tsx`; `replaceAsync` no vídeo de onboarding.
            - `useAuth.ts`, `authStorage.ts`, `api.ts`, `useLoyalty.ts`, `storeHours.ts`, `avatarPicker.ts`: HTTPS forçado em prod, limpeza de `queryClient` no logout/eliminação, preferência biométrica explícita (`unset`/`enabled`/`disabled`), texto de biometria por plataforma, polling reduzido (30–60s) e deduplicação global de notificações locais, fix hora `24:xx` e férias em `storeHours.ts`, compressão `quality: 0.45` e mensagens limpas em `avatarPicker.ts`.
          - Legal & PT-PT (`mobile/constants/LegalContent.ts`, `modal/{privacidade,termos}.tsx`, `app/privacidade/page.tsx`, `mobile/hooks/useLanguage.ts`):
            - Identificação legal `Rose & Vavá Portugal Lda`, email `contato@acaidarose.pt`, URL `https://app.acaidarose.pt/eliminar-conta`, divulgação explícita de fotos/GPS/push tokens e sincronização dos modais pré-login com `/api/loyalty/settings`.
            - Ajustes PT-PT (`Os teus pontos atuais`, `Desliza para baixo`, `Prémios`) e substituição global de placeholders em `t()`.
      20. Evolução Funcional do App Cashback (Ondas 1, 2 e 3 + Somente Push Nativo):
          - **Onda 1 (Offline, Férias, Lojas & Push-Only)**:
            - Removido polling de `/api/loyalty/notifications` e banner efémero da Home (`useLoyalty.ts`, `(tabs)/index.tsx`), operando exclusivamente com Push nativo (FCM/APNs).
            - Cache offline de vouchers ativos em `authStorage.ts` + aviso sem rede em `voucher.tsx`.
            - Aviso de férias no `GlobalHeader.tsx`, `lojas.tsx` e `ementa.tsx`; filtro de disponibilidade por horário (`isProductTimeAvailable`) e atalho "Como chegar" em `ementa.tsx`.
            - `lojas.tsx` com horário semanal expansível (`seg–dom`), `aboutText`, botões WhatsApp e Instagram; `useAuth.setActiveStoreId` sincroniza `tenant_id` no servidor via `PATCH /api/loyalty/profile`.
          - **Onda 2 (Home, Extrato & Perfil)**:
            - Home (`(tabs)/index.tsx`): card "Como ganhar pontos" para clientes com 0 pontos (`points_rate.points_per_euro`) e lembrete de Bónus de Aniversário quando `birth_date` vazio.
            - Extrato (`extrato.tsx`): resumo do período (`+pts ganhos` / `-pts trocados`), filtro por loja e paginação incremental ("Carregar mais movimentos").
            - Perfil (`perfil.tsx`): Pull-to-Refresh, toggle de Notificações Push, "Falar com a Loja" via WhatsApp/Telefone configurado na unidade ativa, lembrete de aniversário e versão da app no rodapé.
          - **Onda 3 (Favoritos & Convidar)**:
            - `ementa.tsx`: Favoritos persistidos localmente (`Heart` nos cards e no detalhe + aba `Favoritos`), remoção do card de regras de bases e dos valores nos chips de opcionais.
            - `convidar.tsx`: Pull-to-Refresh + botão direto "Enviar por WhatsApp".
          - Traduções PT/EN/ES completas em `useLanguage.ts` e validação com `tsc --noEmit` (0 erros) + `expo export --platform android` (exit 0).
