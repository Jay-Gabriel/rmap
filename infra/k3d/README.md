# Local k3d + Helm + Jaeger

Run the RMap API stack locally with OpenTelemetry tracing exported to Jaeger.

## Prerequisites
- `docker`, `k3d`, `kubectl`, and `helm`

## Quick Start
```bash
# 1. Create a local k3d cluster
k3d cluster create rmap-local -p "16686:16686@loadbalancer"

# 2. Supply DB credentials via Secret (replace placeholders)
kubectl create secret generic rmap-secrets \
  --from-literal=postgres-password='CHANGE_ME' \
  --from-literal=database-url='postgresql://rmap:CHANGE_ME@rmap-postgres:5432/rmap'

# 3. Validate and install the Helm chart
helm template rmap infra/helm/rmap >/dev/null
helm upgrade --install rmap infra/helm/rmap --set api.image=rmap-api:local

# 4. Open Jaeger UI
kubectl port-forward svc/rmap-jaeger 16686:16686
# Visit http://localhost:16686 and select service "rmap-api"
```

For Docker Compose only, this starts Postgres, Redis, MinIO and Jaeger (the API is not part of
`infra/docker-compose.yml`; run it separately with `OTEL_EXPORTER_OTLP_ENDPOINT=http://127.0.0.1:4318/v1/traces`):
`docker compose -f infra/docker-compose.yml -f infra/compose.otel.yml up`
