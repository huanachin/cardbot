# ============================================================================
# CONTAINER REGISTRY
# ============================================================================

resource "azurerm_container_registry" "main" {
  name                = local.resource_names.container_registry
  resource_group_name = azurerm_resource_group.main.name
  location            = azurerm_resource_group.main.location
  sku                 = "Basic"
  admin_enabled       = false

  public_network_access_enabled = true

  tags = local.tags
}

# RBAC assignments for Container Registry
resource "azurerm_role_assignment" "acr_principal_pull" {
  scope                = azurerm_container_registry.main.id
  role_definition_name = "AcrPull"
  principal_id         = local.principal_id
  principal_type       = local.principal_type
}

resource "azurerm_role_assignment" "acr_principal_push" {
  scope                = azurerm_container_registry.main.id
  role_definition_name = "AcrPush"
  principal_id         = local.principal_id
  principal_type       = local.principal_type
}

resource "azurerm_role_assignment" "acr_frontend_pull" {
  scope                = azurerm_container_registry.main.id
  role_definition_name = "AcrPull"
  principal_id         = azurerm_user_assigned_identity.frontend.principal_id
}

# ============================================================================
# CONTAINER APPS ENVIRONMENT
# ============================================================================

resource "azurerm_container_app_environment" "main" {
  name                = local.resource_names.container_env
  location            = azurerm_resource_group.main.location
  resource_group_name = azurerm_resource_group.main.name

  log_analytics_workspace_id = azurerm_log_analytics_workspace.main.id

  tags = local.tags
}

# ============================================================================
# CONTAINER APPS
# ============================================================================

# Frontend Container App
resource "azurerm_container_app" "frontend" {
  name                         = "${var.name}-frontend-${local.resource_token}"
  container_app_environment_id = azurerm_container_app_environment.main.id
  resource_group_name          = azurerm_resource_group.main.name
  revision_mode                = "Single"

  // Image is managed outside of terraform (i.e azd deploy)
  // EasyAuth configs are managed outside of terraform
  lifecycle {
    ignore_changes = [
      template[0].container[0].env,
      template[0].container[0].image,
      ingress[0].cors,
      ingress[0].client_certificate_mode,
      ingress[0].ip_security_restriction
    ]
  }

  identity {
    type         = "SystemAssigned, UserAssigned"
    identity_ids = [azurerm_user_assigned_identity.frontend.id]
  }

  registry {
    server   = azurerm_container_registry.main.login_server
    identity = azurerm_user_assigned_identity.frontend.id
  }

  ingress {
    external_enabled = true
    target_port      = 8080
    traffic_weight {
      percentage      = 100
      latest_revision = true
    }
  }

  # AI Foundry API key (OpenAI + Voice Live comparten el mismo key)
  secret {
    name  = "foundry-key"
    value = module.ai_foundry.ai_foundry_access_key
  }

  # Google Gemini API key (edición de imagen de tarjetas)
  secret {
    name  = "gemini-key"
    value = var.gemini_api_key
  }

  template {
    min_replicas = var.container_app_min_replicas
    max_replicas = var.container_app_max_replicas

    container {
      name   = "main"
      image  = "mcr.microsoft.com/azuredocs/containerapps-helloworld:latest"
      cpu    = var.container_cpu_cores
      memory = var.container_memory_gb

      # ---------------------------------------------------------
      # Azure OpenAI (Spring Boot: openai.endpoint / openai.api-key)
      # endpoint = base AI Foundry endpoint + "openai/v1/"
      # ---------------------------------------------------------
      env {
        name  = "OPENAI_ENDPOINT"
        value = "${module.ai_foundry.endpoint}openai/v1/"
      }

      dynamic "env" {
        for_each = var.disable_local_auth ? [] : [1]
        content {
          name        = "OPENAI_API_KEY"
          secret_name = "foundry-key"
        }
      }

      # ---------------------------------------------------------
      # Azure Voice Live (Spring Boot: voice-live.endpoint / voice-live.api-key)
      # ---------------------------------------------------------
      env {
        name  = "VOICELIVE_ENDPOINT"
        value = "${module.ai_foundry.endpoint}voice-live/realtime"
      }

      dynamic "env" {
        for_each = var.disable_local_auth ? [] : [1]
        content {
          name        = "VOICELIVE_API_KEY"
          secret_name = "foundry-key"
        }
      }

      # ---------------------------------------------------------
      # Google Gemini (Spring Boot: gemini.api-key)
      # ---------------------------------------------------------
      env {
        name        = "GEMINI_API_KEY"
        secret_name = "gemini-key"
      }

      # ---------------------------------------------------------
      # WebSocket (Spring Boot: websocket.*)
      # ---------------------------------------------------------
      env {
        name  = "WEBSOCKET_MAX_CONNECTIONS"
        value = "0"
      }

      env {
        name  = "WEBSOCKET_HEARTBEAT_INTERVAL"
        value = "15"
      }

      env {
        name  = "WEBSOCKET_CONNECTION_TIMEOUT"
        value = "300"
      }

      # ---------------------------------------------------------
      # Infraestructura
      # ---------------------------------------------------------
      env {
        name  = "PORT"
        value = "8080"
      }

      env {
        name  = "APPLICATIONINSIGHTS_CONNECTION_STRING"
        value = azurerm_application_insights.main.connection_string
      }

      env {
        name  = "AZURE_CLIENT_ID"
        value = azurerm_user_assigned_identity.frontend.client_id
      }
    }
  }

  tags = merge(local.tags, {
    "azd-service-name" = "nttcars-client"
  })

  depends_on = [
    azurerm_role_assignment.keyvault_frontend_secrets
  ]
}

# ============================================================================
# ROLE ASSIGNMENTS: Monitoring Metrics Publisher for system-assigned identities
# ============================================================================

# Grant the frontend Container App's system-assigned identity permission to publish metrics
resource "azurerm_role_assignment" "frontend_metrics_publisher_system" {
  scope                = azurerm_application_insights.main.id
  role_definition_name = "Monitoring Metrics Publisher"
  principal_id         = azurerm_container_app.frontend.identity[0].principal_id
}

# Container Apps Environment
output "CONTAINER_APPS_ENVIRONMENT_ID" {
  description = "Container Apps Environment resource ID"
  value       = azurerm_container_app_environment.main.id
}

output "CONTAINER_APPS_ENVIRONMENT_NAME" {
  description = "Container Apps Environment name"
  value       = azurerm_container_app_environment.main.name
}

# Container Apps
output "FRONTEND_CONTAINER_APP_NAME" {
  description = "Frontend Container App name"
  value       = azurerm_container_app.frontend.name
}

output "FRONTEND_CONTAINER_APP_FQDN" {
  description = "Frontend Container App FQDN"
  value       = azurerm_container_app.frontend.ingress[0].fqdn
}

output "FRONTEND_CONTAINER_APP_URL" {
  description = "Frontend Container App URL"
  value       = "https://${azurerm_container_app.frontend.ingress[0].fqdn}"
}
