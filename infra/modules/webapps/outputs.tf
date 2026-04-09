# ============================================================================
# FRONTEND WEB APP OUTPUTS
# ============================================================================

output "frontend_app_service_name" {
  description = "Frontend App Service name"
  value       = azurerm_linux_web_app.frontend.name
}

output "frontend_app_service_url" {
  description = "Frontend App Service URL"
  value       = "https://${azurerm_linux_web_app.frontend.default_hostname}"
}

output "frontend_app_service_hostname" {
  description = "Frontend App Service hostname"
  value       = azurerm_linux_web_app.frontend.default_hostname
}

# ============================================================================
# SERVICE PLAN OUTPUTS
# ============================================================================

output "frontend_service_plan_id" {
  description = "Frontend Service Plan ID"
  value       = azurerm_service_plan.frontend.id
}
