output "inventaire" {
  value = templatefile("${path.module}/hosts.tftpl", {
    noeuds = local.noeuds
  })
}

output "inventaire_docker" {
  value = join("\n", concat(["[web]"], keys(local.noeuds)))
}
