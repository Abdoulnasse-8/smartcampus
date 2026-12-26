FROM python:3.12-slim-bookworm
RUN apt-get update && apt-get install -y --no-install-recommends openssh-client git \
 && rm -rf /var/lib/apt/lists/* \
 && pip install --no-cache-dir 'ansible-core>=2.18,<2.20' 'ansible-lint>=25,<26'
WORKDIR /lab
COPY ansible.cfg .ansible-lint site.yml control.sh ./
COPY roles/ roles/
COPY group_vars/web/vars.yml group_vars/web/
RUN sed -i 's/\r$//' control.sh
ENV ANSIBLE_PRIVATE_KEY_FILE=/keys/deploy ANSIBLE_VAULT_PASSWORD_FILE=/keys/pass \
    ANSIBLE_NOCOLOR=1 ANSIBLE_CONFIG=/lab/ansible.cfg
ENTRYPOINT ["bash","control.sh"]
