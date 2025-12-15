using System;
using System.Collections.Generic;
using System.IO;
using System.Net.Http;
using System.Text;
using System.Text.Json;
using System.Threading;
using System.Threading.Tasks;

namespace GetKeyAPI
{
    public class KeyValidator
    {
        private readonly string apiUrl;
        private readonly HttpClient httpClient;
        private static readonly JsonSerializerOptions JsonOptions = new JsonSerializerOptions 
        { 
            PropertyNameCaseInsensitive = true 
        };

        public KeyValidator(string apiBaseUrl = "http://localhost:3000")
        {
            apiUrl = apiBaseUrl;
            httpClient = new HttpClient();
        }

        // Validate Key
        public async Task<KeyValidationResult> ValidateKeyAsync(string key)
        {
            try
            {
                var requestBody = new
                {
                    key = key
                };

                var json = JsonSerializer.Serialize(requestBody);
                var content = new StringContent(json, Encoding.UTF8, "application/json");

                var response = await httpClient.PostAsync($"{apiUrl}/api/validate-key", content);
                var responseContent = await response.Content.ReadAsStringAsync();

                if (response.IsSuccessStatusCode)
                {
                    var result = JsonSerializer.Deserialize<KeyValidationResponse>(responseContent, JsonOptions);
                    if (result != null && result.success)
                    {
                        return new KeyValidationResult
                        {
                            IsValid = true,
                            Message = result.message,
                            KeyData = result.data
                        };
                    }
                    else
                    {
                        return new KeyValidationResult
                        {
                            IsValid = false,
                            Message = result.message
                        };
                    }
                }
                else
                {
                    var errorResult = JsonSerializer.Deserialize<KeyValidationResponse>(responseContent, JsonOptions);
                    return new KeyValidationResult
                    {
                        IsValid = false,
                        Message = errorResult?.message ?? $"API Error: {response.StatusCode}"
                    };
                }
            }
            catch (Exception ex)
            {
                return new KeyValidationResult
                {
                    IsValid = false,
                    Message = $"Error: {ex.Message}"
                };
            }
        }

        // Get Key Info
        public async Task<KeyInfoResult> GetKeyInfoAsync(string key)
        {
            try
            {
                var response = await httpClient.GetAsync($"{apiUrl}/api/key-info/{Uri.EscapeDataString(key)}");
                var responseContent = await response.Content.ReadAsStringAsync();

                if (response.IsSuccessStatusCode)
                {
                    var result = JsonSerializer.Deserialize<KeyInfoResponse>(responseContent, JsonOptions);
                    if (result != null && result.success)
                    {
                        return new KeyInfoResult
                        {
                            Success = true,
                            Message = result.message,
                            KeyData = result.data
                        };
                    }
                }

                var errorResult = JsonSerializer.Deserialize<KeyInfoResponse>(responseContent, JsonOptions);
                return new KeyInfoResult
                {
                    Success = false,
                    Message = errorResult?.message ?? $"API Error: {response.StatusCode}"
                };
            }
            catch (Exception ex)
            {
                return new KeyInfoResult
                {
                    Success = false,
                    Message = $"Error: {ex.Message}"
                };
            }
        }

        // Get All Keys (để log keys từ web)
        public async Task<GetKeysResult> GetAllKeysAsync(bool activeOnly = false, DateTime? since = null)
        {
            try
            {
                string url = $"{apiUrl}/api/keys";
                var queryParams = new List<string>();
                
                if (activeOnly)
                {
                    queryParams.Add("activeOnly=true");
                }
                
                if (since.HasValue)
                {
                    queryParams.Add($"since={since.Value:yyyy-MM-ddTHH:mm:ss}");
                }
                
                if (queryParams.Count > 0)
                {
                    url += "?" + string.Join("&", queryParams);
                }
                
                var response = await httpClient.GetAsync(url);
                var responseContent = await response.Content.ReadAsStringAsync();

                if (response.IsSuccessStatusCode)
                {
                    var result = JsonSerializer.Deserialize<GetKeysResponse>(responseContent, JsonOptions);
                    if (result != null && result.success)
                    {
                        return new GetKeysResult
                        {
                            Success = true,
                            Message = result.message,
                            Keys = result.keys ?? new List<KeyInfoData>(),
                            Count = result.count
                        };
                    }
                }

                var errorResult = JsonSerializer.Deserialize<GetKeysResponse>(responseContent, JsonOptions);
                return new GetKeysResult
                {
                    Success = false,
                    Message = errorResult?.message ?? $"API Error: {response.StatusCode}",
                    Keys = new List<KeyInfoData>(),
                    Count = 0
                };
            }
            catch (Exception ex)
            {
                return new GetKeysResult
                {
                    Success = false,
                    Message = $"Error: {ex.Message}",
                    Keys = new List<KeyInfoData>(),
                    Count = 0
                };
            }
        }

        // Start polling keys từ web (tự động log keys mới)
        public async Task StartPollingKeysAsync(TimeSpan interval, Action<KeyInfoData> onNewKey = null, CancellationToken cancellationToken = default)
        {
            DateTime lastCheck = DateTime.Now;
            var loggedKeys = new HashSet<string>();

            Console.WriteLine($"🔄 Started polling keys every {interval.TotalSeconds} seconds...");
            Console.WriteLine("   Press Ctrl+C to stop\n");

            while (!cancellationToken.IsCancellationRequested)
            {
                try
                {
                    // Lấy keys mới hơn lần check trước
                    var result = await GetAllKeysAsync(activeOnly: true, since: lastCheck);
                    
                    if (result.Success && result.Keys != null)
                    {
                        foreach (var keyInfo in result.Keys)
                        {
                            // Chỉ log keys chưa được log
                            if (!loggedKeys.Contains(keyInfo.key))
                            {
                                Console.WriteLine($"🆕 New key detected: {keyInfo.key}");
                                
                                // Log key vào file
                                LogKey(keyInfo.key, new KeyData
                                {
                                    key = keyInfo.key,
                                    expiresAt = keyInfo.expiresAt,
                                    remainingTime = keyInfo.remainingTime,
                                    uuid = keyInfo.uuid
                                });
                                
                                loggedKeys.Add(keyInfo.key);
                                
                                // Callback nếu có
                                onNewKey?.Invoke(keyInfo);
                            }
                        }
                    }
                    
                    lastCheck = DateTime.Now;
                }
                catch (Exception ex)
                {
                    Console.WriteLine($"⚠️ Error polling keys: {ex.Message}");
                }

                // Đợi interval trước khi check lại
                await Task.Delay(interval, cancellationToken);
            }
        }

        // Log Key (ghi key vào file log)
        public void LogKey(string key, KeyData keyData = null)
        {
            try
            {
                string logDirectory = Path.Combine(AppDomain.CurrentDomain.BaseDirectory, "logs");
                if (!Directory.Exists(logDirectory))
                {
                    Directory.CreateDirectory(logDirectory);
                }

                string logFile = Path.Combine(logDirectory, $"keys_{DateTime.Now:yyyy-MM-dd}.log");
                string logEntry = $"[{DateTime.Now:yyyy-MM-dd HH:mm:ss}] Key: {key}";
                
                if (keyData != null)
                {
                    logEntry += $" | Expires: {keyData.expiresAt} | Remaining: {keyData.remainingTime}s | UUID: {keyData.uuid}";
                }
                
                logEntry += Environment.NewLine;

                File.AppendAllText(logFile, logEntry);
                Console.WriteLine($"✅ Key logged to: {logFile}");
            }
            catch (Exception ex)
            {
                Console.WriteLine($"❌ Error logging key: {ex.Message}");
            }
        }

        // Health Check
        public async Task<bool> CheckHealthAsync()
        {
            try
            {
                var response = await httpClient.GetAsync($"{apiUrl}/api/health");
                return response.IsSuccessStatusCode;
            }
            catch
            {
                return false;
            }
        }
    }

    // Response Models
    public class KeyValidationResponse
    {
        public bool success { get; set; }
        public string message { get; set; }
        public KeyData data { get; set; }
        public bool expired { get; set; }
        public bool used { get; set; }
    }

    public class KeyInfoResponse
    {
        public bool success { get; set; }
        public string message { get; set; }
        public KeyInfoData data { get; set; }
    }

    public class KeyData
    {
        public string key { get; set; }
        public string expiresAt { get; set; }
        public int remainingTime { get; set; }
        public string uuid { get; set; }
        public string deviceFingerprint { get; set; }
    }

    public class KeyInfoData
    {
        public string key { get; set; }
        public string expiresAt { get; set; }
        public bool isExpired { get; set; }
        public int remainingTime { get; set; }
        public string uuid { get; set; }
        public string createdAt { get; set; }
    }

    // Result Models
    public class KeyValidationResult
    {
        public bool IsValid { get; set; }
        public string Message { get; set; }
        public KeyData KeyData { get; set; }
    }

    public class KeyInfoResult
    {
        public bool Success { get; set; }
        public string Message { get; set; }
        public KeyInfoData KeyData { get; set; }
    }

    public class GetKeysResponse
    {
        public bool success { get; set; }
        public string message { get; set; }
        public int count { get; set; }
        public List<KeyInfoData> keys { get; set; }
    }

    public class GetKeysResult
    {
        public bool Success { get; set; }
        public string Message { get; set; }
        public List<KeyInfoData> Keys { get; set; }
        public int Count { get; set; }
    }

    // Example Usage
    public class Program
    {
        public static async Task Main(string[] args)
        {
            try
            {
                Console.OutputEncoding = System.Text.Encoding.UTF8;
                Console.WriteLine("=== GetKey API Client ===");
                Console.WriteLine();

                var validator = new KeyValidator("http://localhost:3000");

                // Check API health
                Console.WriteLine("Checking API health...");
                var isHealthy = await validator.CheckHealthAsync();
                Console.WriteLine($"API is {(isHealthy ? "online" : "offline")}");
                Console.WriteLine();

                if (!isHealthy)
                {
                    Console.WriteLine("❌ API is not available. Please start the API server first.");
                    Console.WriteLine("   Run: node api.js");
                    Console.WriteLine("\nPress any key to exit...");
                    Console.ReadKey();
                    return;
                }

                // Ví dụ: Lấy tất cả keys từ web và log chúng
                Console.WriteLine("📋 Getting all keys from web...");
                var allKeysResult = await validator.GetAllKeysAsync(activeOnly: false);
                
                if (allKeysResult.Success)
                {
                    Console.WriteLine($"✅ Found {allKeysResult.Count} keys:");
                    Console.WriteLine();
                    
                    if (allKeysResult.Count == 0)
                    {
                        Console.WriteLine("   No keys found. Please sync keys from web first.");
                    }
                    else
                    {
                        foreach (var keyInfo in allKeysResult.Keys)
                        {
                            Console.WriteLine($"   - Key: {keyInfo.key}");
                            Console.WriteLine($"     Expires: {keyInfo.expiresAt}");
                            Console.WriteLine($"     Status: {(keyInfo.isExpired ? "❌ Expired" : "✅ Active")}");
                            Console.WriteLine($"     Remaining: {keyInfo.remainingTime} seconds");
                            if (!string.IsNullOrEmpty(keyInfo.uuid))
                            {
                                Console.WriteLine($"     UUID: {keyInfo.uuid}");
                            }
                            Console.WriteLine();
                            
                            // Log mỗi key vào file
                            validator.LogKey(keyInfo.key, new KeyData
                            {
                                key = keyInfo.key,
                                expiresAt = keyInfo.expiresAt,
                                remainingTime = keyInfo.remainingTime,
                                uuid = keyInfo.uuid
                            });
                        }
                    }
                }
                else
                {
                    Console.WriteLine($"❌ Failed to get keys: {allKeysResult.Message}");
                }

                // Example: Validate a key
                Console.WriteLine("\n" + new string('=', 50));
                Console.WriteLine("Enter your key to validate (or press Enter to skip):");
                string key = Console.ReadLine();

                if (!string.IsNullOrWhiteSpace(key))
                {
                    Console.WriteLine("\nValidating key...");
                    var result = await validator.ValidateKeyAsync(key);

                    if (result.IsValid)
                    {
                        Console.WriteLine($"✅ Key is valid!");
                        Console.WriteLine($"   Expires at: {result.KeyData?.expiresAt ?? "N/A"}");
                        Console.WriteLine($"   Remaining time: {result.KeyData?.remainingTime ?? 0} seconds");
                        if (!string.IsNullOrEmpty(result.KeyData?.uuid))
                        {
                            Console.WriteLine($"   UUID: {result.KeyData.uuid}");
                        }
                        
                        // Log key khi validate thành công
                        validator.LogKey(key, result.KeyData);
                        
                        // Proceed with login
                        Console.WriteLine("\n✅ Login successful! Proceeding to main application...");
                    }
                    else
                    {
                        Console.WriteLine($"❌ Key validation failed: {result.Message}");
                    }
                }

                // Option: Start polling keys mới từ web
                Console.WriteLine("\n" + new string('=', 50));
                Console.WriteLine("Do you want to start polling for new keys? (y/n):");
                var pollChoice = Console.ReadLine();
                
                if (pollChoice?.ToLower() == "y" || pollChoice?.ToLower() == "yes")
                {
                    Console.WriteLine("\n🔄 Starting key polling (checking every 5 seconds)...");
                    Console.WriteLine("   Press Ctrl+C to stop\n");
                    
                    using (var cts = new CancellationTokenSource())
                    {
                        // Handle Ctrl+C
                        Console.CancelKeyPress += (sender, e) =>
                        {
                            e.Cancel = true;
                            cts.Cancel();
                            Console.WriteLine("\n\n⏹️ Stopping key polling...");
                        };
                        
                        try
                        {
                            await validator.StartPollingKeysAsync(
                                TimeSpan.FromSeconds(5),
                                onNewKey: (keyInfo) =>
                                {
                                    Console.WriteLine($"   ✅ Logged new key: {keyInfo.key}");
                                },
                                cancellationToken: cts.Token
                            );
                        }
                        catch (OperationCanceledException)
                        {
                            Console.WriteLine("\n✅ Key polling stopped.");
                        }
                    }
                }
                else
                {
                    Console.WriteLine("\nPress any key to exit...");
                    Console.ReadKey();
                }
            }
            catch (Exception ex)
            {
                Console.WriteLine($"\n❌ Error: {ex.Message}");
                Console.WriteLine($"Stack trace: {ex.StackTrace}");
                Console.WriteLine("\nPress any key to exit...");
                Console.ReadKey();
            }
        }
    }
}

