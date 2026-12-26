# SmartCampus · TP Terraform et Ansible

Adapté des dossiers `infra` de la branche `MohammedBentimzal/smartcampus:simoupdates`, commit `099d471` d’Aymen El Abdi. Le TP déploie des pages de démonstration Nginx. Le frontend Next.js et l’API de réservation restent indépendants.

## Lancer sur Windows

1. Démarrer Docker Desktop en mode conteneurs Linux. Vérifier que `docker info` affiche une section Server. Prévoir Python 3.10 ou supérieur, Terraform 1.10 à 1.x et un accès Internet aux registres de paquets et d’images.
2. Double-cliquer sur **Lancer-TP.cmd** à la racine. Choisir **1** pour le TP Terraform, **2** pour Ansible ou **3** pour les deux. La commande équivalente est `python -X utf8 infra/lab.py tout`.
3. Le script applique les plans du laboratoire automatiquement. Il refuse les suppressions imprévues. La bascule du port de démonstration peut remplacer le conteneur demo. Les services restent en marche après les tests.

| Exercice | Résultat attendu | Preuves |
|---|---|---|
| Terraform initial | Nginx sur 127.0.0.1 aux ports 8081 et 8082 | Plan, apply, outputs, adresses de l’état et pages HTML |
| Modification | Le port 8082 passe à 8083. Le port 8081 reste stable. | Plan de stabilité sans changement puis simulation de l’environnement test, jamais appliquée |
| Ansible | web1 sur 8181 et web2 sur 8182, SSH local sur 2221 et 2222 | Réponses HTTP, en-tête X-Serveur contrôlé, deux exécutions et vérification de changed=0 |

Ouvrir [front](http://127.0.0.1:8081), [demo](http://127.0.0.1:8083), [web1](http://127.0.0.1:8181) et [web2](http://127.0.0.1:8182). Le dossier `infra/preuves` contient les traces générées. Le port 8082 initial n’est accessible que pendant la première phase. Sa page reste enregistrée. Une relance après la migration conserve le port 8083.

## Changements par rapport aux tutoriels

- Le contrôleur Ansible tourne dans Docker sur le réseau des deux nœuds. Le décalage de 100 sur les ports HTTP évite le conflit entre les TP. Les sorties Terraform génèrent un inventaire pour le contrôleur et un autre pour l’hôte.
- La clé privée de démonstration, le mot de passe Vault et le fichier chiffré sont créés dans le volume Docker local `smartcampus-lab-keys`. Ne pas publier ce volume, les états ou les plans. Le contrôleur vérifie les clés publiques SSH des nœuds obtenues depuis Docker.
- En cas de conflit de ports, vérifier `docker ps` avant toute intervention. Ne pas supprimer les conteneurs d’autres projets. Conserver le dossier et les états Terraform entre les exécutions.

## Vérifications et Jenkins

Pour vérifier les variables, les deux inventaires et les fichiers YAML sans accès réseau, exécuter `python infra/test_offline.py` avec PyYAML et Terraform installés. Ce test utilise une configuration partielle sans fournisseur Docker. Pour valider les deux configurations complètes, exécuter `python infra/lab.py validation`.

Dans Jenkins, utiliser le script Pipeline `infra/tp-ansible/Jenkinsfile` sur un agent Linux dédié avec Python 3, Terraform et Docker local. Conserver le même agent et le même espace de travail pour retrouver les états. Éviter de partager ce moteur avec une seconde exécution Windows du TP. Le pipeline lance les deux exercices et archive les preuves après succès.

## Nettoyage après la démonstration

Depuis la racine sous PowerShell, relire chaque plan et confirmer uniquement la suppression des ressources du TP. Sous Linux, omettre la première ligne.

```powershell
$env:TF_VAR_docker_host = 'npipe:////./pipe/docker_engine'
terraform -chdir=infra/tp-ansible/terraform destroy -var="http_offset=100"
terraform -chdir=infra/tp-ansible/terraform state list
terraform -chdir=infra/terraform destroy -var="demo_port=8083"
terraform -chdir=infra/terraform state list
```

Les listes doivent être vides. Le volume de clés et l’image du contrôleur, créés séparément, restent disponibles pour une prochaine séance.
