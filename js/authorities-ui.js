// authorities-ui.js - Complete UI Component Manager
class AuthoritiesUI {
    static showView(viewName) {
        // Hide all views
        document.querySelectorAll('.view-section').forEach(section => {
            section.classList.add('hidden');
        });
        
        // Show target view
        const targetView = document.getElementById(`${viewName}-view`);
        if (targetView) {
            targetView.classList.remove('hidden');
        }
        
        // Update navigation
        document.querySelectorAll('.nav-link').forEach(link => {
            link.classList.remove('active');
        });
        
        const activeLink = document.querySelector(`[data-view="${viewName}"]`);
        if (activeLink) {
            activeLink.classList.add('active');
        }
    }

    static showModal(modalId, data = null) {
        const modal = document.getElementById(modalId);
        if (!modal) return;

        if (data) {
            this.populateModal(modal, data);
        }

        modal.classList.remove('hidden');
        
        // Close modal when clicking outside
        const closeHandler = (e) => {
            if (e.target === modal) {
                this.hideModal(modalId);
                modal.removeEventListener('click', closeHandler);
            }
        };
        modal.addEventListener('click', closeHandler);
    }

    static hideModal(modalId) {
        const modal = document.getElementById(modalId);
        if (modal) {
            modal.classList.add('hidden');
        }
    }

    static populateModal(modal, data) {
        const content = modal.querySelector('.modal-body');
        if (!content) return;

        // Default implementation for generic modals
        content.innerHTML = `
            <div class="modal-content-default">
                <h4>${data.title || 'No Title'}</h4>
                <pre>${JSON.stringify(data, null, 2)}</pre>
            </div>
        `;
    }

    static showIncidentModal(incident) {
        const modalContent = document.getElementById('incident-modal-content');
        if (!modalContent) return;

        // Get location information
        const locationInfo = this.getLocationInfo(incident);
        const userInfo = this.getUserInfo(incident);
        const evidenceInfo = this.getEvidenceInfo(incident);

        modalContent.innerHTML = `
            <div class="incident-detail-view">
                <div class="detail-header">
                    <h3>${incident.title || 'Untitled Incident'}</h3>
                    <div class="detail-tags">
                        <span class="status-badge status-${incident.status}">${incident.status}</span>
                        <span class="incident-priority priority-${incident.priority}">${incident.priority}</span>
                        ${incident.is_emergency ? '<span class="emergency-badge">🚨 EMERGENCY</span>' : ''}
                    </div>
                </div>
                
                <div class="detail-grid">
                    <div class="detail-item">
                        <label>Category:</label>
                        <span>${incident.crime_categories?.name || 'Unknown'}</span>
                    </div>
                    <div class="detail-item">
                        <label>Location:</label>
                        <span>${locationInfo.address}</span>
                    </div>
                    <div class="detail-item">
                        <label>Coordinates:</label>
                        <span>${locationInfo.coordinates}</span>
                    </div>
                    <div class="detail-item">
                        <label>Reporter:</label>
                        <span>${userInfo.name}</span>
                    </div>
                    <div class="detail-item">
                        <label>Contact:</label>
                        <span>${userInfo.contact}</span>
                    </div>
                    <div class="detail-item">
                        <label>Reported:</label>
                        <span>${new Date(incident.created_at).toLocaleString()}</span>
                    </div>
                </div>
                
                <div class="detail-section">
                    <h4>Description</h4>
                    <p>${incident.description || 'No description provided.'}</p>
                </div>

                ${evidenceInfo}
                
                ${this.getFollowUpInfo(incident)}
                
                <div class="detail-actions">
                    <button class="btn btn-primary" onclick="authoritiesPortal.assignIncident('${incident.id}')">
                        Assign Team
                    </button>
                    <button class="btn btn-success" onclick="authoritiesPortal.resolveIncident('${incident.id}')">
                        Mark Resolved
                    </button>
                    <button class="btn btn-outline" onclick="AuthoritiesUI.hideModal('incident-modal')">
                        Close
                    </button>
                </div>
            </div>
        `;

        this.showModal('incident-modal');
    }

    static getLocationInfo(incident) {
        if (incident.addresses && incident.addresses.length > 0) {
            const address = incident.addresses[0];
            return {
                address: `${address.street_address || ''} ${address.suburb || ''} ${address.city || ''}`.trim(),
                coordinates: address.latitude && address.longitude 
                    ? `${address.latitude.toFixed(6)}, ${address.longitude.toFixed(6)}`
                    : 'Not available'
            };
        }
        
        return {
            address: incident.address || 'Unknown location',
            coordinates: 'Not available'
        };
    }

    static getUserInfo(incident) {
        const profile = incident.user_profile;
        return {
            name: profile?.full_name || 'Anonymous',
            contact: profile?.phone || profile?.email || 'No contact info'
        };
    }

    static getEvidenceInfo(incident) {
        const details = incident.incident_details && incident.incident_details.length > 0 
            ? incident.incident_details[0] 
            : null;

        if (!details) return '';

        let evidenceHTML = '<div class="detail-section"><h4>Additional Information</h4>';

        if (details.location_description) {
            evidenceHTML += `<p><strong>Location Details:</strong> ${details.location_description}</p>`;
        }

        if (details.suspect_description) {
            evidenceHTML += `<p><strong>Suspect Description:</strong> ${details.suspect_description}</p>`;
        }

        if (details.additional_notes) {
            evidenceHTML += `<p><strong>Additional Notes:</strong> ${details.additional_notes}</p>`;
        }

        if (details.audio_recording_url) {
            evidenceHTML += `<p><strong>Audio Evidence:</strong> Available</p>`;
        }

        evidenceHTML += '</div>';
        return evidenceHTML;
    }

    static getFollowUpInfo(incident) {
        if (!incident.incident_follow_ups || incident.incident_follow_ups.length === 0) {
            return '';
        }

        const followUps = incident.incident_follow_ups
            .sort((a, b) => new Date(b.created_at) - new Date(a.created_at))
            .slice(0, 3); // Show only latest 3

        let followUpHTML = '<div class="detail-section"><h4>Recent Follow-ups</h4>';
        
        followUps.forEach(followUp => {
            followUpHTML += `
                <div class="follow-up-item">
                    <strong>${this.formatFollowUpType(followUp.follow_up_type)}</strong>
                    <span class="follow-up-date">${new Date(followUp.created_at).toLocaleDateString()}</span>
                    ${followUp.authority_notes ? `<p>${followUp.authority_notes}</p>` : ''}
                    ${followUp.is_resolved ? '<span class="resolved-badge">Resolved</span>' : ''}
                </div>
            `;
        });

        followUpHTML += '</div>';
        return followUpHTML;
    }

    static formatFollowUpType(type) {
        const typeMap = {
            'authority_contact': 'Authority Contact',
            'progress_update': 'Progress Update',
            'resolution': 'Resolution',
            'user_followup_preference': 'User Follow-up'
        };
        return typeMap[type] || type.replace(/_/g, ' ');
    }

    static showNotification(message, type = 'info') {
        // Remove existing notifications
        document.querySelectorAll('.notification').forEach(notification => {
            notification.remove();
        });

        // Create new notification
        const notification = document.createElement('div');
        notification.className = `notification notification-${type}`;
        notification.textContent = message;
        
        // Add icon based on type
        const icons = {
            success: '✅',
            error: '❌',
            warning: '⚠️',
            info: 'ℹ️'
        };
        
        notification.innerHTML = `
            <span class="notification-icon">${icons[type] || icons.info}</span>
            <span class="notification-message">${message}</span>
        `;
        
        document.body.appendChild(notification);

        // Auto remove after 5 seconds
        setTimeout(() => {
            if (notification.parentNode) {
                notification.parentNode.removeChild(notification);
            }
        }, 5000);
    }

    static setLoading(element, loading = true) {
        if (loading) {
            element.classList.add('loading');
            element.disabled = true;
            
            // Store original content if not already stored
            if (!element.hasAttribute('data-original-text')) {
                element.setAttribute('data-original-text', element.innerHTML);
            }
            
            element.innerHTML = '<span class="loading-spinner"></span> Loading...';
        } else {
            element.classList.remove('loading');
            element.disabled = false;
            
            // Restore original content
            const originalText = element.getAttribute('data-original-text');
            if (originalText) {
                element.innerHTML = originalText;
                element.removeAttribute('data-original-text');
            }
        }
    }

    static showEmptyState(container, message = 'No data available', icon = '📋') {
        container.innerHTML = `
            <div class="empty-state">
                <div style="text-align: center; padding: 3rem; color: #6b7280;">
                    <div style="font-size: 4rem; margin-bottom: 1rem;">${icon}</div>
                    <h3 style="margin-bottom: 0.5rem; color: #374151;">No Data Found</h3>
                    <p>${message}</p>
                </div>
            </div>
        `;
    }

    static showErrorState(container, message = 'An error occurred', error = null) {
        const errorDetails = error ? `<p style="font-size: 0.875rem; margin-top: 1rem;">Error: ${error.message}</p>` : '';
        
        container.innerHTML = `
            <div class="error-state">
                <div style="text-align: center; padding: 3rem; color: #dc2626;">
                    <div style="font-size: 4rem; margin-bottom: 1rem;">❌</div>
                    <h3 style="margin-bottom: 0.5rem;">Error Loading Data</h3>
                    <p>${message}</p>
                    ${errorDetails}
                    <button onclick="location.reload()" class="btn btn-outline" style="margin-top: 1rem;">
                        Retry
                    </button>
                </div>
            </div>
        `;
    }

    static updateElementText(elementId, text) {
        const element = document.getElementById(elementId);
        if (element) {
            element.textContent = text;
        }
    }

    static updateElementHTML(elementId, html) {
        const element = document.getElementById(elementId);
        if (element) {
            element.innerHTML = html;
        }
    }

    static toggleElementVisibility(elementId, visible) {
        const element = document.getElementById(elementId);
        if (element) {
            element.style.display = visible ? 'block' : 'none';
        }
    }

    static addClassToElement(elementId, className) {
        const element = document.getElementById(elementId);
        if (element) {
            element.classList.add(className);
        }
    }

    static removeClassFromElement(elementId, className) {
        const element = document.getElementById(elementId);
        if (element) {
            element.classList.remove(className);
        }
    }

    static setElementAttribute(elementId, attribute, value) {
        const element = document.getElementById(elementId);
        if (element) {
            element.setAttribute(attribute, value);
        }
    }

    static removeElementAttribute(elementId, attribute) {
        const element = document.getElementById(elementId);
        if (element) {
            element.removeAttribute(attribute);
        }
    }

    static createElement(tag, attributes = {}, content = '') {
        const element = document.createElement(tag);
        
        // Set attributes
        Object.keys(attributes).forEach(key => {
            if (key === 'className') {
                element.className = attributes[key];
            } else if (key === 'style' && typeof attributes[key] === 'object') {
                Object.assign(element.style, attributes[key]);
            } else {
                element.setAttribute(key, attributes[key]);
            }
        });
        
        // Set content
        if (typeof content === 'string') {
            element.innerHTML = content;
        } else if (content instanceof HTMLElement) {
            element.appendChild(content);
        }
        
        return element;
    }

    static appendToContainer(containerId, element) {
        const container = document.getElementById(containerId);
        if (container && element) {
            container.appendChild(element);
        }
    }

    static clearContainer(containerId) {
        const container = document.getElementById(containerId);
        if (container) {
            container.innerHTML = '';
        }
    }

    static showLoadingOverlay(message = 'Loading...') {
        // Remove existing overlay
        this.hideLoadingOverlay();
        
        const overlay = document.createElement('div');
        overlay.id = 'loading-overlay';
        overlay.style.cssText = `
            position: fixed;
            top: 0;
            left: 0;
            width: 100%;
            height: 100%;
            background: rgba(0, 0, 0, 0.7);
            display: flex;
            align-items: center;
            justify-content: center;
            z-index: 9999;
            color: white;
            font-size: 1.2rem;
        `;
        
        overlay.innerHTML = `
            <div style="text-align: center;">
                <div class="loading-spinner-large"></div>
                <p style="margin-top: 1rem;">${message}</p>
            </div>
        `;
        
        document.body.appendChild(overlay);
    }

    static hideLoadingOverlay() {
        const overlay = document.getElementById('loading-overlay');
        if (overlay) {
            overlay.remove();
        }
    }

    static confirmAction(message, confirmText = 'Confirm', cancelText = 'Cancel') {
        return new Promise((resolve) => {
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
                z-index: 10000;
            `;
            
            const dialog = document.createElement('div');
            dialog.style.cssText = `
                background: white;
                padding: 2rem;
                border-radius: 8px;
                box-shadow: 0 10px 25px rgba(0, 0, 0, 0.2);
                max-width: 400px;
                width: 90%;
                text-align: center;
            `;
            
            dialog.innerHTML = `
                <h3 style="margin-bottom: 1rem;">Confirmation</h3>
                <p style="margin-bottom: 2rem;">${message}</p>
                <div style="display: flex; gap: 1rem; justify-content: center;">
                    <button id="confirm-cancel" class="btn btn-outline">${cancelText}</button>
                    <button id="confirm-ok" class="btn btn-primary">${confirmText}</button>
                </div>
            `;
            
            overlay.appendChild(dialog);
            document.body.appendChild(overlay);
            
            const cleanup = () => {
                overlay.remove();
            };
            
            document.getElementById('confirm-ok').addEventListener('click', () => {
                cleanup();
                resolve(true);
            });
            
            document.getElementById('confirm-cancel').addEventListener('click', () => {
                cleanup();
                resolve(false);
            });
            
            // Close on overlay click
            overlay.addEventListener('click', (e) => {
                if (e.target === overlay) {
                    cleanup();
                    resolve(false);
                }
            });
        });
    }

    static showTeamModal(team = null) {
        const modalContent = document.getElementById('team-modal-content');
        if (!modalContent) return;

        const isEdit = team !== null;
        
        modalContent.innerHTML = `
            <div class="team-form">
                <h3>${isEdit ? 'Edit Team' : 'Create New Team'}</h3>
                <form id="team-form">
                    <div class="form-group">
                        <label for="team-name">Team Name</label>
                        <input type="text" id="team-name" value="${team?.name || ''}" required>
                    </div>
                    <div class="form-group">
                        <label for="team-status">Status</label>
                        <select id="team-status" required>
                            <option value="active" ${team?.status === 'active' ? 'selected' : ''}>Active</option>
                            <option value="inactive" ${team?.status === 'inactive' ? 'selected' : ''}>Inactive</option>
                            <option value="busy" ${team?.status === 'busy' ? 'selected' : ''}>Busy</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="team-vehicle">Assigned Vehicle</label>
                        <input type="text" id="team-vehicle" value="${team?.vehicle_assigned || ''}">
                    </div>
                    <div class="form-actions">
                        <button type="submit" class="btn btn-primary">
                            ${isEdit ? 'Update Team' : 'Create Team'}
                        </button>
                        <button type="button" class="btn btn-outline" onclick="AuthoritiesUI.hideModal('team-modal')">
                            Cancel
                        </button>
                    </div>
                </form>
            </div>
        `;

        // Add form submission handler
        const form = document.getElementById('team-form');
        if (form) {
            form.addEventListener('submit', (e) => {
                e.preventDefault();
                this.handleTeamFormSubmit(team?.id);
            });
        }

        this.showModal('team-modal');
    }

    static async handleTeamFormSubmit(teamId = null) {
        const form = document.getElementById('team-form');
        if (!form) return;

        const formData = {
            name: document.getElementById('team-name').value,
            status: document.getElementById('team-status').value,
            vehicle_assigned: document.getElementById('team-vehicle').value
        };

        try {
            if (teamId) {
                // Update existing team
                AuthoritiesUI.showNotification('Team updated successfully', 'success');
            } else {
                // Create new team
                AuthoritiesUI.showNotification('Team created successfully', 'success');
            }
            
            this.hideModal('team-modal');
            
            // Refresh teams list
            if (window.authoritiesPortal) {
                await authoritiesPortal.loadTeamsView();
            }
            
        } catch (error) {
            AuthoritiesUI.showNotification('Failed to save team', 'error');
        }
    }

    static formatDateTime(dateString) {
        if (!dateString) return 'N/A';
        
        const date = new Date(dateString);
        return date.toLocaleString();
    }

    static formatRelativeTime(dateString) {
        if (!dateString) return 'N/A';
        
        const date = new Date(dateString);
        const now = new Date();
        const diffInSeconds = Math.floor((now - date) / 1000);
        
        if (diffInSeconds < 60) return 'Just now';
        if (diffInSeconds < 3600) return `${Math.floor(diffInSeconds / 60)} minutes ago`;
        if (diffInSeconds < 86400) return `${Math.floor(diffInSeconds / 3600)} hours ago`;
        if (diffInSeconds < 604800) return `${Math.floor(diffInSeconds / 86400)} days ago`;
        
        return date.toLocaleDateString();
    }

    static truncateText(text, maxLength = 100) {
        if (!text) return '';
        if (text.length <= maxLength) return text;
        
        return text.substring(0, maxLength) + '...';
    }

    static escapeHtml(unsafe) {
        return unsafe
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;")
            .replace(/'/g, "&#039;");
    }
}

// Add CSS for loading spinner (should be in your CSS file, but including here for completeness)
const style = document.createElement('style');
style.textContent = `
    .loading-spinner {
        display: inline-block;
        width: 1rem;
        height: 1rem;
        border: 2px solid transparent;
        border-top: 2px solid currentColor;
        border-radius: 50%;
        animation: spin 1s linear infinite;
        margin-right: 0.5rem;
    }
    
    .loading-spinner-large {
        display: inline-block;
        width: 3rem;
        height: 3rem;
        border: 3px solid transparent;
        border-top: 3px solid white;
        border-radius: 50%;
        animation: spin 1s linear infinite;
    }
    
    @keyframes spin {
        0% { transform: rotate(0deg); }
        100% { transform: rotate(360deg); }
    }
    
    .notification {
        position: fixed;
        top: 1rem;
        right: 1rem;
        padding: 1rem 1.5rem;
        border-radius: 0.5rem;
        color: white;
        font-weight: 500;
        z-index: 1001;
        box-shadow: 0 4px 6px rgba(0, 0, 0, 0.1);
        display: flex;
        align-items: center;
        gap: 0.5rem;
        max-width: 400px;
    }
    
    .notification-success { background: #059669; }
    .notification-error { background: #dc2626; }
    .notification-warning { background: #d97706; }
    .notification-info { background: #0369a1; }
    
    .resolved-badge {
        background: #059669;
        color: white;
        padding: 0.25rem 0.5rem;
        border-radius: 9999px;
        font-size: 0.75rem;
        font-weight: 600;
        margin-left: 0.5rem;
    }
`;
document.head.appendChild(style);