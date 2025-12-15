// API Server cho GetKey System
// Chạy: node api.js

const express = require('express');
const cors = require('cors');
const app = express();
const PORT = 3000;

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Helper function để đọc localStorage từ file (simulate)
// Trong thực tế, bạn nên dùng database
const fs = require('fs');
const path = require('path');

// File lưu trữ keys (JSON)
const KEYS_FILE = path.join(__dirname, 'keys.json');

// Đọc keys từ file
function readKeys() {
    try {
        if (fs.existsSync(KEYS_FILE)) {
            const data = fs.readFileSync(KEYS_FILE, 'utf8');
            return JSON.parse(data);
        }
    } catch (error) {
        console.error('Error reading keys file:', error);
    }
    return [];
}

// Ghi keys vào file
function writeKeys(keys) {
    try {
        fs.writeFileSync(KEYS_FILE, JSON.stringify(keys, null, 2), 'utf8');
    } catch (error) {
        console.error('Error writing keys file:', error);
    }
}

// Sync keys từ localStorage (nếu có)
function syncKeysFromLocalStorage() {
    // Trong thực tế, bạn có thể đọc từ database hoặc file khác
    // Ở đây chúng ta sẽ tạo một endpoint để sync
    return readKeys();
}

// API: Validate Key
app.post('/api/validate-key', (req, res) => {
    try {
        const { key } = req.body;
        
        if (!key) {
            return res.status(400).json({
                success: false,
                message: 'Key is required'
            });
        }
        
        // Đọc keys từ file
        const keys = readKeys();
        
        // Tìm key trong danh sách
        const keyData = keys.find(k => k.keyValue === key);
        
        if (!keyData) {
            return res.status(404).json({
                success: false,
                message: 'Key not found'
            });
        }
        
        // Kiểm tra key có hết hạn không
        const now = new Date();
        const expiryTime = new Date(keyData.expiryTime);
        
        if (expiryTime < now) {
            return res.status(401).json({
                success: false,
                message: 'Key has expired',
                expired: true
            });
        }
        
        // Kiểm tra key đã được sử dụng chưa (nếu cần)
        if (keyData.used && keyData.oneTimeUse) {
            return res.status(401).json({
                success: false,
                message: 'Key has already been used',
                used: true
            });
        }
        
        // Đánh dấu key đã được sử dụng (nếu cần)
        if (keyData.oneTimeUse) {
            keyData.used = true;
            keyData.usedAt = now.toISOString();
            writeKeys(keys);
        }
        
        // Trả về thông tin key hợp lệ
        return res.json({
            success: true,
            message: 'Key is valid',
            data: {
                key: keyData.keyValue,
                expiresAt: keyData.expiryTime,
                remainingTime: Math.floor((expiryTime - now) / 1000), // seconds
                uuid: keyData.uuid,
                deviceFingerprint: keyData.deviceFingerprint
            }
        });
        
    } catch (error) {
        console.error('Error validating key:', error);
        return res.status(500).json({
            success: false,
            message: 'Internal server error',
            error: error.message
        });
    }
});

// API: Get Key Info
app.get('/api/key-info/:key', (req, res) => {
    try {
        const { key } = req.params;
        const keys = readKeys();
        const keyData = keys.find(k => k.keyValue === key);
        
        if (!keyData) {
            return res.status(404).json({
                success: false,
                message: 'Key not found'
            });
        }
        
        const now = new Date();
        const expiryTime = new Date(keyData.expiryTime);
        
        return res.json({
            success: true,
            data: {
                key: keyData.keyValue,
                expiresAt: keyData.expiryTime,
                isExpired: expiryTime < now,
                remainingTime: expiryTime < now ? 0 : Math.floor((expiryTime - now) / 1000),
                uuid: keyData.uuid,
                createdAt: keyData.createdAt
            }
        });
        
    } catch (error) {
        console.error('Error getting key info:', error);
        return res.status(500).json({
            success: false,
            message: 'Internal server error',
            error: error.message
        });
    }
});

// API: Sync keys từ localStorage (để đồng bộ với web)
app.post('/api/sync-keys', (req, res) => {
    try {
        const { keys, merge = true } = req.body;
        
        if (!keys || !Array.isArray(keys)) {
            return res.status(400).json({
                success: false,
                message: 'Keys array is required'
            });
        }
        
        let allKeys = [];
        
        if (merge) {
            // Merge với keys hiện có (không ghi đè)
            const existingKeys = readKeys();
            const existingKeyValues = new Set(existingKeys.map(k => k.keyValue));
            
            // Thêm keys mới vào danh sách
            allKeys = [...existingKeys];
            
            keys.forEach(newKey => {
                // Chỉ thêm nếu key chưa tồn tại
                if (!existingKeyValues.has(newKey.keyValue)) {
                    allKeys.push(newKey);
                    console.log(`✅ Added new key: ${newKey.keyValue}`);
                } else {
                    // Update key nếu đã tồn tại (cập nhật expiry time)
                    const index = allKeys.findIndex(k => k.keyValue === newKey.keyValue);
                    if (index !== -1) {
                        allKeys[index] = { ...allKeys[index], ...newKey };
                        console.log(`🔄 Updated key: ${newKey.keyValue}`);
                    }
                }
            });
        } else {
            // Replace tất cả keys
            allKeys = keys;
        }
        
        // Lưu keys vào file
        writeKeys(allKeys);
        
        return res.json({
            success: true,
            message: 'Keys synced successfully',
            count: allKeys.length,
            newKeys: merge ? keys.length : 0
        });
        
    } catch (error) {
        console.error('Error syncing keys:', error);
        return res.status(500).json({
            success: false,
            message: 'Internal server error',
            error: error.message
        });
    }
});

// API: Add single key (để web có thể push key mới ngay lập tức)
app.post('/api/add-key', (req, res) => {
    try {
        const keyData = req.body;
        
        if (!keyData.keyValue || !keyData.expiryTime) {
            return res.status(400).json({
                success: false,
                message: 'keyValue and expiryTime are required'
            });
        }
        
        // Đọc keys hiện có
        const existingKeys = readKeys();
        
        // Kiểm tra key đã tồn tại chưa
        const existingIndex = existingKeys.findIndex(k => k.keyValue === keyData.keyValue);
        
        if (existingIndex !== -1) {
            // Update key nếu đã tồn tại
            existingKeys[existingIndex] = { ...existingKeys[existingIndex], ...keyData };
            console.log(`🔄 Updated existing key: ${keyData.keyValue}`);
        } else {
            // Thêm key mới
            existingKeys.push({
                ...keyData,
                createdAt: keyData.createdAt || new Date().toISOString(),
                used: keyData.used || false,
                oneTimeUse: keyData.oneTimeUse || false
            });
            console.log(`✅ Added new key: ${keyData.keyValue}`);
        }
        
        // Lưu keys
        writeKeys(existingKeys);
        
        return res.json({
            success: true,
            message: 'Key added successfully',
            key: keyData.keyValue,
            isNew: existingIndex === -1
        });
        
    } catch (error) {
        console.error('Error adding key:', error);
        return res.status(500).json({
            success: false,
            message: 'Internal server error',
            error: error.message
        });
    }
});

// API: Get All Keys (để C# có thể log keys)
app.get('/api/keys', (req, res) => {
    try {
        const { activeOnly = false, since = null } = req.query;
        const keys = readKeys();
        const now = new Date();
        
        // Format keys với thông tin đầy đủ
        let formattedKeys = keys.map(keyData => {
            const expiryTime = new Date(keyData.expiryTime);
            const isExpired = expiryTime < now;
            const remainingTime = isExpired ? 0 : Math.floor((expiryTime - now) / 1000);
            
            return {
                key: keyData.keyValue,
                expiresAt: keyData.expiryTime,
                isExpired: isExpired,
                remainingTime: remainingTime,
                uuid: keyData.uuid || null,
                deviceFingerprint: keyData.deviceFingerprint || null,
                createdAt: keyData.createdAt || null,
                used: keyData.used || false,
                oneTimeUse: keyData.oneTimeUse || false
            };
        });
        
        // Lọc keys nếu cần
        if (activeOnly === 'true') {
            formattedKeys = formattedKeys.filter(k => !k.isExpired);
        }
        
        // Lọc keys mới hơn một thời điểm
        if (since) {
            const sinceDate = new Date(since);
            formattedKeys = formattedKeys.filter(k => {
                const createdAt = k.createdAt ? new Date(k.createdAt) : null;
                return createdAt && createdAt >= sinceDate;
            });
        }
        
        return res.json({
            success: true,
            message: 'Keys retrieved successfully',
            count: formattedKeys.length,
            totalCount: keys.length,
            keys: formattedKeys,
            timestamp: now.toISOString()
        });
        
    } catch (error) {
        console.error('Error getting keys:', error);
        return res.status(500).json({
            success: false,
            message: 'Internal server error',
            error: error.message
        });
    }
});

// API: Health check
app.get('/api/health', (req, res) => {
    res.json({
        success: true,
        message: 'API is running',
        timestamp: new Date().toISOString()
    });
});

// Start server
app.listen(PORT, () => {
    console.log(`🚀 API Server is running on http://localhost:${PORT}`);
    console.log(`📝 Endpoints:`);
    console.log(`   POST /api/validate-key - Validate a key`);
    console.log(`   GET  /api/key-info/:key - Get key information`);
    console.log(`   GET  /api/keys - Get all keys (for logging)`);
    console.log(`   GET  /api/keys?activeOnly=true - Get only active keys`);
    console.log(`   GET  /api/keys?since=2024-01-01 - Get keys since date`);
    console.log(`   POST /api/sync-keys - Sync keys from web (merge)`);
    console.log(`   POST /api/add-key - Add single key (for real-time sync)`);
    console.log(`   GET  /api/health - Health check`);
});

