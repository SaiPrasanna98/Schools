pipeline {
  agent any
  stages {
    stage('test') {
      steps {
        sh 'python -m pytest services/api/tests'
        dir('services/web') {
          sh 'npm ci'
          sh 'npm test'
          sh 'npx playwright install chromium'
          sh 'npm run test:e2e'
        }
      }
    }
    stage('deploy') {
      steps {
        sh 'docker compose -f compose.yml -f compose.prod.yml up -d --build'
      }
    }
  }
}
