"""Lance les TP SmartCampus sur le moteur Docker local."""
import argparse
import json
import os
from pathlib import Path
import subprocess
import sys
import time
from urllib.request import build_opener, ProxyHandler

ROOT = Path(__file__).resolve().parent
TF = ROOT / "terraform"
ANS = ROOT / "tp-ansible"
NODES = ANS / "terraform"
REPORT = ROOT / "preuves"
HOST = "npipe:////./pipe/docker_engine" if os.name == "nt" else "unix:///var/run/docker.sock"
IMAGE = "smartcampus-ansible-control:tp"
NET = "smartcampus-tp-ansible"
http = build_opener(ProxyHandler({}))


def run(*args, cwd=ROOT, data=None, log=None, quiet=False):
    result = subprocess.run(args, cwd=cwd, input=data, stdout=subprocess.PIPE,
                            encoding="utf-8", errors="replace")
    if not quiet or result.returncode:
        print(result.stdout, end="", flush=True)
    if log:
        (REPORT / log).write_text(result.stdout, encoding="utf-8")
    result.check_returncode()
    return result.stdout.strip()


def docker(*args, **kwargs):
    return run("docker", "--host", HOST, *args, **kwargs)


def tf(folder, command, *args, **kwargs):
    # `terraform state list` does not accept `-no-color` after `state`.
    options = () if command == "state" else ("-no-color",)
    return run("terraform", command, *options, *args, cwd=folder, **kwargs)


def init(folder):
    tf(folder, "init", "-input=false", "-lockfile=readonly")
    tf(folder, "validate")


def deploy(folder, label, variable, allowed_replacement=None):
    plan = folder / "tfplan"
    try:
        tf(folder, "plan", "-input=false", "-out=tfplan", variable, log=label+"-plan.txt")
        details = json.loads(run("terraform", "show", "-json", "tfplan", cwd=folder, quiet=True))
        for change in details.get("resource_changes", []):
            actions = change["change"]["actions"]
            if "delete" in actions and (change["address"] != allowed_replacement or "create" not in actions):
                raise RuntimeError("Remplacement imprÃ©vu, plan non appliquÃ© : " + change["address"])
        tf(folder, "apply", "-input=false", "tfplan", log=label+"-apply.txt")
    finally:
        plan.unlink(missing_ok=True)
    tf(folder, "output", log=label+"-outputs.txt")
    tf(folder, "state", "list", log=label+"-state.txt")
    docker("ps", "--filter", "name=smartcampus" if folder == TF else "name=web",
           "--format", "{{.Names}} {{.Status}} {{.Ports}}", log=label+"-docker.txt")


def page(port, server=None):
    url = f"http://127.0.0.1:{port}/"
    for attempt in range(25):
        try:
            with http.open(url, timeout=3) as response:
                html = response.read().decode()
                header = response.headers.get("X-Serveur")
                valid = (header == server and "Serveur : "+server in html) if server else "Welcome to nginx!" in html
                if response.status != 200 or not valid:
                    raise RuntimeError("RÃ©ponse HTTP inattendue sur "+url)
                print(url, response.status, header or "Nginx")
                (REPORT / f"http-{port}.html").write_text(html, encoding="utf-8")
                return
        except (OSError, RuntimeError):
            if attempt == 24:
                raise
            time.sleep(1)


def nginx():
    init(TF)
    # Ã‰viter un aller-retour 8083 -> 8082 -> 8083 lors des relances.
    current = {}
    if (TF / "terraform.tfstate").exists():
        current = json.loads(run("terraform", "show", "-json", cwd=TF, quiet=True))
    modules = current.get("values", {}).get("root_module", {}).get("child_modules", [])
    migrated = any(r["address"] == "module.demo.docker_container.web" and
                   any(p["external"] == 8083 for p in r["values"]["ports"])
                   for m in modules for r in m.get("resources", []))
    if not migrated:
        deploy(TF, "01-initial", "-var=demo_port=8082")
        page(8081)
        page(8082)
    deploy(TF, "02-modification", "-var=demo_port=8083", "module.demo.docker_container.web")
    page(8081)
    page(8083)
    tf(TF, "plan", "-input=false", "-detailed-exitcode", "-var=demo_port=8083", log="03-stabilite.txt")
    tf(TF, "plan", "-input=false", "-var=demo_port=8083", "-var=environment=test", log="04-simulation.txt")


def configure():
    docker("build", "-t", IMAGE, str(ANS / "ansible"))
    key = docker("run", "--rm", "-v", "smartcampus-lab-keys:/keys", IMAGE, "init", quiet=True)
    if not key.startswith("ssh-ed25519 ") or "\n" in key:
        raise RuntimeError("ClÃ© publique du laboratoire invalide")
    public = NODES / "noeud/cle.pub"
    if public.exists() and public.read_text().strip() != key:
        raise RuntimeError("Une autre clÃ© publique est dÃ©jÃ  utilisÃ©e dans ce dossier.")
    public.write_text(key+"\n", encoding="ascii")
    init(NODES)
    deploy(NODES, "05-noeuds", "-var=http_offset=100")
    inventory = ANS / "ansible/inventaire/hosts.ini"
    inventory.parent.mkdir(exist_ok=True)
    inventory.write_text(tf(NODES, "output", "-raw", "inventaire", quiet=True)+"\n", encoding="utf-8")
    known = ""
    for name in ["web1", "web2"]:
        hostkey = docker("exec", name, "sh", "-c",
                         "for i in $(seq 1 30); do if test -s /etc/ssh/ssh_host_ed25519_key.pub; then "
                         "cat /etc/ssh/ssh_host_ed25519_key.pub; exit 0; fi; sleep 1; done; exit 1", quiet=True)
        known += name+" "+hostkey+"\n"
    docker("run", "--rm", "-i", "--network", NET, "-v", "smartcampus-lab-keys:/keys:ro",
           IMAGE, "configure", tf(NODES, "output", "-raw", "inventaire_docker", quiet=True),
           data=known, log="06-ansible.txt")
    page(8181, "web1")
    page(8182, "web2")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("mode", choices=["terraform", "ansible", "tout", "validation"])
    mode = parser.parse_args().mode
    REPORT.mkdir(exist_ok=True)
    if os.environ.get("TF_WORKSPACE", "default") != "default" or os.environ.get("TF_DATA_DIR"):
        sys.exit("Utiliser le workspace Terraform local par dÃ©faut pour ce laboratoire.")
    os.environ["TF_VAR_docker_host"] = HOST
    run("terraform", "version")
    run("terraform", "fmt", "-check", "-recursive")
    if mode == "validation":
        init(TF)
        init(NODES)
        return
    if docker("info", "--format", "{{.OSType}}", quiet=True) != "linux":
        raise RuntimeError("Activer les conteneurs Linux dans Docker Desktop.")
    if mode in ("terraform", "tout"):
        nginx()
    if mode in ("ansible", "tout"):
        configure()
    print("ContrÃ´les rÃ©ussis. Preuves dans", REPORT)


if __name__ == "__main__":
    try:
        main()
    except (OSError, RuntimeError, subprocess.CalledProcessError) as exc:
        sys.exit(f"ArrÃªt du TP : {exc}")

