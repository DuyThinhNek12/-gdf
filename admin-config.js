// Admin Configuration Loader
// File này sẽ load cấu hình từ admin và áp dụng vào các trang

(function() {
    // Load tên thương hiệu
    function loadBrandName() {
        const brandName = localStorage.getItem('adminBrandName') || 'Bostur';
        const brandLogos = document.querySelectorAll('.brand-logo');
        brandLogos.forEach(logo => {
            if (!logo.textContent.includes('Admin')) {
                logo.textContent = brandName;
            }
        });
        
        // Cập nhật title
        if (document.title.includes('Bostur')) {
            document.title = document.title.replace('Bostur', brandName);
        }
    }

    // Load màu sắc
    function loadColors() {
        const savedColors = localStorage.getItem('adminColors');
        if (!savedColors) return;
        
        const colors = JSON.parse(savedColors);
        const style = document.createElement('style');
        style.id = 'admin-colors';
        style.textContent = `
            .brand-logo,
            .key-icon,
            .landing-title,
            .landing-icon {
                background: linear-gradient(135deg, ${colors.primary} 0%, ${colors.secondary} 50%, ${colors.accent} 100%) !important;
                -webkit-background-clip: text !important;
                -webkit-text-fill-color: transparent !important;
                background-clip: text !important;
            }
            
            .key-glow,
            .landing-glow {
                background: radial-gradient(circle, ${colors.primary}40 0%, ${colors.secondary}30 50%, transparent 70%) !important;
            }
            
            .btn-get-key,
            .btn-warning-back {
                background: linear-gradient(135deg, ${colors.primary} 0%, ${colors.secondary} 50%, ${colors.accent} 100%) !important;
            }
        `;
        
        // Xóa style cũ nếu có
        const oldStyle = document.getElementById('admin-colors');
        if (oldStyle) {
            oldStyle.remove();
        }
        
        document.head.appendChild(style);
    }

    // Load khi DOM ready
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', () => {
            loadBrandName();
            loadColors();
        });
    } else {
        loadBrandName();
        loadColors();
    }
})();

