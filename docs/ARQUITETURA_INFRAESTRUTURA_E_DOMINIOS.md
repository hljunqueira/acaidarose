# Especificação Técnica: Arquitetura de Infraestrutura, Supabase, VPS e Domínios
**Açaí da Rose — Mapeamento Completo de Servidores, Topologia de Rede, DNS e Banco de Dados**

---

## 1. Topologia Geral da Infraestrutura

A infraestrutura do **Açaí da Rose** foi projetada para alta disponibilidade, isolamento multi-tenant seguro e custo operacional enxuto, operando 100% em nuvem com SSL automático e baixa latência para Portugal e Europa.

```mermaid
graph TD
    subgraph "1. Camada de Borda & DNS (acaidarose.pt)"
        UserMobile["📱 Cliente QR Code"] --> DNS["🌐 DNS / Cloudflare"]
        UserPDV["💻 Operador de Caixa"] --> DNS
        UserTV["📺 Smart TV Salão"] --> DNS
        Admin["🏢 Franqueadora"] --> DNS
    end

    subgraph "2. Servidor VPS Exclusivo (198.50.117.110)"
        DNS -->|HTTPS :443| Proxy["🔒 Reverse Proxy (Nginx / Caddy com SSL Let's Encrypt)"]
        
        Proxy -->|/ ou /admin /pdv /kds| App["⚡ Next.js 15 Standalone Container (:3000)"]
        Proxy -->|/api ou /rest| SupaRest["🔌 Supabase / PostgREST API (:8000)"]
        
        App -->|Consultas SQL & Pools| DB[("🗄️ PostgreSQL 16 Dedicado (:5432)")]
        SupaRest --> DB
        
        DB --> StorageVol["💾 Volume Persistente NVMe (/root/acaidarose/data)"]
        DB --> BackupCron["⏰ Script de Backup Diário 03:00 AM (/root/acaidarose/backups)"]
    end

    subgraph "3. Mídia & Vídeos (Zero Sobrecarga de Servidor)"
        CDN["☁️ Supabase Storage / Cloudflare R2 (Edge CDN)"]
        UserMobile -.->|Streaming de Vídeos dos Stories| CDN
        UserTV -.->|Vídeos Promocionais| CDN
    end
```

---

## 2. Especificações da VPS de Produção

| Dimensão | Especificação Técnica |
| :--- | :--- |
| **Endereço IP** | `198.50.117.110` |
| **Hostname Oficial** | `vps11110.panel.icontainer.site` |
| **Sistema Operacional** | **Ubuntu 26.04 LTS** (Kernel `7.0.0-30-generic`) |
| **Processamento (CPU)** | **4 vCPUs AMD EPYC** @ 2.60 GHz |
| **Memória RAM** | **6 GB RAM DDR4** (+ **2 GB Swapfile** ativado) |
| **Armazenamento** | **100 GB NVMe** de altíssima velocidade de I/O |
| **Fuso Horário Oficial** | `Europe/Lisbon` (WEST, +01:00) |
| **Portas Liberadas (UFW)** | `22` (SSH), `80` (HTTP), `443` (HTTPS), `25` (SMTP Inbound), `465` (SMTPS), `587` (Submission), `993` (IMAPS), `2090` (Painel ICP) |
| **Proteção Ativa** | **Fail2ban** (bloqueio automático de força bruta no SSH) |
| **Acesso SSH** | Chave pública RSA configurada (acesso sem senha) |

---

## 3. Mapeamento de Domínios & DNS (Cloudflare + VPS Dedicada)

O sistema opera 100% hospedado na **VPS Dedicada** (`198.50.117.110`), através da plataforma Next.js Standalone em container Docker (`acaidarose-app`) e Nginx proxy reverso sob proteção Cloudflare:

### A. Domínios Oficiais & Separação de Responsabilidades:
* **Site Institucional Oficial (Next.js `/site` & `/trajetoria`)**: `https://acaidarose.pt` (e `https://www.acaidarose.pt`) — gerenciado pelo CMS **Gerenciamento Site** na Franqueadora Master, com redirects 301 de URLs legadas do WordPress (`middleware.ts`).
* **Plataforma Operacional & QR Codes**: `https://app.acaidarose.pt` (Login, PDV, KDS, Admin Franqueadora/Lojas).
* **Painel TI**: `https://app.acaidarose.pt/dev`
* **Cardápio Digital (QR Codes físicos preservados)**: `https://app.acaidarose.pt/menu`, `/receipt/[id]`, `/chamada`, `/tv`.
* **Documentação detalhada do CMS e Cutover Nginx**: [`GERENCIAMENTO_SITE_TIMELINE_E_FERIAS.md`](./GERENCIAMENTO_SITE_TIMELINE_E_FERIAS.md).

### B. Registros DNS no Cloudflare:
Consulte o guia atualizado: [`GUIA_DE_APONTAMENTOS_DNS_E_DOMINIOS.md`](./GUIA_DE_APONTAMENTOS_DNS_E_DOMINIOS.md).

| Tipo | Nome do Host | Destino / Valor | Finalidade |
| :--- | :--- | :--- | :--- |
| **A** | `app` | `198.50.117.110` | Plataforma Oficial (Login, PDV, TV, KDS e Cardápio QR Code) |
| **A** | `@` (raiz) | `198.50.117.110` | Site Institucional Oficial (`acaidarose.pt` → rewrite `/site` e `/trajetoria`) |
| **A** | `api` | `198.50.117.110` | API Gateway REST |
| **CNAME** | `www` | `acaidarose.pt` | Redirecionamento da raiz |
| **A** | `mail` | `198.50.117.110` | Servidor de Correio Poste.io (DNS Only) |

---

## 4. Estrutura de Containers Docker na VPS (`/root/acaidarose`)

### Árvore de Diretórios no Servidor:
```
/root/acaidarose/
├── docker-compose.yml          # Orquestrador da stack de produção (db, caddy, mailserver)
├── .env.production             # Segredos, chaves de API e credenciais
├── data/
│   ├── postgresql/             # Volume persistente do PostgreSQL 16 no NVMe
│   ├── mail_data/              # Volume persistente do Poste.io (Maildir, SQLite, DKIM)
│   ├── caddy_data/             # Certificados SSL Let's Encrypt geridos pelo Caddy
│   └── caddy_config/           # Configurações dinâmicas do Caddy
├── backups/                    # Dumps diários compactados (.sql.gz e mail_data.tar.gz)
└── config/
    └── caddy/                  # Configuração do Caddyfile
```

### Arquitetura do `docker-compose.yml`:
```yaml
version: '3.8'

services:
  # 1. Banco de Dados Relacional PostgreSQL 16
  db:
    image: postgres:16-alpine
    container_name: acaidarose-db
    restart: always
    environment:
      POSTGRES_DB: ${POSTGRES_DB}
      POSTGRES_USER: ${POSTGRES_USER}
      POSTGRES_PASSWORD: ${POSTGRES_PASSWORD}
    volumes:
      - ./data/postgresql:/var/lib/postgresql/data
      - ./backups:/backups
    ports:
      - "5432:5432"
    networks:
      - acaidarose-net

  # 2. Reverse Proxy com SSL Automático Let's Encrypt (Caddy)
  caddy:
    image: caddy:2-alpine
    container_name: acaidarose-caddy
    restart: always
    ports:
      - "80:80"
      - "443:443"
    volumes:
      - ./config/caddy/Caddyfile:/etc/caddy/Caddyfile
      - ./data/caddy_data:/data
      - ./data/caddy_config:/config
    networks:
      - acaidarose-net
    depends_on:
      - db

  # 3. Servidor de E-mail Corporativo Poste.io (Híbrido)
  mailserver:
    image: analogic/poste.io:latest
    container_name: acaidarose-mail
    restart: always
    environment:
      - HTTPS=OFF
      - DISABLE_CLAMAV=TRUE
      - DISABLE_ROUNDCUBE=FALSE
      - TZ=Europe/Lisbon
      - LETSENCRYPT_EMAIL=admin@acaidarose.pt
      - LETSENCRYPT_HOST=mail.acaidarose.pt
    deploy:
      resources:
        limits:
          memory: 1536M
    logging:
      driver: "json-file"
      options:
        max-size: "50m"
        max-file: "3"
    volumes:
      - ./data/mail_data:/data
      - /etc/localtime:/etc/localtime:ro
    ports:
      - "25:25"               # SMTP Inbound (Recepção externa)
      - "465:465"             # SMTPS (Envio criptografado SSL direto)
      - "587:587"             # Submission (Envio autenticado STARTTLS)
      - "993:993"             # IMAPS (Acesso seguro a caixas de correio)
      - "127.0.0.1:8880:80"   # Interface Web / Webmail (Acesso interno via Caddy)
    networks:
      - acaidarose-net
    depends_on:
      - db

networks:
  acaidarose-net:
    name: acaidarose-net
    driver: bridge
```

---

## 5. Arquitetura do Banco de Dados: PostgreSQL 16 Nativo (Alta Performance)

Optou-se pela arquitetura de **PostgreSQL 16 Puro (Alpine Docker)** com conexão direta e connection pooling pelo Next.js, em substituição à stack completa de microsserviços pesados do Supabase Self-Hosted.

### Benefícios da Decisão Técnica:
1. **Consumo de Memória Mínimo**: Utiliza apenas **~150 MB a 250 MB de RAM** (contra ~1.8 GB da stack completa com 10 microsserviços), deixando **mais de 4 GB de RAM livres** para o Next.js e o Poste.io processarem requisições em pico.
2. **Consultas SQL de Baixa Latência**: Conexão direta via pool nativo (`pg` / Prisma / Drizzle) sem camadas intermediárias de proxy REST.
3. **Poder de `JSONB` Nativo**: Armazenamento e indexação dos itens dos copos de açaí com total flexibilidade e velocidade.
4. **Interface Visual de Gestão**: Suporte nativo ao **Prisma Studio**, **DBeaver** ou **pgAdmin** para auditoria e gestão da base sem overhead de containers adicionais.
5. **Mídia e Mídias em Vídeo (Edge Storage)**:
   - Vídeos dos Stories (3–5s, ~1.5 MB) e fotos servidos diretamente via **Cloudflare R2 / S3 / Supabase Storage com Edge CDN**, garantindo **zero consumo de banda e zero carga na VPS**.

---

## 6. Política de Backup e Continuidade de Negócio

* **Frequência**: Diária às **03:00 AM** (horário de Lisboa).
* **Script de Execução Automática (Cron Job)**:
  ```bash
  # 1. Backup do PostgreSQL 16
  docker exec acaidarose-db pg_dump -U acai_admin acaidarose_prod | gzip > /root/acaidarose/backups/backup_$(date +\%Y\%m\%d_\%H\%M\%S).sql.gz

  # 2. Backup do Servidor de E-mail Poste.io
  tar -czf /root/acaidarose/backups/mail_data_$(date +\%Y\%m\%d_\%H\%M\%S).tar.gz -C /root/acaidarose/data mail_data
  ```
* **Retenção**: Histórico dos últimos **30 dias** mantido em disco NVMe com rotação automática de arquivos antigos.
* **Tempo de Restauração (RTO)**: Menos de **5 minutos** em caso de desastre.

---

## 7. Servidor de E-mail Corporativo Híbrido (Poste.io + SMTP Relay)

A infraestrutura conta com o **Poste.io** para gestão de caixas corporativas, webmail Roundcube e acesso IMAP/POP3 nos telemóveis e computadores das lojas e da franqueadora:

1. **Recepção de E-mails (Inbound)**: O tráfego externo chega diretamente na porta `25 TCP` da VPS, sendo armazenado no volume NVMe persistente (`./data/mail_data`).
2. **Envio de E-mails (Outbound)**: Roteado obrigatoriamente através de **Smart Host / SMTP Relay autenticado** (ex.: Brevo ou Amazon SES na porta 587 STARTTLS). Isso torna o envio imune a restrições de porta 25 da VPS e garante 100% de reputação e entregabilidade na Caixa de Entrada do Gmail e Outlook.
3. **Autoconfiguração Móvel**: Suporte a `autoconfig.acaidarose.pt` e `autodiscover.acaidarose.pt` integrados ao Caddy para configuração com 1 clique no iOS e Thunderbird.
4. **Isolamento de Recursos**: Limite estrito de 1.5 GB de RAM para o Poste.io e rotação de logs Docker em 50 MB, assegurando prioridade absoluta ao banco PostgreSQL 16.

---

## 8. Arquitetura Self-Hosted Standalone na VPS (Migração da Vercel)

Devido ao término da cota gratuita da Vercel e aumento de consumo, a plataforma Next.js 15 foi migrada para rodar nativamente como **Node.js 20 Standalone em Docker** (`acaidarose-app`) na mesma VPS do PostgreSQL:
- **Build Local / Standalone**: O build é compilado localmente (`output: standalone`) e transferido via SCP, consumindo apenas ~120MB de RAM na VPS sem onerar o PostgreSQL 16.
- **Roteamento Nginx**: O Nginx gerencia `app.acaidarose.pt` (proxy na porta 3000), `api.acaidarose.pt` e mantém o site legado em `acaidarose.pt`.
- **Custo Zero Adicional**: Sem dependência de planos pagos da Vercel.


