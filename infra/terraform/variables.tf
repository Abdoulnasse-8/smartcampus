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
