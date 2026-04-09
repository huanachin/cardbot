# ============================================================================
# AZURE STORAGE ACCOUNT
# ============================================================================

resource "azurerm_storage_account" "main" {
  name                = local.resource_names.storage
  resource_group_name = azurerm_resource_group.main.name
  location            = var.location
  account_tier        = "Standard"
  # Snyk ignore: poc, geo-replication not required
  account_replication_type        = "LRS"
  account_kind                    = "StorageV2"
  min_tls_version                 = "TLS1_2"
  public_network_access_enabled   = true
  allow_nested_items_to_be_public = false

  # Enable blob properties
  blob_properties {
    delete_retention_policy {
      days = 7
    }
  }

  tags = local.tags
}

# Storage containers
resource "azurerm_storage_container" "audioagent" {
  name                  = "audioagent"
  storage_account_id    = azurerm_storage_account.main.id
  container_access_type = "private"
}

resource "azurerm_storage_container" "prompt" {
  name                  = "prompt"
  storage_account_id    = azurerm_storage_account.main.id
  container_access_type = "private"
}

# RBAC assignments for Storage
resource "azurerm_role_assignment" "storage_frontend_contributor" {
  scope                = azurerm_storage_account.main.id
  role_definition_name = "Storage Blob Data Contributor"
  principal_id         = azurerm_user_assigned_identity.frontend.principal_id
}

resource "azurerm_role_assignment" "storage_principal_reader" {
  scope                = azurerm_storage_account.main.id
  role_definition_name = "Storage Blob Data Reader"
  principal_id         = local.principal_id
  principal_type       = local.principal_type
}

resource "azurerm_role_assignment" "storage_principal_contributor" {
  scope                = azurerm_storage_account.main.id
  role_definition_name = "Storage Blob Data Contributor"
  principal_id         = local.principal_id
  principal_type       = local.principal_type
}