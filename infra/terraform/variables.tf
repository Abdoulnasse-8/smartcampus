variable "environment" {
  type    = string
  default = "dev"
}

variable "naming" {
  type    = string
  default = "smartcampus"
}

variable "docker_host" {
  type    = string
  default = "unix:///var/run/docker.sock"
}

variable "demo_port" {
  type    = number
  default = 8082
  validation {
    condition     = contains([8082, 8083], var.demo_port)
    error_message = "Le TP utilise 8082 puis 8083."
  }
}
