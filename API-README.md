# GetKey API Documentation

## Cài đặt

### 1. Cài đặt Node.js và npm
Đảm bảo bạn đã cài đặt Node.js (https://nodejs.org/)

### 2. Cài đặt dependencies
```bash
npm install
```

### 3. Chạy API Server
```bash
npm start
```

API sẽ chạy tại: `http://localhost:3000`

## API Endpoints

### 1. Validate Key
**POST** `/api/validate-key`

Validate một key và trả về thông tin nếu hợp lệ.

**Request Body:**
```json
{
  "key": "Bostur-abc123-xyz789"
}
```

**Response (Success):**
```json
{
  "success": true,
  "message": "Key is valid",
  "data": {
    "key": "Bostur-abc123-xyz789",
    "expiresAt": "2024-12-31T23:59:59.000Z",
    "remainingTime": 86400,
    "uuid": "123e4567-e89b-12d3-a456-426614174000",
    "deviceFingerprint": "abc123"
  }
}
```

**Response (Error):**
```json
{
  "success": false,
  "message": "Key has expired",
  "expired": true
}
```

### 2. Get Key Info
**GET** `/api/key-info/:key`

Lấy thông tin chi tiết của một key.

**Response:**
```json
{
  "success": true,
  "data": {
    "key": "Bostur-abc123-xyz789",
    "expiresAt": "2024-12-31T23:59:59.000Z",
    "isExpired": false,
    "remainingTime": 86400,
    "uuid": "123e4567-e89b-12d3-a456-426614174000",
    "createdAt": "2024-01-01T00:00:00.000Z"
  }
}
```

### 3. Sync Keys
**POST** `/api/sync-keys`

Đồng bộ keys từ web vào API server.

**Request Body:**
```json
{
  "keys": [
    {
      "keyValue": "Bostur-abc123-xyz789",
      "expiryTime": "2024-12-31T23:59:59.000Z",
      "deviceFingerprint": "abc123",
      "uuid": "123e4567-e89b-12d3-a456-426614174000",
      "createdAt": "2024-01-01T00:00:00.000Z",
      "oneTimeUse": false,
      "used": false
    }
  ]
}
```

### 4. Health Check
**GET** `/api/health`

Kiểm tra API có đang chạy không.

**Response:**
```json
{
  "success": true,
  "message": "API is running",
  "timestamp": "2024-01-01T00:00:00.000Z"
}
```

## Sử dụng với C#

### 1. Thêm vào project C#

Copy file `CSharp-Example.cs` vào project của bạn.

### 2. Thêm NuGet packages

```bash
Install-Package System.Net.Http
Install-Package System.Text.Json
```

### 3. Example Code

```csharp
using GetKeyAPI;

// Tạo validator
var validator = new KeyValidator("http://localhost:3000");

// Validate key
var result = await validator.ValidateKeyAsync("Bostur-abc123-xyz789");

if (result.IsValid)
{
    // Key hợp lệ, cho phép đăng nhập
    Console.WriteLine("Login successful!");
    // Proceed with your application
}
else
{
    // Key không hợp lệ
    Console.WriteLine($"Error: {result.Message}");
}
```

## Đồng bộ Keys từ Web

Để đồng bộ keys từ web vào API, chạy script sau trong browser console:

```javascript
// Mở browser console và chạy:
fetch('http://localhost:3000/api/sync-keys', {
    method: 'POST',
    headers: {
        'Content-Type': 'application/json',
    },
    body: JSON.stringify({
        keys: [{
            keyValue: localStorage.getItem('keyValue'),
            expiryTime: localStorage.getItem('keyExpiry'),
            deviceFingerprint: localStorage.getItem('keyDeviceFingerprint'),
            uuid: localStorage.getItem('currentKeyUUID'),
            createdAt: new Date().toISOString(),
            oneTimeUse: false,
            used: false
        }]
    })
})
.then(response => response.json())
.then(data => console.log('Synced:', data));
```

Hoặc sử dụng file `api-sync.js` đã được tạo.

## Lưu ý

1. API server phải chạy trước khi C# application có thể kết nối
2. Đảm bảo firewall cho phép kết nối đến port 3000
3. Keys được lưu trong file `keys.json` (tạo tự động)
4. Trong production, nên sử dụng database thay vì file JSON

