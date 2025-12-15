// Generate UUID function
function generateUUID() {
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function(c) {
        const r = Math.random() * 16 | 0;
        const v = c === 'x' ? r : (r & 0x3 | 0x8);
        return v.toString(16);
    });
}

// Tạo device fingerprint để cố định key cho mỗi máy chủ
function generateDeviceFingerprint() {
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    ctx.textBaseline = 'top';
    ctx.font = '14px Arial';
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = '#f60';
    ctx.fillRect(125, 1, 62, 20);
    ctx.fillStyle = '#069';
    ctx.fillText('Device fingerprint', 2, 15);
    ctx.fillStyle = 'rgba(102, 204, 0, 0.7)';
    ctx.fillText('Device fingerprint', 4, 17);
    
    const fingerprint = [
        navigator.userAgent,
        navigator.language,
        screen.width + 'x' + screen.height,
        new Date().getTimezoneOffset(),
        navigator.platform,
        navigator.hardwareConcurrency || 'unknown',
        screen.colorDepth,
        canvas.toDataURL()
    ].join('|');
    
    // Hash fingerprint để tạo ID ngắn gọn
    let hash = 0;
    for (let i = 0; i < fingerprint.length; i++) {
        const char = fingerprint.charCodeAt(i);
        hash = ((hash << 5) - hash) + char;
        hash = hash & hash; // Convert to 32bit integer
    }
    
    return Math.abs(hash).toString(36);
}

// Lấy device fingerprint hiện tại
function getCurrentDeviceFingerprint() {
    const savedFingerprint = localStorage.getItem('deviceFingerprint');
    if (savedFingerprint) {
        return savedFingerprint;
    }
    
    // Tạo fingerprint mới và lưu
    const fingerprint = generateDeviceFingerprint();
    localStorage.setItem('deviceFingerprint', fingerprint);
    return fingerprint;
}

// Key generation functions
function generateAlphanumericKey(length) {
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
    let key = '';
    const array = new Uint8Array(length);
    crypto.getRandomValues(array);
    
    for (let i = 0; i < length; i++) {
        key += chars[array[i] % chars.length];
    }
    return key;
}

function generateBase64Key(length) {
    const array = new Uint8Array(Math.ceil(length * 3 / 4));
    crypto.getRandomValues(array);
    const base64 = btoa(String.fromCharCode.apply(null, array));
    return base64.substring(0, length);
}

// Khởi tạo
document.addEventListener('DOMContentLoaded', () => {
    // Lấy UUID từ URL parameter
    const urlParams = new URLSearchParams(window.location.search);
    const urlUUID = urlParams.get('result');
    
    // Lấy UUID đã lưu (kiểm tra cả sessionStorage và localStorage)
    const savedUUID = sessionStorage.getItem('currentKeyUUID') || localStorage.getItem('currentKeyUUID');
    const hasAccessed = sessionStorage.getItem('hasAccessedGetKey') || localStorage.getItem('hasAccessedGetKey');
    
    // KIỂM TRA: 
    // 1. Phải có UUID trong URL
    // 2. Phải có flag hasAccessedGetKey hoặc UUID đã được lưu
    // 3. UUID trong URL phải khớp với UUID đã lưu (nếu có)
    if (!urlUUID) {
        // Không có UUID trong URL, hiển thị cảnh báo
        showAccessWarning();
        return;
    }
    
    // Nếu có UUID trong URL nhưng chưa có trong storage, có thể là lần đầu truy cập
    // Cho phép nếu UUID hợp lệ (format UUID)
    const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    if (!uuidPattern.test(urlUUID)) {
        // UUID không hợp lệ
        showAccessWarning();
        return;
    }
    
    // Nếu có savedUUID, kiểm tra khớp
    if (savedUUID && urlUUID !== savedUUID) {
        // UUID không khớp
        showAccessWarning();
        return;
    }
    
    // Nếu chưa có savedUUID, lưu UUID từ URL
    if (!savedUUID) {
        sessionStorage.setItem('currentKeyUUID', urlUUID);
        localStorage.setItem('currentKeyUUID', urlUUID);
        sessionStorage.setItem('hasAccessedGetKey', 'true');
        localStorage.setItem('hasAccessedGetKey', 'true');
    }
    
    // CHỈ KHI ĐÃ VƯỢT LINK MỚI CHẠY CODE DƯỚI ĐÂY
    // Đã vượt link thành công, hiển thị key
    const mainContainer = document.getElementById('mainContainer');
    const header = document.querySelector('.brand-header');
    
    if (mainContainer) {
        mainContainer.style.display = 'flex';
    }
    
    if (header) {
        header.style.display = 'block';
    }
    
    const copyBtn = document.getElementById('copyBtn');
    
    // Kiểm tra xem có key đã tồn tại không
    const savedExpiry = localStorage.getItem('keyExpiry');
    const savedKey = localStorage.getItem('keyValue');
    const savedDeviceFingerprint = localStorage.getItem('keyDeviceFingerprint');
    const keyValueInput = document.getElementById('keyValue');
    
    // Lấy device fingerprint hiện tại
    const currentDeviceFingerprint = getCurrentDeviceFingerprint();
    
    // Kiểm tra device fingerprint có khớp không
    if (savedDeviceFingerprint && savedDeviceFingerprint !== currentDeviceFingerprint) {
        // Device fingerprint không khớp - key này không thuộc máy chủ này
        showDeviceMismatchWarning();
        return;
    }
    
    if (savedExpiry && savedKey) {
        const expiryTime = new Date(savedExpiry);
        const now = new Date();
        const diff = expiryTime - now;
        
        // Nếu key vẫn còn hiệu lực - KHÔI PHỤC KEY VÀ THỜI GIAN ĐÃ LƯU (KHÔNG TẠO MỚI)
        if (expiryTime > now) {
            // Key vẫn còn hiệu lực - KHÔI PHỤC KEY VÀ UUID
            keyValueInput.value = savedKey;
            keyCreatedTime = expiryTime; // Sử dụng thời gian hết hạn đã lưu, không tính lại
            
            // Đảm bảo cập nhật lại keyCreatedTime từ localStorage mỗi khi reload
            // để đồng bộ với thời hạn đã chỉnh sửa trong admin
            const latestExpiry = localStorage.getItem('keyExpiry');
            if (latestExpiry) {
                keyCreatedTime = new Date(latestExpiry);
            }
            
            startExpiryCountdown();
            
            // Lưu lại UUID vào localStorage để không bị mất khi reload
            if (urlUUID) {
                localStorage.setItem('currentKeyUUID', urlUUID);
                sessionStorage.setItem('currentKeyUUID', urlUUID);
                localStorage.setItem('hasAccessedGetKey', 'true');
                sessionStorage.setItem('hasAccessedGetKey', 'true');
            }
            
            // Ghi lại lịch sử khi key được sử dụng/hiển thị (chỉ ghi 1 lần)
            const lastHistory = JSON.parse(localStorage.getItem('keyUsageHistory') || '[]');
            const alreadyLogged = lastHistory.some(h => 
                h.keyName === savedKey && 
                h.uuid === urlUUID && 
                h.action === 'displayed' &&
                new Date(h.timestamp) > new Date(Date.now() - 20) // Trong vòng 20 giây
            );
            
            if (!alreadyLogged) {
                logKeyHistory('displayed', urlUUID, savedKey);
            }
        } else {
            // Key đã hết hạn, xóa UUID cũ và tất cả flag, redirect về trang landing để get key mới
            sessionStorage.removeItem('currentKeyUUID');
            localStorage.removeItem('currentKeyUUID');
            sessionStorage.removeItem('accessedUUID');
            sessionStorage.removeItem('hasAccessedGetKey');
            localStorage.removeItem('hasAccessedGetKey');
            localStorage.removeItem('keyExpiry');
            localStorage.removeItem('keyValue');
            localStorage.removeItem('keyDeviceFingerprint');
            window.location.href = 'index.html';
        }
    } else {
        // Chỉ tạo key mới khi CHƯA CÓ KEY NÀO trong localStorage
        // Tạo key mới với UUID này (key sẽ có UUID trong URL)
        generateKey();
        
        // Lưu UUID vào localStorage để không bị mất khi reload
        if (urlUUID) {
            localStorage.setItem('currentKeyUUID', urlUUID);
            sessionStorage.setItem('currentKeyUUID', urlUUID);
            localStorage.setItem('hasAccessedGetKey', 'true');
            sessionStorage.setItem('hasAccessedGetKey', 'true');
        }
    }
    
    copyBtn.addEventListener('click', copyToClipboard);
});

// Lưu thời gian tạo key
let keyCreatedTime = null;
let expiryInterval = null;

// Tạo key mới
function generateKey() {
    // Xóa key cũ nếu có
    localStorage.removeItem('keyExpiry');
    localStorage.removeItem('keyValue');
    localStorage.removeItem('keyDeviceFingerprint');
    
    // Lấy device fingerprint hiện tại
    const deviceFingerprint = getCurrentDeviceFingerprint();
    
    // Lấy UUID từ URL để tạo key duy nhất
    const urlParams = new URLSearchParams(window.location.search);
    const urlUUID = urlParams.get('result');
    
    // Tạo key với UUID (nếu có) hoặc key ngẫu nhiên
    const length = 6; // Độ dài mặc định cho phần ngẫu nhiên
    const randomKey = generateBase64Key(length);
    
    // Lấy tiền tố key từ admin settings hoặc mặc định "Bostur"
    const keyPrefix = localStorage.getItem('adminKeyPrefix') || 'Bostur';
    
    // Key sẽ có format: [Prefix]-[UUID phần đầu]-[random]
    // Hoặc nếu không có UUID thì chỉ [Prefix]-[random]
    let key;
    if (urlUUID) {
        // Lấy 8 ký tự đầu của UUID để thêm vào key
        const uuidPart = urlUUID.substring(0, 8).replace(/-/g, '');
        key = `${keyPrefix}-${uuidPart}-${randomKey}`;
    } else {
        key = `${keyPrefix}-${randomKey}`;
    }
    
    document.getElementById('keyValue').value = key;
    
    // Lấy thời hạn từ admin settings hoặc mặc định 20 giây
    const adminExpiry = parseInt(localStorage.getItem('adminKeyExpiry')) || 20;
    
    // Lưu thời gian tạo key
    keyCreatedTime = new Date();
    keyCreatedTime.setSeconds(keyCreatedTime.getSeconds() + adminExpiry);
    
    // Lưu vào localStorage (bao gồm device fingerprint)
    localStorage.setItem('keyExpiry', keyCreatedTime.toISOString());
    localStorage.setItem('keyValue', key); // Lưu cả key
    localStorage.setItem('keyDeviceFingerprint', deviceFingerprint); // Lưu device fingerprint
    
    // Bắt đầu countdown
    startExpiryCountdown();
    
    // Ghi lại lịch sử khi tạo key mới
    logKeyHistory('generated', urlUUID, key);
    
    // Sync key lên API server (nếu có)
    syncKeyToAPI(key, keyCreatedTime.toISOString(), deviceFingerprint, urlUUID);
    
    showToast('Đã tạo key mới!');
}

// Sync key lên API server (sử dụng endpoint mới để add key real-time)
function syncKeyToAPI(key, expiryTime, deviceFingerprint, uuid) {
    try {
        const keyData = {
            keyValue: key,
            expiryTime: expiryTime,
            deviceFingerprint: deviceFingerprint || null,
            uuid: uuid || null,
            createdAt: new Date().toISOString(),
            oneTimeUse: false,
            used: false
        };
        
        // Sử dụng endpoint /api/add-key để add key real-time (nhanh hơn)
        fetch('http://localhost:3000/api/add-key', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify(keyData)
        })
        .then(response => response.json())
        .then(data => {
            if (data.success) {
                console.log(`✅ Key synced to API: ${key} (${data.isNew ? 'New' : 'Updated'})`);
            } else {
                console.log('⚠️ API sync warning:', data.message);
            }
        })
        .catch(error => {
            // API có thể không chạy, không cần hiển thị lỗi
            console.log('ℹ️ API sync failed (API may not be running):', error.message);
        });
    } catch (error) {
        console.error('Error syncing key to API:', error);
    }
}

// Sync tất cả keys từ localStorage lên API (backup method)
function syncAllKeysToAPI() {
    try {
        const keyValue = localStorage.getItem('keyValue');
        const keyExpiry = localStorage.getItem('keyExpiry');
        const keyDeviceFingerprint = localStorage.getItem('keyDeviceFingerprint');
        const currentKeyUUID = localStorage.getItem('currentKeyUUID');
        
        if (!keyValue || !keyExpiry) {
            console.log('No key found in localStorage to sync');
            return;
        }
        
        const keyData = {
            keyValue: keyValue,
            expiryTime: keyExpiry,
            deviceFingerprint: keyDeviceFingerprint || null,
            uuid: currentKeyUUID || null,
            createdAt: new Date().toISOString(),
            oneTimeUse: false,
            used: false
        };
        
        // Sử dụng endpoint add-key
        fetch('http://localhost:3000/api/add-key', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify(keyData)
        })
        .then(response => response.json())
        .then(data => {
            if (data.success) {
                console.log('✅ All keys synced to API successfully');
            }
        })
        .catch(error => {
            console.log('API sync failed:', error.message);
        });
    } catch (error) {
        console.error('Error syncing all keys:', error);
    }
}

// Ghi lại lịch sử key
function logKeyHistory(action, uuid, keyName = null) {
    try {
        // Lấy thông tin key
        const savedKey = keyName || localStorage.getItem('keyValue');
        const savedExpiry = localStorage.getItem('keyExpiry');
        const expirySeconds = savedExpiry ? Math.round((new Date(savedExpiry) - new Date()) / 1000) : null;
        
        // Lấy thông tin thiết bị
        const deviceInfo = navigator.userAgent.substring(0, 50) + '...';
        
        // Tạo history entry
        const historyEntry = {
            id: 'hist_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9),
            keyName: savedKey || 'Unknown',
            action: action, // 'generated', 'displayed', 'used', 'expired'
            timestamp: new Date().toISOString(),
            uuid: uuid,
            expirySeconds: expirySeconds,
            expiresAt: savedExpiry,
            deviceInfo: deviceInfo,
            status: savedExpiry && new Date(savedExpiry) > new Date() ? 'active' : 'expired'
        };
        
        // Lấy lịch sử hiện tại
        let history = JSON.parse(localStorage.getItem('keyUsageHistory') || '[]');
        
        // Thêm vào đầu danh sách
        history.unshift(historyEntry);
        
        // Giới hạn 500 entries
        if (history.length > 500) {
            history = history.slice(0, 500);
        }
        
        // Lưu lại
        localStorage.setItem('keyUsageHistory', JSON.stringify(history));
    } catch (e) {
        console.error('Error logging key history:', e);
    }
}

// Bắt đầu countdown
function startExpiryCountdown() {
    // Xóa interval cũ nếu có
    if (expiryInterval) {
        clearInterval(expiryInterval);
    }
    
    // Cập nhật ngay lập tức
    updateExpiryDisplay();
    
    // Cập nhật mỗi giây
    expiryInterval = setInterval(updateExpiryDisplay, 1000);
}

// Cập nhật hiển thị thời gian hết hạn
function updateExpiryDisplay() {
    const expiryElement = document.getElementById('expiryTime');
    
    // LUÔN đọc từ localStorage để đảm bảo đồng bộ với admin panel
    // Ưu tiên localStorage vì nó có thể được cập nhật từ admin panel
    let expiryTime;
    const savedExpiry = localStorage.getItem('keyExpiry');
    if (savedExpiry) {
        expiryTime = new Date(savedExpiry);
        // Đồng bộ keyCreatedTime với localStorage để đảm bảo nhất quán
        keyCreatedTime = expiryTime;
    } else if (keyCreatedTime) {
        expiryTime = keyCreatedTime;
    } else {
        expiryElement.textContent = 'Chưa có key';
        return;
    }
    
    const now = new Date();
    const diff = expiryTime - now;
    
    if (diff <= 0) {
        expiryElement.textContent = 'Key đã hết hạn. Đang chuyển hướng...';
        expiryElement.classList.add('expired');
        if (expiryInterval) {
            clearInterval(expiryInterval);
        }
        
        // Xóa key đã hết hạn và UUID cũ
        const currentUUID = sessionStorage.getItem('currentKeyUUID');
        if (currentUUID) {
            // UUID đã được sử dụng, không thể sử dụng lại
            // Xóa UUID hiện tại và UUID đã truy cập để tạo UUID mới
            sessionStorage.removeItem('currentKeyUUID');
            sessionStorage.removeItem('accessedUUID');
        }
        sessionStorage.removeItem('hasAccessedGetKey');
        localStorage.removeItem('keyExpiry');
        localStorage.removeItem('keyValue');
        localStorage.removeItem('keyDeviceFingerprint');
        
        // Redirect về trang landing để get key mới với UUID mới
        setTimeout(() => {
            window.location.href = 'index.html';
        }, 1000);
        
        return;
    }
    
    // Tính toán thời gian còn lại
    const days = Math.floor(diff / (1000 * 60 * 60 * 24));
    const hours = Math.floor((diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
    const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
    const seconds = Math.floor((diff % (1000 * 60)) / 1000);
    
    // Hiển thị (luôn có giây)
    if (days > 0) {
        expiryElement.textContent = `${days} day ${hours} hours ${minutes} minute ${seconds} Second`;
    } else if (hours > 0) {
        expiryElement.textContent = `${hours} hours ${minutes} minute ${seconds} Second`;
    } else if (minutes > 0) {
        expiryElement.textContent = `${minutes} minute ${seconds} Second`;
    } else {
        expiryElement.textContent = `${seconds} Second`;
    }
    
    // Thêm class warning nếu còn ít hơn 1 ngày
    if (days === 0 && hours < 24) {
        expiryElement.classList.add('warning');
    } else {
        expiryElement.classList.remove('warning');
    }
    
    expiryElement.classList.remove('expired');
}

// Sao chép vào clipboard
function copyToClipboard() {
    const keyValue = document.getElementById('keyValue');
    
    if (!keyValue.value) {
        showToast('Chưa có key để sao chép!', 'error');
        return;
    }
    
    navigator.clipboard.writeText(keyValue.value).then(() => {
        showToast('Đã sao chép vào clipboard!');
        
        // Thay đổi nút copy tạm thời
        const copyBtn = document.getElementById('copyBtn');
        const originalHTML = copyBtn.innerHTML;
        copyBtn.innerHTML = '<span class="copy-icon">✓</span><span class="copy-text">Đã sao chép!</span>';
        copyBtn.style.background = '#10b981';
        
        setTimeout(() => {
            copyBtn.innerHTML = originalHTML;
            copyBtn.style.background = '';
        }, 2000);
    }).catch(err => {
        // Fallback cho trình duyệt cũ
        try {
            keyValue.select();
            keyValue.setSelectionRange(0, 99999);
            document.execCommand('copy');
            showToast('Đã sao chép vào clipboard!');
        } catch (e) {
            showToast('Không thể sao chép!', 'Error');
        }
    });
}

// Hiển thị cảnh báo khi truy cập trực tiếp (chưa click Get Key)
function showAccessWarning() {
    const warning = document.getElementById('accessWarning');
    const container = document.getElementById('mainContainer');
    const header = document.querySelector('.brand-header');
    
    // Đảm bảo ẩn tất cả nội dung
    if (container) {
        container.style.display = 'none';
    }
    
    if (header) {
        header.style.display = 'none';
    }
    
    // Cập nhật thông báo với tên thương hiệu
    const warningMessage = document.getElementById('warningMessageText') || document.querySelector('.warning-message');
    if (warningMessage) {
        const brandName = localStorage.getItem('adminBrandName') || 'Bostur';
        warningMessage.textContent = `Vui Lòng Get Key Để có thể truy cập Key ${brandName}`;
    }
    
    // Hiển thị cảnh báo
    if (warning) {
        warning.style.display = 'flex';
    }
    
    // Xóa flag nếu có (để đảm bảo bảo mật)
    sessionStorage.removeItem('hasAccessedGetKey');
    
    // Tự động redirect sau 3 giây
    setTimeout(() => {
        window.location.href = 'index.html';
    }, 3000);
}

// Hiển thị cảnh báo khi device fingerprint không khớp
function showDeviceMismatchWarning() {
    const warning = document.getElementById('accessWarning');
    const warningMessage = document.querySelector('.warning-message');
    const container = document.getElementById('mainContainer');
    const header = document.querySelector('.brand-header');
    
    // Đảm bảo ẩn tất cả nội dung
    if (container) {
        container.style.display = 'none';
    }
    
    if (header) {
        header.style.display = 'none';
    }
    
    // Thay đổi thông báo
    if (warningMessage) {
        const brandName = localStorage.getItem('adminBrandName') || 'Bostur';
        warningMessage.textContent = `Key này không thuộc máy chủ này. Mỗi key chỉ hoạt động trên 1 máy chủ cụ thể.`;
    }
    
    // Hiển thị cảnh báo
    if (warning) {
        warning.style.display = 'flex';
    }
    
    // Xóa key và device fingerprint
    localStorage.removeItem('keyExpiry');
    localStorage.removeItem('keyValue');
    localStorage.removeItem('keyDeviceFingerprint');
    
    // Tự động redirect sau 5 giây
    setTimeout(() => {
        window.location.href = 'index.html';
    }, 5000);
}

// Hiển thị thông báo
function showToast(message, type = 'success') {
    const toast = document.getElementById('toast');
    toast.textContent = message;
    toast.className = `toast ${type}`;
    toast.style.background = type === 'error' ? '#ef4444' : '#10b981';
    toast.classList.add('show');
    
    setTimeout(() => {
        toast.classList.remove('show');
    }, 3000);
}
