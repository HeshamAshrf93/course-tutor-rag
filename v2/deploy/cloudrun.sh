#!/usr/bin/env bash
# Deploy Mo3ed RAG v2 to Google Cloud Run. Run from the repository root after `gcloud auth login`.
#   PROJECT_ID=my-project REGION=europe-west1 ./v2/deploy/cloudrun.sh
# Secrets live in Secret Manager (created once below); nothing secret is baked into the image.
set -euo pipefail
: "${PROJECT_ID:?set PROJECT_ID}"
REGION="${REGION:-europe-west1}"
SERVICE="${SERVICE:-mo3ed-rag}"
REPO="${REPO:-mo3ed}"
IMAGE="$REGION-docker.pkg.dev/$PROJECT_ID/$REPO/$SERVICE:$(git rev-parse --short HEAD)"

gcloud config set project "$PROJECT_ID" >/dev/null
gcloud services enable run.googleapis.com artifactregistry.googleapis.com cloudbuild.googleapis.com secretmanager.googleapis.com
gcloud artifacts repositories describe "$REPO" --location "$REGION" >/dev/null 2>&1 ||
  gcloud artifacts repositories create "$REPO" --repository-format docker --location "$REGION"

# Create any missing secret; you are prompted for its value (input is hidden).
for name in mo3ed-api-keys mo3ed-qdrant-url mo3ed-qdrant-api-key mo3ed-groq-api-key mo3ed-langfuse-public mo3ed-langfuse-secret; do
  if ! gcloud secrets describe "$name" >/dev/null 2>&1; then
    read -rsp "Value for $name: " value; echo
    printf '%s' "$value" | gcloud secrets create "$name" --data-file=-
  fi
done

cat > /tmp/cloudbuild.yaml <<YAML
steps:
- name: gcr.io/cloud-builders/docker
  args: [build, -f, v2/Dockerfile, -t, $IMAGE, .]
images: [$IMAGE]
YAML
gcloud builds submit --config /tmp/cloudbuild.yaml .

gcloud run deploy "$SERVICE" --image "$IMAGE" --region "$REGION" --allow-unauthenticated \
  --cpu 1 --memory 1Gi --concurrency 20 --min-instances 0 --max-instances 3 --timeout 120 \
  --set-env-vars EMBEDDINGS=fastembed,LLM_PROVIDER=groq,CORS_ORIGINS="${CORS_ORIGINS:-}" \
  --set-secrets API_KEYS=mo3ed-api-keys:latest,QDRANT_URL=mo3ed-qdrant-url:latest,QDRANT_API_KEY=mo3ed-qdrant-api-key:latest,GROQ_API_KEY=mo3ed-groq-api-key:latest,LANGFUSE_PUBLIC_KEY=mo3ed-langfuse-public:latest,LANGFUSE_SECRET_KEY=mo3ed-langfuse-secret:latest

URL=$(gcloud run services describe "$SERVICE" --region "$REGION" --format 'value(status.url)')
echo "Deployed: $URL"
curl -fsS "$URL/health" && echo
