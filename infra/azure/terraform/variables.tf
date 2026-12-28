variable "subscription_id" {
  description = "Azure Student subscription ID. Keep it in the ignored local tfvars file."
  type        = string
  sensitive   = true
}

variable "location" {
  description = "Azure region selected after checking this subscription's VM quota."
  type        = string
}

variable "vm_size" {
  description = "Small Ubuntu VM; confirm availability for the Student subscription before apply."
  type        = string
  default     = "Standard_B2s"
}

variable "admin_username" {
  type    = string
  default = "smartcampus"
}

variable "admin_source_cidr" {
  description = "Public IPv4 CIDR allowed to SSH, for example 203.0.113.8/32."
  type        = string
}

variable "ssh_public_key" {
  description = "Contents of the deployer's SSH .pub file. Never put a private key here."
  type        = string
}

variable "name_prefix" {
  type    = string
  default = "smartcampus"
}

