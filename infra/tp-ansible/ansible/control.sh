#!/usr/bin/env bash
set -euo pipefail
umask 077
if [[ "$1" == init ]]; then
  if [[ ! -f /keys/deploy ]]; then
    ssh-keygen -q -t ed25519 -N '' -C smartcampus-lab -f /keys/deploy
  fi
  if [[ ! -f /keys/pass ]]; then
    python -c 'import secrets; print(secrets.token_hex(32))' > /keys/pass
  fi
  if [[ ! -f /keys/vault.yml ]]; then
    python -c 'import secrets; print("vault_db_password: " + secrets.token_hex(32))' |
      ansible-vault encrypt --output /keys/vault.yml - >&2
  fi
  cat /keys/deploy.pub
  exit 0
fi
mkdir -p /root/.ssh inventaire
cat > /root/.ssh/known_hosts
cp /keys/vault.yml group_vars/web/vault.yml
printf '%s\n' "$2" > inventaire/hosts.ini
ansible web -m ansible.builtin.wait_for_connection -a 'timeout=90'
ansible-playbook site.yml --syntax-check
ansible-lint --offline site.yml
ansible web -m ansible.builtin.ping
ansible-playbook site.yml
ansible-playbook site.yml | tee /tmp/second
for host in web1 web2; do
  grep -Eq "^${host} +:.*changed=0 +.*unreachable=0 +.*failed=0" /tmp/second
done
ansible-playbook site.yml --check --diff
