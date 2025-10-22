// authorities-core.js - FIXED WITH TEAM ASSIGNMENT
class AuthoritiesPortal {
    constructor() {
        this.supabase = null;
        this.currentUser = null;
        this.incidentManager = null;
        this.teamManager = null;
        this.mapManager = null;
        this.currentView = 'dashboard';
        this.isInitialized = false;
    }

    async initialize() {
        try {
            console.log('🚀 Initializing Authorities Portal with REAL database...');
            
            // Use the pre-configured Supabase client
            this.supabase = window.supabaseClient;
            
            if (!this.supabase) {
                throw new Error('Supabase client not available. Please check your database configuration.');
            }
            
            // Test database connection
            await this.testDatabaseConnection();
            
            // Check authentication
            await this.checkAuthentication();
            
            // Initialize managers
            await this.initializeManagers();
            
            // Setup UI and event listeners
            this.setupEventListeners();
            this.setupRealtimeSubscriptions();
            
            // Load initial data
            await this.loadInitialData();
            
            this.isInitialized = true;
            console.log('✅ Authorities Portal initialized successfully with REAL database');
            AuthoritiesUI.showNotification('Portal connected to live database', 'success');
            
        } catch (error) {
            console.error('❌ Failed to initialize Authorities Portal:', error);
            AuthoritiesUI.showNotification(`Database error: ${error.message}`, 'error');
            
            // Show connection error page
            this.showConnectionError(error.message);
        }
    }

    async testDatabaseConnection() {
        console.log('🔗 Testing database connection...');
        
        const { data, error } = await this.supabase
            .from('crime_categories')
            .select('id')
            .limit(1);

        if (error) {
            throw new Error(`Database connection failed: ${error.message}`);
        }
        
        console.log('✅ Database connection test passed');
        return true;
    }

    async checkAuthentication() {
        console.log('🔐 Checking authentication...');
        
        const { data: { session }, error } = await this.supabase.auth.getSession();
        
        if (error) {
            throw new Error(`Authentication check failed: ${error.message}`);
        }
        
        if (!session) {
            console.log('⚠️ No session found, redirecting to login...');
            window.location.href = 'authorities-login.html';
            return;
        }
        
        this.currentUser = session.user;
        this.updateUserInterface();
        console.log('✅ User authenticated:', this.currentUser.email);
    }

    async initializeManagers() {
        this.incidentManager = new IncidentManager(this.supabase);
        this.teamManager = new TeamManager(this.supabase);
        this.mapManager = new AuthoritiesMapManager('authorities-map');
        
        console.log('✅ All managers initialized with real database');
    }

    setupEventListeners() {
        // Navigation
        document.querySelectorAll('.nav-link').forEach(link => {
            link.addEventListener('click', (e) => {
                const view = e.target.getAttribute('data-view');
                this.showView(view);
            });
        });

        // Logout
        document.getElementById('logout-btn').addEventListener('click', () => {
            this.logout();
        });

        // Modal close buttons
        document.querySelectorAll('.modal-close').forEach(button => {
            button.addEventListener('click', (e) => {
                e.target.closest('.modal').classList.add('hidden');
            });
        });

        // Incident search
        const searchInput = document.getElementById('incident-search');
        if (searchInput) {
            searchInput.addEventListener('input', this.debounce((e) => {
                this.handleIncidentSearch(e.target.value);
            }, 300));
        }

        // Status filter
        const statusFilter = document.getElementById('status-filter');
        if (statusFilter) {
            statusFilter.addEventListener('change', (e) => {
                this.handleIncidentFilter({ status: e.target.value });
            });
        }

        // Refresh map button
        const refreshMapBtn = document.getElementById('refresh-map');
        if (refreshMapBtn) {
            refreshMapBtn.addEventListener('click', () => {
                this.refreshMapData();
            });
        }

        console.log('✅ Event listeners setup complete');
    }

    setupRealtimeSubscriptions() {
        if (!APP_CONFIG.features.realTimeUpdates) return;

        console.log('📡 Setting up real-time subscriptions...');

        // Incidents real-time updates
        this.supabase
            .channel('incidents-realtime')
            .on('postgres_changes', 
                { 
                    event: 'INSERT', 
                    schema: 'public', 
                    table: 'incidents' 
                },
                (payload) => {
                    console.log('🆕 New incident received:', payload.new);
                    this.handleRealtimeIncidentUpdate(payload);
                }
            )
            .on('postgres_changes',
                {
                    event: 'UPDATE',
                    schema: 'public',
                    table: 'incidents'
                },
                (payload) => {
                    console.log('📝 Incident updated:', payload.new);
                    this.handleRealtimeIncidentUpdate(payload);
                }
            )
            .subscribe((status) => {
                if (status === 'SUBSCRIBED') {
                    console.log('✅ Real-time incidents subscription active');
                } else {
                    console.warn('⚠️ Real-time subscription status:', status);
                }
            });

        console.log('✅ Real-time subscriptions setup complete');
    }

    async loadInitialData() {
        try {
            console.log('📊 Loading initial data from real database...');
            
            // Load incidents for dashboard
            await this.incidentManager.loadIncidents();
            this.updateDashboardStats();
            this.updateRecentIncidents();
            this.updateIncidentsList();

            // Load teams
            await this.teamManager.loadTeams();
            this.updateTeamStats();

            // Initialize map (but don't load data yet - wait for map view)
            if (this.mapManager) {
                await this.mapManager.initialize();
            }

            console.log('✅ Initial data loaded successfully from real database');
            
        } catch (error) {
            console.error('❌ Error loading initial data:', error);
            AuthoritiesUI.showNotification('Error loading data from database', 'error');
        }
    }

    showView(viewName) {
        AuthoritiesUI.showView(viewName);
        this.currentView = viewName;

        // Load view-specific data
        switch (viewName) {
            case 'incidents':
                this.loadIncidentsView();
                break;
            case 'teams':
                this.loadTeamsView();
                break;
            case 'map':
                this.loadMapView();
                break;
        }
    }

    async loadIncidentsView() {
        try {
            await this.incidentManager.loadIncidents();
            this.updateIncidentsList();
        } catch (error) {
            console.error('Error loading incidents view:', error);
        }
    }

    async loadTeamsView() {
        try {
            await this.teamManager.loadTeams();
            this.updateTeamsList();
        } catch (error) {
            console.error('Error loading teams view:', error);
        }
    }

   // In authorities-core.js - update the loadMapView method
async loadMapView() {
    try {
        console.log('🗺️ Loading map view...');
        
        if (!this.mapManager) {
            console.error('Map manager not available');
            return;
        }
        
        // Initialize map if not already initialized
        if (!this.mapManager.isInitialized) {
            const mapInitialized = await this.mapManager.initialize();
            if (!mapInitialized) {
                throw new Error('Failed to initialize map');
            }
        }
        
        // Load incidents for map
        await this.incidentManager.loadIncidents();
        
        // DEBUG: Check what incidents we have
        console.log('🗺️ Incidents loaded for map:', this.incidentManager.incidents);
        console.log('🗺️ Incident locations:', this.incidentManager.incidents.map(inc => ({
            id: inc.id,
            addresses: inc.addresses,
            location: inc.location
        })));
        
        // Update map with incidents
        this.mapManager.updateIncidents(this.incidentManager.incidents);
        
        console.log('✅ Map view loaded successfully');
        
    } catch (error) {
        console.error('❌ Error loading map view:', error);
        AuthoritiesUI.showNotification('Failed to load map', 'error');
    }
}

    updateDashboardStats() {
        const stats = this.incidentManager.getIncidentStatistics();
        
        document.getElementById('emergency-count').textContent = stats.emergency;
        document.getElementById('active-count').textContent = stats.active;
    }

    updateTeamStats() {
        const stats = this.teamManager.getTeamStatistics();
        document.getElementById('team-count').textContent = stats.available;
    }

    updateRecentIncidents() {
        const recentIncidents = this.incidentManager.incidents.slice(0, 5);
        const container = document.getElementById('recent-incidents-list');
        
        if (!container) return;

        if (recentIncidents.length === 0) {
            container.innerHTML = '<div class="empty-state">No recent incidents</div>';
            return;
        }

        container.innerHTML = recentIncidents.map(incident => `
            <div class="incident-card ${incident.priority}" onclick="authoritiesPortal.showIncidentDetails('${incident.id}')">
                <div class="incident-header">
                    <div class="incident-title">${incident.title || 'Untitled Incident'}</div>
                    <div class="incident-priority priority-${incident.priority}">
                        ${incident.priority}
                    </div>
                </div>
                <div class="incident-details">
                    <div class="incident-detail">
                        <span>📍</span>
                        ${this.getIncidentLocation(incident)}
                    </div>
                    <div class="incident-detail">
                        <span>🕐</span>
                        ${new Date(incident.created_at).toLocaleTimeString()}
                    </div>
                </div>
                <div class="status-badge status-${incident.status}">
                    ${incident.status}
                </div>
            </div>
        `).join('');
    }

    getIncidentLocation(incident) {
        if (incident.addresses && incident.addresses.length > 0) {
            const address = incident.addresses[0];
            return `${address.street_address || ''} ${address.suburb || ''}`.trim() || 'Unknown location';
        }
        return incident.address || 'Unknown location';
    }

    updateIncidentsList() {
        const incidents = this.incidentManager.getFilteredIncidents();
        const container = document.getElementById('incidents-list');
        
        if (!container) return;

        if (incidents.length === 0) {
            container.innerHTML = '<div class="empty-state">No incidents found</div>';
            return;
        }

        container.innerHTML = incidents.map(incident => `
            <div class="incident-card ${incident.priority}" onclick="authoritiesPortal.showIncidentDetails('${incident.id}')">
                <div class="incident-header">
                    <div class="incident-title">${incident.title || 'Untitled Incident'}</div>
                    <div class="incident-priority priority-${incident.priority}">
                        ${incident.priority}
                    </div>
                </div>
                <div class="incident-details">
                    <div class="incident-detail">
                        <span>📍</span>
                        ${this.getIncidentLocation(incident)}
                    </div>
                    <div class="incident-detail">
                        <span>📁</span>
                        ${incident.crime_categories?.name || 'Unknown category'}
                    </div>
                    <div class="incident-detail">
                        <span>👤</span>
                        ${incident.profiles?.full_name || 'Anonymous'}
                    </div>
                    <div class="incident-detail">
                        <span>🕐</span>
                        ${new Date(incident.created_at).toLocaleDateString()}
                    </div>
                </div>
                <div class="incident-actions">
                    <button class="btn btn-primary" onclick="event.stopPropagation(); authoritiesPortal.showTeamAssignmentModal('${incident.id}')">
                        Assign Team
                    </button>
                    <button class="btn btn-success" onclick="event.stopPropagation(); authoritiesPortal.resolveIncident('${incident.id}')">
                        Resolve
                    </button>
                    <div class="status-badge status-${incident.status}">
                        ${incident.status}
                    </div>
                </div>
            </div>
        `).join('');
    }

   // In authorities-core.js - update updateTeamsList method
updateTeamsList() {
    const container = document.getElementById('teams-list');
    if (!container) return;

    const teams = this.teamManager.teams;
    
    if (teams.length === 0) {
        container.innerHTML = `
            <div class="empty-state">
                <div style="text-align: center; padding: 3rem; color: #6b7280;">
                    <div style="font-size: 4rem; margin-bottom: 1rem;">👥</div>
                    <h3 style="margin-bottom: 0.5rem; color: #374151;">No Teams Created</h3>
                    <p>Create your first response team to get started</p>
                    <button class="btn btn-primary" onclick="authoritiesPortal.showAddTeamModal()">
                        <i class="fas fa-plus"></i> Create First Team
                    </button>
                </div>
            </div>
        `;
        return;
    }

    // Group teams by status for better organization
    const activeTeams = teams.filter(team => team.status === 'active');
    const busyTeams = teams.filter(team => team.status === 'busy');
    const inactiveTeams = teams.filter(team => team.status === 'inactive');

    container.innerHTML = `
        ${activeTeams.length > 0 ? `
            <div class="team-section">
                <h3>Active Teams (${activeTeams.length})</h3>
                <div class="teams-grid">
                    ${activeTeams.map(team => this.createTeamCard(team)).join('')}
                </div>
            </div>
        ` : ''}
        
        ${busyTeams.length > 0 ? `
            <div class="team-section">
                <h3>Busy Teams (${busyTeams.length})</h3>
                <div class="teams-grid">
                    ${busyTeams.map(team => this.createTeamCard(team)).join('')}
                </div>
            </div>
        ` : ''}
        
        ${inactiveTeams.length > 0 ? `
            <div class="team-section">
                <h3>Inactive Teams (${inactiveTeams.length})</h3>
                <div class="teams-grid">
                    ${inactiveTeams.map(team => this.createTeamCard(team)).join('')}
                </div>
            </div>
        ` : ''}
    `;
}

// Add helper method for team cards
createTeamCard(team) {
    const memberCount = team.team_members?.length || 0;
    
    return `
        <div class="team-card team-status-${team.status}">
            <div class="team-header">
                <div class="team-name">${team.name || 'Unnamed Team'}</div>
                <div class="team-status status-${team.status}">${team.status}</div>
            </div>
            <div class="team-details">
                <div class="team-detail">
                    <strong>Members:</strong> ${memberCount}
                </div>
                <div class="team-detail">
                    <strong>Vehicle:</strong> ${team.vehicle_assigned || 'Not assigned'}
                </div>
                <div class="team-detail">
                    <strong>Created:</strong> ${new Date(team.created_at).toLocaleDateString()}
                </div>
            </div>
            <div class="team-actions">
                ${team.status !== 'active' ? `
                    <button class="btn btn-success btn-small" onclick="authoritiesPortal.updateTeamStatus('${team.id}', 'active')">
                        Set Active
                    </button>
                ` : ''}
                
                ${team.status !== 'busy' ? `
                    <button class="btn btn-warning btn-small" onclick="authoritiesPortal.updateTeamStatus('${team.id}', 'busy')">
                        Set Busy
                    </button>
                ` : ''}
                
                ${team.status !== 'inactive' ? `
                    <button class="btn btn-outline btn-small" onclick="authoritiesPortal.updateTeamStatus('${team.id}', 'inactive')">
                        Set Inactive
                    </button>
                ` : ''}
                
                <button class="btn btn-danger btn-small" onclick="authoritiesPortal.deleteTeam('${team.id}')">
                    <i class="fas fa-trash"></i>
                </button>
            </div>
        </div>
    `;
}

// Add delete team method to AuthoritiesPortal
async deleteTeam(teamId) {
    const confirmed = await AuthoritiesUI.confirmAction(
        'Are you sure you want to delete this team? This action cannot be undone.',
        'Delete Team',
        'Cancel'
    );
    
    if (!confirmed) return;
    
    try {
        const success = await this.teamManager.deleteTeam(teamId);
        if (success) {
            this.updateTeamsList();
            this.updateTeamStats();
        }
    } catch (error) {
        console.error('Error deleting team:', error);
    }
}

    updateMapWithIncidents() {
        if (!this.mapManager || !this.incidentManager) return;
        
        console.log(`🗺️ Updating map with ${this.incidentManager.incidents.length} incidents`);
        this.mapManager.updateIncidents(this.incidentManager.incidents);
    }

    addMapControls() {
        const mapView = document.getElementById('map-view');
        if (!mapView) return;
        
        // Add map controls container
        let controlsContainer = document.getElementById('map-controls');
        if (!controlsContainer) {
            controlsContainer = document.createElement('div');
            controlsContainer.id = 'map-controls';
            controlsContainer.className = 'map-controls';
            controlsContainer.innerHTML = `
                <select id="map-status-filter">
                    <option value="all">All Status</option>
                    <option value="reported">Reported</option>
                    <option value="assigned">Assigned</option>
                    <option value="investigating">Investigating</option>
                    <option value="resolved">Resolved</option>
                </select>
                <select id="map-priority-filter">
                    <option value="all">All Priorities</option>
                    <option value="emergency">Emergency</option>
                    <option value="high">High</option>
                    <option value="medium">Medium</option>
                    <option value="low">Low</option>
                </select>
                <button class="btn btn-outline btn-small" id="refresh-map-btn">
                    🔄 Refresh
                </button>
            `;
            mapView.appendChild(controlsContainer);
            
            // Add event listeners
            document.getElementById('map-status-filter').addEventListener('change', (e) => {
                this.mapManager.filterByStatus(e.target.value);
            });
            
            document.getElementById('map-priority-filter').addEventListener('change', (e) => {
                this.mapManager.filterByPriority(e.target.value);
            });
            
            document.getElementById('refresh-map-btn').addEventListener('click', () => {
                this.refreshMapData();
            });
        }
    }

    refreshMapData() {
        AuthoritiesUI.showNotification('Refreshing map data...', 'info');
        this.incidentManager.loadIncidents().then(() => {
            this.updateMapWithIncidents();
            AuthoritiesUI.showNotification('Map data refreshed', 'success');
        });
    }

    updateUserInterface() {
        const userNameElement = document.getElementById('user-name');
        const userAvatarElement = document.getElementById('user-avatar');
        
        if (userNameElement && this.currentUser) {
            const displayName = this.currentUser.user_metadata?.full_name || 
                              this.currentUser.email || 
                              'Authority User';
            userNameElement.textContent = displayName;
        }
        
        if (userAvatarElement && this.currentUser) {
            const displayName = this.currentUser.user_metadata?.full_name || 'AD';
            userAvatarElement.textContent = displayName.charAt(0).toUpperCase();
        }
    }

    handleIncidentSearch(query) {
        this.incidentManager.setSearchQuery(query);
        this.updateIncidentsList();
    }

    handleIncidentFilter(filters) {
        this.incidentManager.setFilters(filters);
        this.updateIncidentsList();
    }

    handleRealtimeIncidentUpdate(payload) {
        console.log('🔄 Processing real-time update:', payload);
        
        // Refresh the current view data
        switch (this.currentView) {
            case 'dashboard':
                this.updateDashboardStats();
                this.updateRecentIncidents();
                break;
            case 'incidents':
                this.updateIncidentsList();
                break;
            case 'map':
                this.updateMapWithIncidents();
                break;
        }
        
        AuthoritiesUI.showNotification('Live update: Incident data refreshed', 'info');
    }

    async showIncidentDetails(incidentId) {
        try {
            const incident = await this.incidentManager.getIncidentById(incidentId);
            if (!incident) {
                AuthoritiesUI.showNotification('Incident not found in database', 'error');
                return;
            }

            AuthoritiesUI.showIncidentModal(incident);
            
        } catch (error) {
            console.error('Error showing incident details:', error);
            AuthoritiesUI.showNotification('Error loading incident details from database', 'error');
        }
    }

    // NEW: Team assignment modal method
    async showTeamAssignmentModal(incidentId) {
        if (this.incidentManager) {
            await this.incidentManager.showTeamAssignmentModal(incidentId);
        }
    }
// In authorities-core.js - Add to AuthoritiesPortal class
async showAddTeamModal() {
    if (this.teamManager) {
        await this.teamManager.showAddTeamModal();
    }
}
    async assignIncident(incidentId) {
        try {
            // For now, just update status to assigned
            const success = await this.incidentManager.updateIncidentStatus(incidentId, 'assigned');
            if (success) {
                this.updateIncidentsList();
                this.updateDashboardStats();
            }
        } catch (error) {
            console.error('Error assigning incident:', error);
        }
    }

    async resolveIncident(incidentId) {
        try {
            const success = await this.incidentManager.updateIncidentStatus(incidentId, 'resolved');
            if (success) {
                this.updateIncidentsList();
                this.updateDashboardStats();
            }
        } catch (error) {
            console.error('Error resolving incident:', error);
        }
    }

    async updateTeamStatus(teamId, status) {
        try {
            const success = await this.teamManager.updateTeamStatus(teamId, status);
            if (success) {
                this.updateTeamsList();
                this.updateTeamStats();
            }
        } catch (error) {
            console.error('Error updating team status:', error);
        }
    }

    async logout() {
        try {
            await this.supabase.auth.signOut();
            window.location.href = 'authorities-login.html';
        } catch (error) {
            console.error('Logout error:', error);
            AuthoritiesUI.showNotification('Logout failed', 'error');
        }
    }

    showConnectionError(errorMessage) {
        const main = document.querySelector('.authorities-main');
        if (main) {
            main.innerHTML = `
                <div class="connection-error">
                    <div style="text-align: center; padding: 3rem;">
                        <div style="font-size: 4rem; margin-bottom: 1rem;">🔧</div>
                        <h2>Database Connection Error</h2>
                        <p style="color: #6b7280; margin-bottom: 2rem;">${errorMessage}</p>
                        <button onclick="location.reload()" class="btn btn-primary">
                            Retry Connection
                        </button>
                    </div>
                </div>
            `;
        }
    }

    // Utility function for debouncing
    debounce(func, wait) {
        let timeout;
        return function executedFunction(...args) {
            const later = () => {
                clearTimeout(timeout);
                func(...args);
            };
            clearTimeout(timeout);
            timeout = setTimeout(later, wait);
        };
    }
}

// Create global instance
window.authoritiesPortal = new AuthoritiesPortal();

// Initialize when DOM is loaded
document.addEventListener('DOMContentLoaded', function() {
    // Check if Supabase is available
    if (!window.supabaseClient) {
        console.error('❌ Supabase client not available. Check config.js');
        return;
    }
    
    authoritiesPortal.initialize();
});