// Script để sync keys từ localStorage vào API
// Chạy trong browser console hoặc thêm vào script.js

function syncKeysToAPI() {
    try {
        // Lấy tất cả keys từ localStorage
        const keyValue = localStorage.getItem('keyValue');
        const keyExpiry = localStorage.getItem('keyExpiry');
        const keyDeviceFingerprint = localStorage.getItem('keyDeviceFingerprint');
        const currentKeyUUID = localStorage.getItem('currentKeyUUID');
        
        if (!keyValue || !keyExpiry) {
            console.log('No key found in localStorage');
            return;
        }
        
        // Tạo key object
        const keyData = {
            keyValue: keyValue,
            expiryTime: keyExpiry,
            deviceFingerprint: keyDeviceFingerprint || null,
            uuid: currentKeyUUID || null,
            createdAt: new Date().toISOString(),
            oneTimeUse: false, // Có thể cấu hình
            used: false
        };
        
        // Gửi lên API
        fetch('http://localhost:3000/api/sync-keys', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({
                keys: [keyData]
            })
        })
        .then(response => response.json())
        .then(data => {
            console.log('Keys synced successfully:', data);
            alert('Keys đã được đồng bộ lên API!');
        })
        .catch(error => {
            console.error('Error syncing keys:', error);
            alert('Lỗi khi đồng bộ keys: ' + error.message);
        });
        
    } catch (error) {
        console.error('Error in syncKeysToAPI:', error);
    }
}

// Export để sử dụng
if (typeof window !== 'undefined') {
    window.syncKeysToAPI = syncKeysToAPI;
}

