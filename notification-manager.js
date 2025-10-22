// notification-manager.js - Notification Manager
class NotificationManager {
    constructor() {
        this.notificationId = 0;
        this.autoRemoveDelay = 5000; // 5 seconds
        this.container = null;
        this.initContainer();
    }

    // Initialize notifications container
    initContainer() {
        this.container = document.getElementById('notifications-container');
        if (!this.container) {
            this.container = document.createElement('div');
            this.container.id = 'notifications-container';
            this.container.className = 'notifications-container';
            document.body.appendChild(this.container);
        }
    }

    // Show notification
    show(message, type = 'info', duration = null) {
        const notificationId = this.notificationId++;
        
        const notification = document.createElement('div');
        notification.className = `notification ${type}`;
        notification.id = `notification-${notificationId}`;
        
        notification.innerHTML = `
            <div class="notification-content">
                <i class="fas ${this.getNotificationIcon(type)}"></i>
                <span>${this.escapeHtml(message)}</span>
                <button class="notification-close" onclick="notificationManager.removeNotification(${notificationId})">
                    <i class="fas fa-times"></i>
                </button>
            </div>
        `;

        this.container.appendChild(notification);

        // Auto-remove after delay
        const removeDelay = duration !== null ? duration : this.autoRemoveDelay;
        if (removeDelay > 0) {
            setTimeout(() => {
                this.removeNotification(notificationId);
            }, removeDelay);
        }

        return notificationId;
    }

    // Show success notification
    success(message, duration = null) {
        return this.show(message, 'success', duration);
    }

    // Show error notification
    error(message, duration = null) {
        return this.show(message, 'error', duration);
    }

    // Show warning notification
    warning(message, duration = null) {
        return this.show(message, 'warning', duration);
    }

    // Show info notification
    info(message, duration = null) {
        return this.show(message, 'info', duration);
    }

    // Show loading notification
    showLoading(message) {
        const notificationId = this.notificationId++;
        
        const notification = document.createElement('div');
        notification.className = 'notification loading';
        notification.id = `notification-${notificationId}`;
        
        notification.innerHTML = `
            <div class="notification-content">
                <i class="fas fa-spinner fa-spin"></i>
                <span>${this.escapeHtml(message)}</span>
            </div>
        `;

        this.container.appendChild(notification);
        return notificationId;
    }

    // Update loading notification
    updateLoading(notificationId, newMessage) {
        const notification = document.getElementById(`notification-${notificationId}`);
        if (notification) {
            const content = notification.querySelector('.notification-content span');
            if (content) {
                content.textContent = newMessage;
            }
        }
    }

    // Remove notification
    removeNotification(notificationId) {
        const notification = document.getElementById(`notification-${notificationId}`);
        if (notification) {
            notification.style.animation = 'slideOut 0.3s ease-out forwards';
            setTimeout(() => {
                if (notification.parentNode) {
                    notification.parentNode.removeChild(notification);
                }
            }, 300);
        }
    }

    // Clear all notifications
    clearAll() {
        if (this.container) {
            this.container.innerHTML = '';
        }
    }

    // Get notification icon
    getNotificationIcon(type) {
        const icons = {
            success: 'fa-check-circle',
            error: 'fa-exclamation-circle',
            warning: 'fa-exclamation-triangle',
            info: 'fa-info-circle'
        };
        return icons[type] || 'fa-info-circle';
    }

    // Confirm dialog
    confirm(message, title = 'Confirm') {
        return new Promise((resolve) => {
            // Create modal overlay
            const overlay = document.createElement('div');
            overlay.style.cssText = `
                position: fixed;
                top: 0;
                left: 0;
                width: 100%;
                height: 100%;
                background: rgba(0, 0, 0, 0.5);
                display: flex;
                align-items: center;
                justify-content: center;
                z-index: 4000;
            `;

            // Create dialog
            const dialog = document.createElement('div');
            dialog.style.cssText = `
                background: white;
                padding: 2rem;
                border-radius: 8px;
                box-shadow: 0 10px 25px rgba(0, 0, 0, 0.2);
                max-width: 400px;
                width: 90%;
            `;

            dialog.innerHTML = `
                <h3 style="margin-bottom: 1rem; color: var(--text);">${title}</h3>
                <p style="margin-bottom: 2rem; color: var(--text-light); line-height: 1.5;">${message}</p>
                <div style="display: flex; gap: 1rem; justify-content: flex-end;">
                    <button class="btn btn-outline" id="confirm-cancel">Cancel</button>
                    <button class="btn btn-primary" id="confirm-ok">OK</button>
                </div>
            `;

            overlay.appendChild(dialog);
            document.body.appendChild(overlay);

            // Add event listeners
            const cancelBtn = overlay.querySelector('#confirm-cancel');
            const okBtn = overlay.querySelector('#confirm-ok');

            const cleanup = () => {
                if (overlay.parentNode) {
                    overlay.parentNode.removeChild(overlay);
                }
            };

            cancelBtn.addEventListener('click', () => {
                cleanup();
                resolve(false);
            });

            okBtn.addEventListener('click', () => {
                cleanup();
                resolve(true);
            });

            // Close on overlay click
            overlay.addEventListener('click', (e) => {
                if (e.target === overlay) {
                    cleanup();
                    resolve(false);
                }
            });

            // Close on Escape key
            const handleEscape = (e) => {
                if (e.key === 'Escape') {
                    cleanup();
                    document.removeEventListener('keydown', handleEscape);
                    resolve(false);
                }
            };
            document.addEventListener('keydown', handleEscape);
        });
    }

    // Escape HTML to prevent XSS
    escapeHtml(unsafe) {
        return unsafe
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;")
            .replace(/'/g, "&#039;");
    }
}

// Create global instance
const notificationManager = new NotificationManager();

// Add CSS animations for notifications
const style = document.createElement('style');
style.textContent = `
    @keyframes slideIn {
        from { transform: translateX(100%); opacity: 0; }
        to { transform: translateX(0); opacity: 1; }
    }
    
    @keyframes slideOut {
        from { transform: translateX(0); opacity: 1; }
        to { transform: translateX(100%); opacity: 0; }
    }
    
    .notification-close {
        background: none;
        border: none;
        color: inherit;
        cursor: pointer;
        opacity: 0.7;
        padding: 0;
        margin-left: auto;
    }
    
    .notification-close:hover {
        opacity: 1;
    }
`;
document.head.appendChild(style);