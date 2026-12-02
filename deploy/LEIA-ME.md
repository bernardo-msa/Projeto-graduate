# Deploy de demonstração do Graduate (Sprint 4)

Configuração separada do ambiente de desenvolvimento (`compose.yml` continua igual).
Sobe **PostgreSQL + Keycloak + NestJS + React** com Docker Compose, todos atrás de um
nginx numa única porta (`8088`). Frontend, API e login ficam na **mesma URL**:

| Caminho              | Serviço                   |
|----------------------|---------------------------|
| `/`                  | React (build de produção) |
| `/graduate/api/v1`   | API NestJS                |
| `/auth`              | Keycloak                  |

O script gera senhas novas (Postgres, admin do Keycloak e usuário `neap.demo`) em
`deploy/.gerado/`, pasta ignorada pelo git. O console admin do Keycloak fica bloqueado na URL pública.

## Opção A (recomendada): GitHub Codespaces, gratuito e na nuvem

O Graduate roda numa máquina virtual do GitHub, não no notebook.
Contas pessoais têm cota gratuita mensal (120 core-horas, ou seja, 60 h numa máquina de 2 núcleos), sem cartão.

1. **Aumente o tempo de inatividade**: <https://github.com/settings/codespaces> →
   *Default idle timeout* → **240** minutos. (O padrão é 30 min e o codespace desligaria no meio da apresentação.)
2. No repositório: **Code → Codespaces → ⋯ → New with options**.
   Branch `main`, máquina **2-core (8 GB)** ou 4-core. *Create codespace*.
3. No terminal do codespace:
   ```bash
   bash deploy/deploy.sh
   ```
   A primeira vez leva de 5 a 10 minutos (baixa imagens e compila). No fim ele mostra a URL e a senha do `neap.demo`.
4. Aba **PORTS** → porta **8088** → botão direito → **Port Visibility → Public**.
5. Teste no **celular usando 4G** (Wi-Fi desligado). O GitHub pode mostrar um aviso
   de "porta de desenvolvimento". Clique em **Continue**.

**No dia da apresentação:** abra o codespace 20 a 30 minutos antes (github.com/codespaces).
Se ele tiver desligado, ao reabrir rode `bash deploy/deploy.sh` de novo.
A URL continua a mesma e os dados ficam preservados. Confira se a porta 8088 continua *Public*.
Deixe a aba do codespace aberta durante a apresentação.

## Opção B (plano reserva): notebook + Cloudflare Tunnel

Funciona sem conta, mas depende do notebook ligado. Apresente como "túnel", não como deploy.

```bash
# terminal 1 (deixe aberto)
cloudflared tunnel --url http://127.0.0.1:8088
# terminal 2, com a URL que o cloudflared mostrou
bash deploy/deploy.sh https://SUA-URL.trycloudflare.com
```

## Comandos úteis

```bash
# status e logs
docker compose -f deploy/compose.deploy.yml --env-file deploy/.gerado/deploy.env ps
docker compose -f deploy/compose.deploy.yml --env-file deploy/.gerado/deploy.env logs -f backend
# ver a senha do neap.demo de novo
grep DEMO_PASSWORD deploy/.gerado/deploy.env
# parar (mantém o banco) / parar e apagar o banco
bash deploy/parar.sh
bash deploy/parar.sh --apagar-dados
```

## Problemas comuns

- **"Invalid redirect uri" no login**: a URL mudou. Rode `bash deploy/deploy.sh` de novo (com a URL nova, na opção B).
- **Login funciona mas a lista dá 401**: o `KEYCLOAK_ISSUER` não bate com a URL. Rode o deploy de novo e veja `logs backend`.
- **502 logo após subir**: o backend ainda está compilando ou o Keycloak ainda está iniciando. Espere 1 ou 2 minutos.
- **Página do GitHub pedindo login**: a porta 8088 ainda está *Private*. Marque como *Public*.
