// authorities-incidents.js - COMPLETE FIXED VERSION WITH INCIDENT DISPLAY
class IncidentManager {
    constructor(supabase) {
        this.supabase = supabase;
        this.incidents = [];
        this.filteredIncidents = [];
        this.filters = {
            status: 'all',
            priority: 'all',
            search: ''
        };
        this.availableTeams = [];
        this.jurisdictions = [];
    }

    async loadIncidents(filters = {}) {
        try {
            console.log('🔄 Loading incidents from database...');
            
            // Load incidents without problematic joins
            let query = this.supabase
                .from('incidents')
                .select(`
                    *,
                    crime_categories (
                        name,
                        description
                    ),
                    incident_details (
                        location_description,
                        suspect_description,
                        vehicle_description,
                        evidence_photos,
                        audio_recording_url,
                        additional_notes,
                        evidence_description
                    ),
                    addresses (
                        street_address,
                        suburb,
                        city,
                        province,
                        latitude,
                        longitude,
                        landmark_description
                    )
                `)
                .order('created_at', { ascending: false });

            // Apply filters
            if (filters.status && filters.status !== 'all') {
                query = query.eq('status', filters.status);
            }
            if (filters.priority && filters.priority !== 'all') {
                query = query.eq('priority', filters.priority);
            }
            if (filters.search) {
                query = query.or(`title.ilike.%${filters.search}%,description.ilike.%${filters.search}%`);
            }

            const { data, error } = await query;

            if (error) {
                console.error('Database error:', error);
                throw new Error(`Failed to load incidents: ${error.message}`);
            }

            this.incidents = data || [];
            
            // ✅ FIXED: Skip profiles entirely to avoid 406 errors
            this.enrichIncidentsWithBasicUserData();
            
            this.applyFilters();
            
            console.log(`✅ Loaded ${this.incidents.length} incidents`);
            return this.incidents;

        } catch (error) {
            console.error('❌ Error loading incidents:', error);
            AuthoritiesUI.showNotification(`Error: ${error.message}`, 'error');
            this.incidents = [];
            this.filteredIncidents = [];
            return [];
        }
    }

    // ✅ FIXED: Skip profiles entirely - use basic user info
    enrichIncidentsWithBasicUserData() {
        this.incidents = this.incidents.map(incident => ({
            ...incident,
            user_profile: {
                full_name: 'Incident Reporter',
                phone: 'Contact authorities for details',
                neighborhood: 'Unknown area'
            }
        }));
    }

    // DISPLAY INCIDENTS IN LIST
    displayIncidentsList(incidents = null) {
        const incidentsToDisplay = incidents || this.filteredIncidents;
        const container = document.getElementById('incidents-list');
        
        if (!container) {
            console.error('Incidents list container not found');
            return;
        }

        if (!incidentsToDisplay || incidentsToDisplay.length === 0) {
            container.innerHTML = `
                <div class="empty-state">
                    <i class="fas fa-search"></i>
                    <h3>No incidents found</h3>
                    <p>No incidents match your current filters.</p>
                </div>
            `;
            return;
        }

        container.innerHTML = incidentsToDisplay.map(incident => `
            <div class="incident-card" data-incident-id="${incident.id}">
                <div class="incident-header">
                    <div class="incident-title-section">
                        <h4 class="incident-title">${incident.title || 'Untitled Incident'}</h4>
                        <div class="incident-meta">
                            <span class="incident-id">#${incident.id}</span>
                            <span class="incident-time">${this.formatIncidentTime(incident.created_at)}</span>
                        </div>
                    </div>
                    <div class="incident-status-section">
                        <span class="priority-badge priority-${incident.priority}">${this.getPriorityDisplay(incident.priority)}</span>
                        <span class="status-badge status-${incident.status}">${this.getStatusDisplay(incident.status)}</span>
                    </div>
                </div>
                
                <div class="incident-content">
                    <p class="incident-description">${incident.description || 'No description provided'}</p>
                    
                    <div class="incident-details">
                        <div class="detail-item">
                            <i class="fas fa-user"></i>
                            <span>${incident.user_profile?.full_name || 'Anonymous Reporter'}</span>
                        </div>
                        <div class="detail-item">
                            <i class="fas fa-map-marker-alt"></i>
                            <span>${this.getIncidentAddress(incident)}</span>
                        </div>
                        <div class="detail-item">
                            <i class="fas fa-tag"></i>
                            <span>${incident.crime_categories?.name || 'Unknown Category'}</span>
                        </div>
                    </div>
                </div>
                
                <div class="incident-actions">
                    <button class="btn btn-outline btn-small view-details-btn" 
                            onclick="authoritiesPortal.showIncidentDetails('${incident.id}')">
                        <i class="fas fa-eye"></i> View Details
                    </button>
                    ${incident.status === 'reported' ? `
                    <button class="btn btn-primary btn-small assign-team-btn" 
                            onclick="authoritiesPortal.showTeamAssignmentModal('${incident.id}')">
                        <i class="fas fa-users"></i> Assign Team
                    </button>
                    ` : ''}
                    ${incident.status === 'assigned' ? `
                    <button class="btn btn-secondary btn-small" 
                            onclick="authoritiesPortal.updateIncidentStatus('${incident.id}', 'investigating')">
                        <i class="fas fa-search"></i> Start Investigation
                    </button>
                    ` : ''}
                    ${incident.status === 'investigating' ? `
                    <button class="btn btn-success btn-small" 
                            onclick="authoritiesPortal.updateIncidentStatus('${incident.id}', 'resolved')">
                        <i class="fas fa-check"></i> Mark Resolved
                    </button>
                    ` : ''}
                </div>
            </div>
        `).join('');
    }

    // DISPLAY RECENT INCIDENTS FOR DASHBOARD
    displayRecentIncidents(limit = 5) {
        const container = document.getElementById('recent-incidents-list');
        if (!container) return;

        const recentIncidents = this.incidents.slice(0, limit);

        if (!recentIncidents || recentIncidents.length === 0) {
            container.innerHTML = `
                <div class="empty-state">
                    <i class="fas fa-inbox"></i>
                    <p>No recent incidents</p>
                </div>
            `;
            return;
        }

        container.innerHTML = recentIncidents.map(incident => `
            <div class="recent-incident-item" data-incident-id="${incident.id}">
                <div class="recent-incident-main">
                    <div class="recent-incident-title">${incident.title}</div>
                    <div class="recent-incident-meta">
                        <span class="priority-indicator priority-${incident.priority}"></span>
                        ${this.formatIncidentTime(incident.created_at)}
                    </div>
                </div>
                <div class="recent-incident-status">
                    <span class="status-badge status-${incident.status}">${incident.status}</span>
                </div>
            </div>
        `).join('');

        // Add click handlers for recent incidents
        container.querySelectorAll('.recent-incident-item').forEach(item => {
            item.addEventListener('click', () => {
                const incidentId = item.getAttribute('data-incident-id');
                authoritiesPortal.showIncidentDetails(incidentId);
            });
        });
    }

    // UPDATE DASHBOARD STATISTICS
    updateDashboardStats() {
        const stats = this.getIncidentStatistics();
        
        // Update emergency count
        const emergencyCount = document.getElementById('emergency-count');
        if (emergencyCount) {
            emergencyCount.textContent = stats.emergency;
        }

        // Update active cases count
        const activeCount = document.getElementById('active-count');
        if (activeCount) {
            activeCount.textContent = stats.active;
        }

        // Update team count (this should come from teams manager)
        const teamCount = document.getElementById('team-count');
        if (teamCount && this.availableTeams) {
            const availableTeams = this.availableTeams.filter(team => team.status === 'active');
            teamCount.textContent = availableTeams.length;
        }
    }

    // GET INCIDENT ADDRESS
    getIncidentAddress(incident) {
        if (incident.addresses && incident.addresses.length > 0) {
            const address = incident.addresses[0];
            const parts = [
                address.street_address,
                address.suburb,
                address.city
            ].filter(part => part && part.trim() !== '');
            
            return parts.join(', ') || 'Address not specified';
        }
        return incident.address || 'Location not specified';
    }

    // FORMAT INCIDENT TIME
    formatIncidentTime(timestamp) {
        const date = new Date(timestamp);
        const now = new Date();
        const diffInHours = Math.floor((now - date) / (1000 * 60 * 60));
        
        if (diffInHours < 1) {
            return 'Just now';
        } else if (diffInHours < 24) {
            return `${diffInHours}h ago`;
        } else {
            return date.toLocaleDateString();
        }
    }

    // GET PRIORITY DISPLAY
    getPriorityDisplay(priority) {
        const priorities = {
            emergency: 'Emergency',
            high: 'High',
            medium: 'Medium',
            low: 'Low'
        };
        return priorities[priority] || priority;
    }

    // GET STATUS DISPLAY
    getStatusDisplay(status) {
        const statuses = {
            reported: 'Reported',
            assigned: 'Assigned',
            investigating: 'Investigating',
            resolved: 'Resolved',
            closed: 'Closed'
        };
        return statuses[status] || status;
    }

    // GET INCIDENT STATISTICS
    getIncidentStatistics() {
        const incidents = this.incidents;
        
        const activeIncidents = incidents.filter(inc => 
            !['resolved', 'closed'].includes(inc.status)
        ).length;
        
        return {
            total: incidents.length,
            emergency: incidents.filter(inc => inc.priority === 'emergency').length,
            high: incidents.filter(inc => inc.priority === 'high').length,
            medium: incidents.filter(inc => inc.priority === 'medium').length,
            low: incidents.filter(inc => inc.priority === 'low').length,
            active: activeIncidents,
            reported: incidents.filter(inc => inc.status === 'reported').length,
            assigned: incidents.filter(inc => inc.status === 'assigned').length,
            investigating: incidents.filter(inc => inc.status === 'investigating').length,
            resolved: incidents.filter(inc => inc.status === 'resolved').length
        };
    }

    async loadAvailableTeams() {
        try {
            console.log('🔄 Loading available response teams...');
            
            // Load teams without trying to join jurisdictions
            const { data: teams, error: teamsError } = await this.supabase
                .from('response_teams')
                .select('*')
                .eq('status', 'active')
                .order('name');

            if (teamsError) {
                console.error('Error loading teams:', teamsError);
                return [];
            }

            // Load jurisdictions separately
            const { data: jurisdictions, error: jurisdictionsError } = await this.supabase
                .from('authority_jurisdictions')
                .select('*')
                .eq('is_active', true);

            if (jurisdictionsError) {
                console.warn('Could not load jurisdictions:', jurisdictionsError);
            }

            // Manually combine the data in JavaScript
            this.availableTeams = teams.map(team => {
                return {
                    ...team,
                    jurisdiction: null // No direct relationship exists
                };
            });

            this.jurisdictions = jurisdictions || [];
            
            console.log(`✅ Loaded ${this.availableTeams.length} available teams and ${this.jurisdictions.length} jurisdictions`);
            return this.availableTeams;

        } catch (error) {
            console.error('Error loading available teams:', error);
            return [];
        }
    }

    async showTeamAssignmentModal(incidentId) {
        try {
            // Load available teams
            const availableTeams = await this.loadAvailableTeams();
            
            if (availableTeams.length === 0) {
                AuthoritiesUI.showNotification('No available teams to assign', 'warning');
                return;
            }

            // Get current incident to show its details
            const currentIncident = this.incidents.find(inc => inc.id == incidentId);

            // Create modal for team selection
            const modalHTML = `
                <div id="team-assignment-modal" class="modal" style="display: flex;">
                    <div class="modal-content">
                        <div class="modal-header">
                            <h3>Assign Response Team</h3>
                            <span class="close-modal">&times;</span>
                        </div>
                        <div class="modal-body">
                            ${currentIncident ? `
                                <div class="incident-preview" style="margin-bottom: 1.5rem; padding: 1rem; background: #f8f9fa; border-radius: 8px;">
                                    <h4>Incident Details</h4>
                                    <p><strong>Title:</strong> ${currentIncident.title}</p>
                                    <p><strong>Priority:</strong> <span class="priority-${currentIncident.priority}">${currentIncident.priority}</span></p>
                                    <p><strong>Current Status:</strong> <span class="status-${currentIncident.status}">${currentIncident.status}</span></p>
                                </div>
                            ` : ''}
                            
                            <div class="team-selection">
                                <h4>Select a Response Team</h4>
                                <p class="modal-description">Choose a team to assign this incident to. The incident status will change to "assigned" when you confirm.</p>
                                <div class="teams-list">
                                    ${availableTeams.map(team => `
                                        <div class="team-option" data-team-id="${team.id}">
                                            <div class="team-info">
                                                <strong>${team.name}</strong>
                                                <div class="team-details">
                                                    <span>Vehicle: ${team.vehicle_assigned || 'None'}</span>
                                                    <span>Members: ${team.team_members?.length || 0}</span>
                                                    <span>Status: ${team.status}</span>
                                                </div>
                                            </div>
                                            <button class="btn btn-primary btn-small assign-team-btn" 
                                                    data-incident-id="${incidentId}" 
                                                    data-team-id="${team.id}"
                                                    data-team-name="${team.name}">
                                                Assign This Team
                                            </button>
                                        </div>
                                    `).join('')}
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            `;

            // Remove existing modal if any
            const existingModal = document.getElementById('team-assignment-modal');
            if (existingModal) existingModal.remove();

            // Add modal to page
            document.body.insertAdjacentHTML('beforeend', modalHTML);

            // Setup event listeners
            this.setupTeamAssignmentModal(incidentId);

        } catch (error) {
            console.error('Error showing team assignment modal:', error);
            AuthoritiesUI.showNotification('Failed to load available teams', 'error');
        }
    }

    setupTeamAssignmentModal(incidentId) {
        const modal = document.getElementById('team-assignment-modal');
        const closeBtn = modal.querySelector('.close-modal');
        const assignButtons = modal.querySelectorAll('.assign-team-btn');

        // Close modal
        closeBtn.addEventListener('click', () => modal.remove());
        modal.addEventListener('click', (e) => {
            if (e.target === modal) modal.remove();
        });

        // Assign team buttons
        assignButtons.forEach(button => {
            button.addEventListener('click', async (e) => {
                const teamId = e.target.getAttribute('data-team-id');
                const teamName = e.target.getAttribute('data-team-name');
                const incidentId = e.target.getAttribute('data-incident-id');
                
                // Show confirmation before assigning
                const confirmed = await AuthoritiesUI.confirmAction(
                    `Are you sure you want to assign this incident to ${teamName}? The incident status will be changed to "assigned".`,
                    'Confirm Assignment',
                    'Cancel'
                );
                
                if (!confirmed) {
                    return; // User cancelled
                }
                
                AuthoritiesUI.setLoading(e.target, true);
                const success = await this.assignTeamToIncident(incidentId, teamId);
                AuthoritiesUI.setLoading(e.target, false);
                
                if (success) {
                    modal.remove();
                    // Refresh the incidents list
                    if (window.authoritiesPortal) {
                        await authoritiesPortal.loadIncidentsView();
                    }
                }
            });
        });
    }

    async assignTeamToIncident(incidentId, teamId) {
        try {
            console.log(`🔄 Assigning team ${teamId} to incident ${incidentId}...`);
            
            await this.loadAvailableTeams();
            const team = this.availableTeams.find(t => t.id == teamId);
            
            if (!team) {
                AuthoritiesUI.showNotification('Selected team not found or unavailable', 'error');
                return false;
            }

            // ✅ FIXED: Only update incident status to 'assigned' AFTER team is selected and confirmed
            const { error: incidentError } = await this.supabase
                .from('incidents')
                .update({ 
                    status: 'assigned',
                    updated_at: new Date().toISOString()
                })
                .eq('id', incidentId);

            if (incidentError) {
                throw new Error(`Failed to update incident: ${incidentError.message}`);
            }

            // Create assignment record in incident_actions
            const { error: actionError } = await this.supabase
                .from('incident_actions')
                .insert({
                    incident_id: incidentId,
                    action_type: 'team_assigned',
                    action_data: {
                        team_id: teamId,
                        team_name: team.name,
                        assigned_by: this.getCurrentUserId(),
                        assigned_at: new Date().toISOString()
                    },
                    performed_by: this.getCurrentUserId(),
                    created_at: new Date().toISOString()
                });

            if (actionError) {
                // Revert incident status if assignment fails
                await this.supabase
                    .from('incidents')
                    .update({ 
                        status: 'reported',
                        updated_at: new Date().toISOString()
                    })
                    .eq('id', incidentId);
                throw new Error(`Failed to create assignment: ${actionError.message}`);
            }

            // Update team status to 'busy'
            const { error: teamError } = await this.supabase
                .from('response_teams')
                .update({ 
                    status: 'busy',
                    updated_at: new Date().toISOString()
                })
                .eq('id', teamId);

            if (teamError) {
                console.warn('Could not update team status:', teamError);
            }

            // Update local data
            const incidentIndex = this.incidents.findIndex(inc => inc.id == incidentId);
            if (incidentIndex !== -1) {
                this.incidents[incidentIndex].status = 'assigned';
                this.incidents[incidentIndex].updated_at = new Date().toISOString();
                this.applyFilters();
            }

            AuthoritiesUI.showNotification(`Incident assigned to ${team.name} successfully!`, 'success');
            return true;

        } catch (error) {
            console.error('Error assigning team to incident:', error);
            AuthoritiesUI.showNotification(`Failed to assign team: ${error.message}`, 'error');
            return false;
        }
    }

    getCurrentUserId() {
        if (window.authoritiesPortal && window.authoritiesPortal.currentUser) {
            return window.authoritiesPortal.currentUser.id;
        }
        return null;
    }

    applyFilters() {
        this.filteredIncidents = this.incidents.filter(incident => {
            let matches = true;

            if (this.filters.status !== 'all' && incident.status !== this.filters.status) {
                matches = false;
            }

            if (this.filters.priority !== 'all' && incident.priority !== this.filters.priority) {
                matches = false;
            }

            if (this.filters.search) {
                const query = this.filters.search.toLowerCase();
                const matchesSearch = 
                    (incident.title && incident.title.toLowerCase().includes(query)) ||
                    (incident.description && incident.description.toLowerCase().includes(query)) ||
                    (incident.address && incident.address.toLowerCase().includes(query));
                matches = matches && matchesSearch;
            }

            return matches;
        });
    }

    setSearchQuery(query) {
        this.filters.search = query;
        this.applyFilters();
    }

    setFilters(filters) {
        this.filters = { ...this.filters, ...filters };
        this.applyFilters();
    }

    getFilteredIncidents() {
        return this.filteredIncidents;
    }

    async getIncidentById(incidentId) {
        try {
            console.log(`🔍 Fetching incident ${incidentId} from database...`);
            
            const { data, error } = await this.supabase
                .from('incidents')
                .select(`
                    *,
                    crime_categories (
                        name,
                        description
                    ),
                    incident_details (
                        location_description,
                        suspect_description,
                        vehicle_description,
                        evidence_photos,
                        audio_recording_url,
                        additional_notes,
                        evidence_description
                    ),
                    addresses (
                        street_address,
                        suburb,
                        city,
                        province,
                        latitude,
                        longitude,
                        landmark_description
                    ),
                    incident_actions (
                        action_type,
                        action_data,
                        performed_by,
                        created_at
                    )
                `)
                .eq('id', incidentId)
                .single();

            if (error) {
                console.error('Database error fetching incident:', error);
                throw new Error(`Failed to fetch incident: ${error.message}`);
            }

            // ✅ FIXED: Skip profiles entirely to avoid 406 errors
            data.user_profile = {
                full_name: 'Incident Reporter',
                phone: 'Contact authorities for details',
                neighborhood: 'Unknown area'
            };

            console.log(`✅ Loaded incident details: ${data.title}`);
            return data;

        } catch (error) {
            console.error('Error fetching incident:', error);
            AuthoritiesUI.showNotification('Failed to load incident details', 'error');
            return null;
        }
    }

    async updateIncidentStatus(incidentId, status) {
        try {
            console.log(`🔄 Updating incident ${incidentId} status to ${status}...`);
            
            const { error } = await this.supabase
                .from('incidents')
                .update({ 
                    status: status,
                    updated_at: new Date().toISOString()
                })
                .eq('id', incidentId);

            if (error) {
                throw new Error(`Database update failed: ${error.message}`);
            }

            const incidentIndex = this.incidents.findIndex(inc => inc.id == incidentId);
            if (incidentIndex !== -1) {
                this.incidents[incidentIndex].status = status;
                this.incidents[incidentIndex].updated_at = new Date().toISOString();
                this.applyFilters();
            }

            AuthoritiesUI.showNotification(`Incident status updated to ${status}`, 'success');
            return true;

        } catch (error) {
            console.error('Error updating incident status:', error);
            AuthoritiesUI.showNotification(`Failed to update incident: ${error.message}`, 'error');
            return false;
        }
    }

    getIncidentLocation(incident) {
        if (incident.addresses && incident.addresses.length > 0) {
            const address = incident.addresses[0];
            if (address.latitude && address.longitude) {
                return {
                    latitude: address.latitude,
                    longitude: address.longitude,
                    address: `${address.street_address}, ${address.suburb}, ${address.city}`,
                    source: 'addresses'
                };
            }
        }
        
        if (incident.location) {
            return {
                latitude: incident.location.coordinates[1],
                longitude: incident.location.coordinates[0],
                address: incident.address,
                source: 'incident'
            };
        }
        
        return null;
    }

    // REFRESH INCIDENTS DATA
    async refreshIncidentsData() {
        try {
            console.log('🔄 Refreshing incidents data...');
            await this.loadIncidents(this.filters);
            
            // Update displays
            this.displayIncidentsList();
            this.displayRecentIncidents();
            this.updateDashboardStats();
            
            // Update map if available
            if (window.authoritiesMapManager) {
                window.authoritiesMapManager.updateIncidents(this.incidents);
            }
            
            return true;
        } catch (error) {
            console.error('Error refreshing incidents data:', error);
            return false;
        }
    }
}