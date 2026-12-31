FROM golang:1.27.5-bookworm AS go
WORKDIR /codigo
COPY backend/go.mod backend/go.sum ./
RUN go mod download
COPY backend/cmd ./cmd
COPY backend/internal ./internal
RUN CGO_ENABLED=0 GOMAXPROCS=2 go build -tags timetzdata -trimpath -o /binarios/ ./cmd/...

FROM debian:bookworm-slim AS servidor
WORKDIR /treinopp
COPY --from=go /etc/ssl/certs/ca-certificates.crt /etc/ssl/certs/
COPY --from=go /binarios/ /usr/local/bin/
COPY backend/db/migrations db/migrations
USER 65532:65532
CMD ["api"]

FROM go AS primeira-build
COPY backend/operacao/primeira ./operacao/primeira
RUN CGO_ENABLED=0 GOMAXPROCS=2 go build -trimpath -o /primeira ./operacao/primeira

FROM debian:bookworm-slim AS primeira
COPY --from=primeira-build /primeira /usr/local/bin/primeira
ENTRYPOINT ["sh", "/iniciar.sh", "/credenciais/banco", "/credenciais/identidade", "--", "primeira"]

FROM node:22-bookworm-slim AS painel-build
ENV NEXT_TELEMETRY_DISABLED=1
WORKDIR /painel
COPY package.json yarn.lock ./
RUN yarn install --frozen-lockfile --non-interactive && yarn cache clean
COPY tsconfig.json next.config.mjs ./
COPY backend/clientes/api.d.ts backend/clientes/
COPY src src
COPY public public
RUN TREINOPP_STANDALONE=1 yarn build

FROM node:22-bookworm-slim AS painel
ENV NEXT_TELEMETRY_DISABLED=1 NODE_ENV=production PORT=3000
WORKDIR /painel
COPY --from=painel-build --chown=node:node /painel/.next/standalone ./
COPY --from=painel-build /painel/.next/static .next/static
COPY --from=painel-build /painel/public public
USER node
CMD ["sh","-c","HOSTNAME=0.0.0.0 exec node server.js"]
