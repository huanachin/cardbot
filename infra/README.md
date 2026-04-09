# Infraestructura — NTT Card (Terraform)

Provisiona en Azure: Resource Group, AI Foundry (Voice Live + OpenAI), Container Registry, Container Apps y Key Vault.

> Solo necesitas esto si vas a crear la infraestructura desde cero. Si ya tienes los recursos en Azure, ve directo al [README principal](../README.md#despliegue-en-azure-paso-a-paso).

---

## Prerrequisitos

```bash
brew install azure-cli terraform
az login
```

## Estructura

```
infra/
├── main.tf           # Providers, resource group, naming
├── containers.tf     # Container Registry + Container App
├── ai-foundry.tf     # Azure AI Foundry (OpenAI + Voice Live)
├── keyvault.tf       # Key Vault
├── core.tf           # Log Analytics + Application Insights
├── variables.tf      # Variables de entrada
├── outputs.tf        # Outputs (URL de la app, nombre del ACR, etc.)
├── modules/ai/       # Módulo AI Foundry
└── params/
    ├── main.tfvars.dev.json   # Parámetros entorno dev
    └── main.tfvars.dex.json   # Parámetros entorno dex
```

## Variables requeridas

| Variable | Descripción | Ejemplo |
|---|---|---|
| `environment_name` | Nombre del entorno | `dev` |
| `name` | Prefijo de recursos | `nttcard` |
| `location` | Región Azure | `swedencentral` |
| `gemini_api_key` | Google Gemini API key (sensible) | — |

Las demás variables tienen valores por defecto en `variables.tf`.

## Despliegue

```bash
cd infra

# 1. Inicializar providers (requiere storage account para el estado remoto)
terraform init \
  -backend-config="storage_account_name=$RS_STORAGE_ACCOUNT" \
  -backend-config="resource_group_name=$RS_RESOURCE_GROUP" \
  -backend-config="container_name=$RS_CONTAINER_NAME"

# 2. Copiar parámetros del entorno
cp params/main.tfvars.dev.json main.tfvars.json

# 3. Planificar
export TF_VAR_gemini_api_key=<tu-gemini-key>
terraform plan -var-file=main.tfvars.json

# 4. Aplicar
terraform apply -var-file=main.tfvars.json
```

Al finalizar, los outputs muestran el nombre del Container App y del registry para usar en el [despliegue Docker](../README.md#despliegue-en-azure-paso-a-paso).

## Destruir

```bash
terraform destroy -var-file=main.tfvars.json
```
