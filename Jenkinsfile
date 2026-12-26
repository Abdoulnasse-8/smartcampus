pipeline {
    agent any

    // Node.js 22 : si l'agent l'a installé dans ~/tools on l'ajoute au PATH ;
    // sinon le dossier n'existe pas et le node du système est utilisé.
    // (Plus de chemin /home/<utilisateur> écrit en dur.)
    environment {
        PATH = "${env.HOME}/tools/node-v22.12.0-linux-x64/bin:${env.PATH}"
        CI = 'true'
        NEXT_TELEMETRY_DISABLED = '1'
    }

    // SC-41 : déclenchement par webhook GitHub (remplace le Poll SCM).
    // Prérequis : plugin GitHub, webhook https://<jenkins>/github-webhook/
    triggers {
        githubPush()
    }

    options {
        timestamps()
        disableConcurrentBuilds()
        buildDiscarder(logRotator(numToKeepStr: '10'))
    }

    stages {
        stage('Checkout') {
            steps {
                checkout scm
                sh 'node --version && git log -1 --oneline'
            }
        }

        stage('Build') {
            steps {
                dir('backend') {
                    sh 'npm ci'
                }
                dir('frontend') {
                    sh 'npm ci'
                    sh 'npm run build'
                }
                // Artefact de la phase CI (analogue du .jar Maven), point
                // d'entree du futur TP Docker.
                sh 'tar --exclude=node_modules --exclude=backend/coverage --exclude=.env --exclude=".env.*" -czf smartcampus-build.tar.gz backend frontend'
            }
        }

        stage('Test') {
            steps {
                dir('backend') {
                    // Pour simuler un echec CI volontaire, modifiez la ligne
                    // marquee [CI-FAIL] dans backend/tests/auth.test.js
                    // (ex: expect(res.status).toBe(500)).
                    dir('coverage') {
                        deleteDir()
                    }
                    sh 'npm run test:ci'
                }
            }
            post {
                always {
                    archiveArtifacts artifacts: 'backend/coverage/**', allowEmptyArchive: true
                }
            }
        }

        stage('Dependency audit') {
            steps {
                dir('backend') {
                    sh 'npm audit --omit=dev --audit-level=high'
                }
                dir('frontend') {
                    sh 'npm audit --omit=dev --audit-level=high'
                }
            }
        }

        // Images Docker : seulement si l'agent a Docker (sinon l'etape est ignoree).
        // L'image API est construite depuis l'artefact smartcampus-build.tar.gz.
        stage('Docker') {
            when {
                expression { sh(script: 'docker info > /dev/null 2>&1', returnStatus: true) == 0 }
            }
            steps {
                sh 'docker build -f backend/Dockerfile -t smartcampus:1.0 -t smartcampus:${BUILD_NUMBER} .'
                sh 'docker build -t smartcampus-front:v1 frontend'
            }
        }

        // Deployment stays opt-in and runs only on main, on a Jenkins agent
        // configured with Docker Compose and access to the intended demo host.
        stage('Deploy Compose') {
            when {
                allOf {
                    branch 'main'
                    expression { env.COMPOSE_DEPLOY == 'true' }
                }
            }
            steps {
                sh 'docker compose up -d --build'
                sh 'docker compose ps'
            }
        }
    }

    post {
        success {
            archiveArtifacts artifacts: 'smartcampus-build.tar.gz', fingerprint: true
        }
        always {
            echo "Pipeline SmartCampus : ${currentBuild.currentResult}"
        }
        failure {
            echo 'Pipeline SmartCampus : ECHEC. Verifiez le test marque [CI-FAIL].'
        }
    }
}
