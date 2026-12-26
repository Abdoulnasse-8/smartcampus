"""Contrôles locaux sans Docker et sans téléchargement de provider."""
import json
from pathlib import Path
import subprocess
import tempfile
import unittest

import lab


class Offline(unittest.TestCase):
    def test_inventories_and_ports(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            source = (lab.NODES / "main.tf").read_text(encoding="utf-8")
            start = source.index('variable "http_offset"')
            end = source.index('resource "docker_network"')
            for path in (lab.NODES / "hosts.tftpl", lab.NODES / "outputs.tf",
                         lab.TF / "variables.tf"):
                (root / path.name).write_bytes(path.read_bytes())
            (root / "main.tf").write_text(source[start:end] +
                'output "ports" { value = [for node in local.noeuds : node.http] }\n',
                encoding="utf-8")
            lab.tf(root, "validate")
            for offset in [0, 100]:
                lab.tf(root, "plan", "-input=false", "-out=tfplan", f"-var=http_offset={offset}",
                       "-var=demo_port=8083", quiet=True)
                outputs = json.loads(lab.run("terraform", "show", "-json", "tfplan",
                                              cwd=root, quiet=True))["planned_values"]["outputs"]
                self.assertEqual(outputs["ports"]["value"], [8081 + offset, 8082 + offset])
                self.assertEqual(outputs["inventaire_docker"]["value"], "[web]\nweb1\nweb2")
                self.assertEqual(outputs["inventaire"]["value"].splitlines(), [
                    "[web]", "web1 ansible_host=127.0.0.1 ansible_port=2221",
                    "web2 ansible_host=127.0.0.1 ansible_port=2222"])
            with self.assertRaises(subprocess.CalledProcessError):
                subprocess.run(["terraform", "plan", "-input=false", "-var=demo_port=8081"],
                               cwd=root, capture_output=True, check=True)

    def test_playbook_yaml(self):
        import yaml
        files = list((lab.ANS / "ansible").rglob("*.yml"))
        self.assertGreaterEqual(len(files), 6)
        for path in files:
            if path.name != "vault.yml":
                self.assertTrue(yaml.safe_load(path.read_text(encoding="utf-8")))


if __name__ == "__main__":
    unittest.main()
