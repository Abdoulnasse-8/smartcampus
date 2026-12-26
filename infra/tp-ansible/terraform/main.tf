terraform {
  required_providers {
    docker = {
      source  = "kreuzwerker/docker"
      version = "~> 3.0"
    }
  }
}

variable "docker_host" {
  type    = string
  default = "unix:///var/run/docker.sock"
}

provider "docker" {
  host = var.docker_host
}

variable "http_offset" {
  type    = number
  default = 0
  validation {
    condition     = contains([0, 100], var.http_offset)
    error_message = "Décalage attendu : 0 ou 100."
  }
}

locals {
  noeuds = {
    web1 = { ssh = 2221, http = 8081 + var.http_offset }
    web2 = { ssh = 2222, http = 8082 + var.http_offset }
  }
}

resource "docker_network" "lab" {
  name = "smartcampus-tp-ansible"
}

resource "docker_image" "noeud" {
  name = "smartcampus-noeud:1.0"

  build {
    context = abspath("${path.module}/noeud")
  }

  triggers = {
    dockerfile = filesha1("${path.module}/noeud/Dockerfile")
    cle        = filesha1("${path.module}/noeud/cle.pub")
  }
}

resource "docker_container" "web" {
  for_each = local.noeuds

  name     = each.key
  hostname = each.key
  image    = docker_image.noeud.image_id

  networks_advanced {
    name = docker_network.lab.name
  }

  ports {
    internal = 22
    external = each.value.ssh
    ip       = "127.0.0.1"
  }

  ports {
    internal = 80
    external = each.value.http
    ip       = "127.0.0.1"
  }
}
