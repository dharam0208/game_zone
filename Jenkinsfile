pipeline {
    agent any
    environment {
        IMAGE_NAME = 'YOUR_DOCKERHUB_USERNAME/game-zone'
        APP_NAME   = 'game-zone'
    }
    stages {
        stage('Checkout') { steps { checkout scm } }
        stage('Build and test') { steps { sh 'mvn -B clean package' } }
        stage('Build image') {
            steps { sh 'docker build -t $IMAGE_NAME:$BUILD_NUMBER -t $IMAGE_NAME:latest .' }
        }
        stage('Push to Docker Hub') {
            steps {
                withCredentials([usernamePassword(credentialsId: 'dockerhub-creds',
                        usernameVariable: 'DOCKER_USERNAME', passwordVariable: 'DOCKER_PASSWORD')]) {
                    sh '''
                        echo "$DOCKER_PASSWORD" | docker login -u "$DOCKER_USERNAME" --password-stdin
                        docker push $IMAGE_NAME:$BUILD_NUMBER
                        docker push $IMAGE_NAME:latest
                    '''
                }
            }
        }
        stage('Deploy') {
            steps {
                sh '''
                    docker rm -f $APP_NAME || true
                    docker run -d --name $APP_NAME --restart unless-stopped -v game-zone-data:/app/data -p 127.0.0.1:9090:8080 $IMAGE_NAME:$BUILD_NUMBER
                '''
            }
        }
    }
    post {
        success { echo 'Deployment successful' }
        failure { echo 'Build or deployment failed' }
    }
}
