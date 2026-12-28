output "public_ip" {
  value = azurerm_public_ip.app.ip_address
}

output "ssh_command" {
  value = "ssh ${var.admin_username}@${azurerm_public_ip.app.ip_address}"
}

output "ansible_inventory" {
  value = "[smartcampus]\n${azurerm_public_ip.app.ip_address} ansible_user=${var.admin_username}\n"
}

