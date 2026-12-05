# Especificação Técnica: Gerenciamento Site (CMS), Timeline "Nossa Trajetória" & Aviso Dinâmico de Férias

**Açaí da Rose — Módulo Corporativo da Franqueadora Master (`site_management`) e Site Oficial (`acaidarose.pt`)**

---

## 1. Visão Geral & Separação de Domínios

O ecossistema web opera com separação estrita de responsabilidades por hostname em [`middleware.ts`](file:///c:/Users/Henrique%20-%20PC/Desktop/Projetos%20Dev/acaidarose/middleware.ts):

| Domínio | Função | Rotas | Observações |
| :--- | :--- | :--- | :--- |
| **`https://acaidarose.pt`** (`www.acaidarose.pt`) | Site Institucional Oficial (Light Mode) | `/` → rewrite interno `/site`<br>`/trajetoria` → rewrite interno `/site/trajetoria`<br>`/login` → redirect 302 para `https://app.acaidarose.pt/login` | Redirects 301 preservam URLs antigas do WordPress (`/sobre-nos/`, `/nossos-produtos/`, `/seja-um-franchisado/`, `/contatos/`, etc.). |
| **`https://app.acaidarose.pt`** | Plataforma Operacional, Admin, PDV & QR Codes | `/` (Login/Admin), `/login`, `/menu`, `/receipt/[id]`, `/chamada`, `/tv`, `/dev`, `/api/*` | **100% preservado.** Nenhum QR Code físico de mesa/balcão é alterado ou redirecionado. |

---

## 2. Arquitetura de Banco de Dados (PostgreSQL)

Migration idempotente: [`scripts/migrate_site_settings.js`](file:///c:/Users/Henrique%20-%20PC/Desktop/Projetos%20Dev/acaidarose/scripts/migrate_site_settings.js)  
Repositório: [`lib/repositories/siteConfigRepository.ts`](file:///c:/Users/Henrique%20-%20PC/Desktop/Projetos%20Dev/acaidarose/lib/repositories/siteConfigRepository.ts)  
Tipagem canônica: [`types/siteConfig.ts`](file:///c:/Users/Henrique%20-%20PC/Desktop/Projetos%20Dev/acaidarose/types/siteConfig.ts)

### Tabelas Criadas
1. **`site_settings`**:
   - Registro singleton (`id = 'default'`) contendo `config` (JSONB com todas as seções nativas, cores da logo, tipografia, visibilidade granular do cardápio e Especialidades), `previous_config` (JSONB para Rollback em 1 clique), `version` (inteiro incremental) e `updated_by`.
2. **`site_sections`**:
   - CRUD relacional de seções personalizadas criadas pela Franqueadora (`title`, `eyebrow`, `subtitle`, `body`, `layout_type`, `media_url`, `media_type`, `cta_label`, `cta_url`, `bg_color`, `text_color`, `items` JSONB, `display_order`, `is_active`).
   - 5 layouts disponíveis: `SPLIT_IMAGE_RIGHT`, `SPLIT_IMAGE_LEFT`, `CENTER_BANNER`, `CARDS_GRID`, `VIDEO_FEATURE`.
3. **`site_timeline_events`**:
   - CRUD relacional dos marcos históricos da página **"Nossa Trajetória"** (`period_label`, `title`, `badge_text`, `description`, `media_url`, `media_type`, `location`, `accent_color`, `display_order`, `is_active`).

---

## 3. Endpoints REST, RBAC & Auditoria

Todas as rotas de escrita validam sessão com `SUPER_ADMIN` ou `FRANCHISOR_ADMIN`, registram trilha em `audit_logs` via `recordAuditLog(...)` e invalidam o cache imediatamente.

| Endpoint | Métodos | Função |
| :--- | :--- | :--- |
| `app/api/site-config/route.ts` | `GET`, `PUT` | Lê bundle completo (`config`, `customSections`, `timelineEvents`, `version`, `hasRollback`) / Publica nova versão com snapshot anterior. |
| `app/api/site-config/rollback/route.ts` | `POST` | Restaura imediatamente a versão anterior (`previous_config`). |
| `app/api/site-config/reset/route.ts` | `POST` | Restaura configuração padrão de fábrica (`DEFAULT_SITE_CONFIG`). |
| `app/api/site-sections/route.ts` | `GET`, `POST` | Lista e cria seções personalizadas. |
| `app/api/site-sections/[id]/route.ts` | `PUT`, `DELETE` | Atualiza e exclui seção personalizada. |
| `app/api/site-timeline/route.ts` | `GET`, `POST` | Lista e cria marcos da Timeline. |
| `app/api/site-timeline/[id]/route.ts` | `PUT`, `DELETE` | Atualiza, reordena, oculta e exclui marcos da Timeline. |

---

## 4. Invalidação de Cache em 4 Camadas (Atualização Imediata ao Publicar)

Para garantir que publicar no **Gerenciamento Site** atualize o site público no mesmo instante (sem esperar TTL ou apertar F5):

1. **Next.js Server Cache**: todas as rotas de mutação executam `revalidatePath('/site')`, `revalidatePath('/site/trajetoria')` e `revalidatePath('/')`.
2. **Headers Anti-CDN / Cloudflare / Browser**: todas as rotas `site-*` respondem com `Cache-Control: no-store, no-cache, must-revalidate, proxy-revalidate`, `CDN-Cache-Control: no-store`, `Cloudflare-CDN-Cache-Control: no-store` e `Pragma: no-cache`.
3. **Cache-Busting no Fetch Público**: [`app/site/page.tsx`](file:///c:/Users/Henrique%20-%20PC/Desktop/Projetos%20Dev/acaidarose/app/site/page.tsx) e [`app/site/trajetoria/page.tsx`](file:///c:/Users/Henrique%20-%20PC/Desktop/Projetos%20Dev/acaidarose/app/site/trajetoria/page.tsx) consultam `/api/site-config?_t=${Date.now()}` com `cache: 'no-store'`.
4. **Sincronização Instantânea entre Abas**: [`lib/utils/siteSync.ts`](file:///c:/Users/Henrique%20-%20PC/Desktop/Projetos%20Dev/acaidarose/lib/utils/siteSync.ts) utiliza `BroadcastChannel('acai_site_config_sync')`, `localStorage` (`storage` event) e `visibilitychange` para recarregar abas abertas assim que o admin publica, desfaz, reseta ou edita seções/marcos.

---

## 5. Funcionalidades do Painel "Gerenciamento Site" (Franqueadora Master)

Localização no menu lateral: **FRANQUEADORA MASTER → Gerenciamento Site** (`site_management` em [`AppSidebar.tsx`](file:///c:/Users/Henrique%20-%20PC/Desktop/Projetos%20Dev/acaidarose/components/layout/AppSidebar.tsx)).

- **Mapa Visual do Site** ([`SiteManagementView.tsx`](file:///c:/Users/Henrique%20-%20PC/Desktop/Projetos%20Dev/acaidarose/components/admin/site/SiteManagementView.tsx)):
  - Reordenação de seções (`↑`/`↓`), liga/desliga (ON/OFF), criação/duplicação/exclusão de seções personalizadas (`+ Nova Seção`), presets de cores oficiais da logo (`#530053`, `#7B1F82`, `#E6007A`, `#5B9B23`, `#FFFFFF`, `#F6ECF7`, `#F3FCE4`) e upload direto de fotos/vídeos (`POST /api/upload`).
- **Tipografia & Cores de Texto**:
  - Fonte principal dos títulos do site (`Outfit`, `Montserrat`, `Poppins`, `Playfair Display`, `Bebas Neue`, `Inter`) carregada via Google Fonts.
  - No Hero: fonte geral, override de fonte e cor por Ato (#1 a #4 — `Gradiente`, presets da marca ou color picker) + mini-prévia em fundo escuro em tempo real; e modo **Banner Simples** com cor de título/subtítulo.
- **Controle Granular do Cardápio no Site** ([`SiteCatalogVisibilityEditor.tsx`](file:///c:/Users/Henrique%20-%20PC/Desktop/Projetos%20Dev/acaidarose/components/admin/site/SiteCatalogVisibilityEditor.tsx)):
  - Permite escolher quais Menus, Produtos e Grupos/Itens de Opcionais aparecem no site público **sem afetar PDV nem QR Code das lojas**.
  - Clicar no nome de um menu filtra abaixo **somente os produtos e grupos de opcionais vinculados àquele menu**, com ações rápidas `Marcar todos` e `Ocultar todos`.
- **Especialidades da Casa** ([`SiteSpecialsProductPicker.tsx`](file:///c:/Users/Henrique%20-%20PC/Desktop/Projetos%20Dev/acaidarose/components/admin/site/SiteSpecialsProductPicker.tsx)):
  - Seletor manual de produtos com miniatura, filtro por menu, busca e ordenação (`↑`/`↓`). Se vazio, utiliza fallback automático.
- **Timeline "Nossa Trajetória"** ([`SiteTimelineEditor.tsx`](file:///c:/Users/Henrique%20-%20PC/Desktop/Projetos%20Dev/acaidarose/components/admin/site/SiteTimelineEditor.tsx) e [`TimelineRenderer.tsx`](file:///c:/Users/Henrique%20-%20PC/Desktop/Projetos%20Dev/acaidarose/components/landing/TimelineRenderer.tsx)):
  - Botão **"Ver Nossa Trajetória"** na base da seção *Sobre Nós* levando para `/trajetoria` (`/site/trajetoria`).
  - 4 formatos selecionáveis com **Live Preview** dentro do painel:
    1. `VERTICAL_ALTERNATING` (Vertical Alternada Clássica)
    2. `VERTICAL_LEFT_EDITORIAL` (Vertical Editorial à Esquerda)
    3. `HORIZONTAL_CAROUSEL` (Carrossel Horizontal Interativo)
    4. `STORY_CHAPTERS` (Capítulos em Destaque Full-Width)
- **Delivery Glovo & App Cashback**:
  - Banner e selo **"Peça pelo Glovo"** configuráveis (faixa do cardápio e rodapé).
  - Selos **App Store (iOS)** e **Google Play (Android)** em *Sobre Nós* (exibidos como imagem estática "Em breve" enquanto URLs estiverem vazias; tornam-se links ativos quando as URLs forem preenchidas).

---

## 6. Aviso Dinâmico de Férias por Loja

- **Armazenamento**: campo `vacation` dentro de `tenants.opening_hours` (JSONB), sem alteração destrutiva de schema:
  ```json
  {
    "enabled": true,
    "startDate": "2026-12-01",
    "endDate": "2027-02-01",
    "message": "A unidade encontra-se encerrada para férias."
  }
  ```
- **Avaliação de Fuso Horário**: [`lib/utils/storeVacation.ts`](file:///c:/Users/Henrique%20-%20PC/Desktop/Projetos%20Dev/acaidarose/lib/utils/storeVacation.ts) e [`mobile/utils/storeVacation.ts`](file:///c:/Users/Henrique%20-%20PC/Desktop/Projetos%20Dev/acaidarose/mobile/utils/storeVacation.ts) avaliam o período automaticamente em `Europe/Lisbon` (liga e desliga sozinho nas datas configuradas).
- **Onde aparece**:
  - Faixa discreta no topo e cards de unidade no Site Oficial (`/site`);
  - Cardápio QR Code (`/menu` e `CustomerMenuMore.tsx`);
  - App Mobile Cashback (`mobile/app/modal/lojas.tsx` e `mobile/app/modal/ementa.tsx`);
  - Editável por loja no Admin em **Configurações da Unidade** ([`StoreCompanySettingsView.tsx`](file:///c:/Users/Henrique%20-%20PC/Desktop/Projetos%20Dev/acaidarose/components/admin/company/StoreCompanySettingsView.tsx)).
- **Script pronto para Torres Novas**: [`scripts/set_torres_novas_vacation.js`](file:///c:/Users/Henrique%20-%20PC/Desktop/Projetos%20Dev/acaidarose/scripts/set_torres_novas_vacation.js) (`01/12/2026` a `01/02/2027`).

---

## 7. Checklist de Go-Live em Produção (VPS `198.50.117.110`)

Quando autorizado o deploy:
1. Executar `node scripts/migrate_site_settings.js` (cria as 3 tabelas `site_*` de forma idempotente).
2. Executar `node scripts/set_torres_novas_vacation.js` (opcional, configura férias de Torres Novas).
3. Executar `npm run deploy` (sobe imagem atualizada no container `acaidarose-app`).
4. Cutover do Nginx na VPS (`/etc/icontainer/apps/nginx/nginx/conf/conf.d/acaidarose.pt.conf`):
   - Fazer backup `cp acaidarose.pt.conf acaidarose.pt.conf.bak-legado`;
   - Apontar `acaidarose.pt` e `www.acaidarose.pt` para `proxy_pass http://127.0.0.1:3000;` preservando `Host $host`;
   - Validar com `nginx -t && nginx -s reload`.
5. Verificar: `https://acaidarose.pt/`, `https://acaidarose.pt/trajetoria`, `https://app.acaidarose.pt/login` e `https://app.acaidarose.pt/menu?loja=figueira-da-foz`.
