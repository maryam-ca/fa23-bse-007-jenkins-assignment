// CSC418 Assignment 3 - Jenkins CI pipeline for the Assignment Submission Portal
// Student: Maryam Fatima (FA23-BSE-007)
// Runs only on the Docker agent (label fa23-bse-007-linux). The controller has 0 executors.
pipeline {
    agent { label 'fa23-bse-007-linux' }

    options {
        skipDefaultCheckout(true)
        timestamps()
        disableConcurrentBuilds()
        buildDiscarder(logRotator(numToKeepStr: '50', artifactNumToKeepStr: '50'))
    }

    // Automatic trigger: Jenkins polls GitHub every minute and builds the new commit.
    triggers {
        pollSCM('* * * * *')
    }

    environment {
        RECEIVER_URL = 'http://host.docker.internal:5001/report'
    }

    stages {
        stage('Checkout') {
            steps {
                script {
                    def scmVars = checkout scm
                    env.GIT_COMMIT = scmVars.GIT_COMMIT
                    env.GIT_BRANCH = scmVars.GIT_BRANCH
                    env.GIT_URL    = scmVars.GIT_URL
                }
                sh 'git log -1 --pretty=format:"Checked out commit %h by %an: %s%n"'
            }
        }

        stage('Environment Check') {
            steps {
                echo "Job name     : ${env.JOB_NAME}"
                echo "Build number : ${env.BUILD_NUMBER}"
                echo "Agent name   : ${env.NODE_NAME}"
                echo "Agent labels : ${env.NODE_LABELS}"
                echo "Workspace    : ${env.WORKSPACE}"
                echo "Commit       : ${env.GIT_COMMIT}"
                sh '''
                    echo "Container hostname : $(hostname)"
                    echo "Node.js            : $(node --version)"
                    echo "npm                : $(npm --version)"
                    echo "CPUs visible       : $(nproc)"
                '''
            }
        }

        stage('Install Dependencies') {
            steps {
                sh 'npm install --no-audit --no-fund'
                sh 'npm ls --depth=0 || true'
            }
        }

        stage('Test') {
            steps {
                // A failing test marks the stage and the build FAILED,
                // but the following stages still run so the report is always produced and sent.
                catchError(buildResult: 'FAILURE', stageResult: 'FAILURE') {
                    sh 'npm run test:report'
                }
            }
        }

        stage('Generate Report') {
            steps {
                sh 'node scripts/finalize-report.js'
            }
        }

        stage('Archive Artifacts') {
            steps {
                archiveArtifacts artifacts: 'reports/**', fingerprint: true, allowEmptyArchive: false
            }
        }

        stage('Send Report') {
            steps {
                sh 'node scripts/send-report.js reports/test-report.json'
            }
        }
    }

    post {
        always {
            echo "Pipeline finished on ${env.NODE_NAME} with result: ${currentBuild.currentResult}"
        }
    }
}
