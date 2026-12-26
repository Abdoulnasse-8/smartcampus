# Deploiement Azure, etape par etape

Terraform prepare l'infrastructure Azure; Ansible installe Docker, PostgreSQL, l'application et Nginx. L'Azure Student est une enveloppe de credits limitee dans le temps. La VM, son disque et son IP peuvent consommer le solde. Lire l'estimation avant `apply`, puis detruire les ressources apres la demo.

## 1. Azure CLI et abonnement

Dans PowerShell :

```powershell
az login --tenant TON_TENANT_ID --use-device-code
az account show --query "{nom:name, etat:state}" -o table
```

Confirmer Azure for Students et l'etat Enabled. Ne jamais partager de code de connexion, jeton ou mot de passe.

## 2. Region et quota

Exemple retenu apres verification du compte etudiant : `spaincentral`, `Standard_B2s`.

```powershell
az vm list-skus --location spaincentral --resource-type virtualMachines --size Standard_B2s --all --query "[?name=='Standard_B2s'].{SKU:name,Restrictions:restrictions}" -o table
az vm list-usage --location spaincentral --query "[?name.localizedValue=='Total Regional vCPUs' || name.localizedValue=='Standard BS Family vCPUs'].[name.localizedValue,currentValue,limit]" -o table
```

Les quotas et restrictions dependent de l'abonnement; reexecuter ces commandes si la region ou la taille change.

## 3. Cle SSH et variables locales

Dans Ubuntu WSL, creer une cle dediee. La cle sans extension est privee; garder la dans WSL et ne jamais la committer.

```bash
mkdir -p ~/.ssh && chmod 700 ~/.ssh
ssh-keygen -t ed25519 -C smartcampus-azure -f ~/.ssh/smartcampus-azure
```

Dans `infra/azure/terraform/terraform.tfvars`, mettre :

```hcl
subscription_id   = "ID-DE-LA-SOUSCRIPTION"
location          = "spaincentral"
vm_size           = "Standard_B2s"
admin_source_cidr = "IP_PUBLIQUE/32"
ssh_public_key    = "CONTENU_DE_smartcampus-azure.pub"
```

Ce fichier est ignore par Git. `admin_source_cidr` limite SSH a ton IP. Si tu changes de reseau, mets a jour la valeur et revois le plan.

## 4. Initialiser et lire le plan Terraform

Depuis PowerShell, a la racine du depot :

```powershell
terraform -chdir=infra/azure/terraform init
terraform -chdir=infra/azure/terraform fmt -check -recursive
terraform -chdir=infra/azure/terraform validate
terraform -chdir=infra/azure/terraform plan
```

Le plan doit annoncer uniquement les ressources SmartCampus prevues. Il ne donne pas le cout. Verifier le credit et l'estimation Azure avant de continuer. `apply` cree les ressources et commence la facturation :

```powershell
terraform -chdir=infra/azure/terraform apply
```

Lire le nouveau plan affiche puis taper `yes` seulement si les ressources et la region sont conformes.

## 5. Publier les images puis configurer la VM

Les images doivent exister dans GHCR avant le role Ansible. Une poussee validee sur `main` ou `feature/sprint5-admin-notifications-ci` lance les tests, les builds Docker puis la publication. Attendre la reussite du job `Publish des images dans GHCR`.

Apres la premiere publication, rendre les packages `smartcampus-api` et `smartcampus-frontend` publics dans les parametres GHCR; ainsi Docker sur la VM peut les telecharger sans jeton.

Creer le coffre Ansible dans Ubuntu/WSL, depuis la racine du depot :

```bash
ansible-vault create infra/azure/ansible/group_vars/all/vault.yml
```

Mettre des valeurs locales pour `vault_postgres_password` (32 caracteres hexadecimaux), `vault_jwt_secret` (au moins 32 octets), `vault_resend_api_key` et `vault_mail_from`. Le fichier est ignore par Git.

Depuis PowerShell, generer l'inventaire :

```powershell
terraform -chdir=infra/azure/terraform output -raw ansible_inventory | Out-File -Encoding ascii infra/azure/ansible/inventory.ini
```

Dans Ubuntu/WSL, a la racine du depot, ajouter la cle protegee a l'agent si necessaire et executer :

```bash
eval "$(ssh-agent -s)"
ssh-add ~/.ssh/smartcampus-azure
ANSIBLE_PRIVATE_KEY_FILE="$HOME/.ssh/smartcampus-azure" ansible-playbook -i infra/azure/ansible/inventory.ini infra/azure/ansible/site.yml --ask-vault-pass
```

## 6. Tester et nettoyer

Nginx expose le site en HTTP sur l'IP Terraform. Pour le presenter via un domaine, configurer un sous-domaine et activer HTTPS avant d'utiliser de vraies donnees.

Apres la demonstration, supprimer VM, disque, IP et reseau geres par ce dossier :

```powershell
terraform -chdir=infra/azure/terraform destroy
```

Lire le plan et confirmer la destruction. Le credit etudiant expire bientot; ne laisse pas la VM tourner sans surveillance.

