const statusElement = document.getElementById('status');

function checkBackendStatus() {
    fetch('/api/status')
        .then(response => response.json())
        .then(data => {
            if (data.enabled) {
                statusElement.textContent = 'backend service enabled';
                statusElement.style.color = '#00ff00';
            } else {
                statusElement.textContent = 'backend service disabled';
                statusElement.style.color = '#ff0000';
            }
        })
        .catch(error => {
            statusElement.textContent = 'backend service error';
            statusElement.style.color = '#ff0000';
        });
}

setInterval(checkBackendStatus, 5000);
checkBackendStatus();
