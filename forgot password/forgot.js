const resetForm = document.getElementById('resetForm');
const successMessage = document.getElementById('successMessage');
const usernameInput = document.getElementById('username');
const twofaInput = document.getElementById('twofa');
const newPasswordInput = document.getElementById('newPassword');
const resetBtn = document.getElementById('resetBtn');

resetBtn.addEventListener('click', async () => {
    const username = usernameInput.value;
    const twofa = twofaInput.value;
    const newPassword = newPasswordInput.value;
    
    if (!username || !twofa || !newPassword) {
        alert('Please fill in all fields');
        return;
    }
    
    try {
        const response = await fetch('/api/reset-password', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username, twofa, newPassword })
        });
        
        const data = await response.json();
        
        if (data.success) {
            resetForm.style.display = 'none';
            successMessage.style.display = 'block';
        } else {
            alert(data.error || 'Password reset failed');
        }
    } catch (error) {
        alert('Error resetting password');
    }
});
