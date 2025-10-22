// authorities-teams.js - COMPLETE WITH ADD TEAM FUNCTIONALITY
class TeamManager {
    constructor(supabase) {
        this.supabase = supabase;
        this.teams = [];
    }

    async loadTeams() {
        try {
            console.log('🔄 Loading response teams from REAL database...');
            
            const { data, error } = await this.supabase
                .from('response_teams')
                .select('*')
                .order('created_at', { ascending: false });

            if (error) {
                console.error('Database error loading teams:', error);
                throw new Error(`Failed to load teams: ${error.message}`);
            }

            this.teams = data || [];
            console.log(`✅ Loaded ${this.teams.length} response teams from database`);
            return this.teams;

        } catch (error) {
            console.error('❌ Error loading teams:', error);
            AuthoritiesUI.showNotification(`Database error: ${error.message}`, 'error');
            this.teams = [];
            return [];
        }
    }

    async createTeam(teamData) {
        try {
            console.log('🔄 Creating new team...', teamData);
            
            const { data, error } = await this.supabase
                .from('response_teams')
                .insert([{
                    name: teamData.name,
                    team_leader_id: teamData.team_leader_id,
                    team_members: teamData.team_members || [],
                    vehicle_assigned: teamData.vehicle_assigned,
                    status: teamData.status || 'active',
                    created_at: new Date().toISOString(),
                    updated_at: new Date().toISOString()
                }])
                .select();

            if (error) throw error;

            this.teams.unshift(data[0]);
            AuthoritiesUI.showNotification('Team created successfully', 'success');
            return data[0];

        } catch (error) {
            console.error('Error creating team:', error);
            AuthoritiesUI.showNotification('Failed to create team', 'error');
            return null;
        }
    }

    async updateTeamStatus(teamId, status) {
        try {
            console.log(`🔄 Updating team ${teamId} status to ${status}...`);
            
            const { error } = await this.supabase
                .from('response_teams')
                .update({ 
                    status: status,
                    updated_at: new Date().toISOString()
                })
                .eq('id', teamId);

            if (error) {
                throw new Error(`Database update failed: ${error.message}`);
            }

            // Update local data
            const teamIndex = this.teams.findIndex(team => team.id == teamId);
            if (teamIndex !== -1) {
                this.teams[teamIndex].status = status;
                this.teams[teamIndex].updated_at = new Date().toISOString();
            }

            AuthoritiesUI.showNotification(`Team status updated to ${status}`, 'success');
            return true;

        } catch (error) {
            console.error('Error updating team status:', error);
            AuthoritiesUI.showNotification(`Failed to update team: ${error.message}`, 'error');
            return false;
        }
    }

    async deleteTeam(teamId) {
        try {
            console.log(`🔄 Deleting team ${teamId}...`);
            
            const { error } = await this.supabase
                .from('response_teams')
                .delete()
                .eq('id', teamId);

            if (error) {
                throw new Error(`Database delete failed: ${error.message}`);
            }

            // Remove from local data
            this.teams = this.teams.filter(team => team.id != teamId);

            AuthoritiesUI.showNotification('Team deleted successfully', 'success');
            return true;

        } catch (error) {
            console.error('Error deleting team:', error);
            AuthoritiesUI.showNotification(`Failed to delete team: ${error.message}`, 'error');
            return false;
        }
    }

    getAvailableTeams() {
        return this.teams.filter(team => team.status === 'active');
    }

    getBusyTeams() {
        return this.teams.filter(team => team.status === 'busy');
    }

    getInactiveTeams() {
        return this.teams.filter(team => team.status === 'inactive');
    }

    getTeamStatistics() {
        const teams = this.teams;
        
        return {
            total: teams.length,
            available: teams.filter(team => team.status === 'active').length,
            busy: teams.filter(team => team.status === 'busy').length,
            inactive: teams.filter(team => team.status === 'inactive').length
        };
    }

    // New method to show add team modal
    async showAddTeamModal() {
        const modalHTML = `
            <div id="add-team-modal" class="modal" style="display: flex;">
                <div class="modal-content">
                    <div class="modal-header">
                        <h3>Create New Response Team</h3>
                        <span class="close-modal">&times;</span>
                    </div>
                    <div class="modal-body">
                        <form id="add-team-form" class="team-form">
                            <div class="form-group">
                                <label for="team-name">Team Name *</label>
                                <input type="text" id="team-name" class="form-control" required 
                                       placeholder="Enter team name (e.g., Rapid Response Unit A)">
                            </div>
                            
                            <div class="form-group">
                                <label for="team-vehicle">Assigned Vehicle</label>
                                <input type="text" id="team-vehicle" class="form-control" 
                                       placeholder="Enter vehicle details (e.g., Patrol Vehicle 101)">
                            </div>
                            
                            <div class="form-group">
                                <label for="team-status">Initial Status</label>
                                <select id="team-status" class="form-control" required>
                                    <option value="active" selected>Active</option>
                                    <option value="inactive">Inactive</option>
                                </select>
                            </div>
                            
                            <div class="form-group">
                                <label>Team Members (JSON Format)</label>
                                <textarea id="team-members" class="form-control" rows="4" 
                                          placeholder='Enter team members as JSON array: ["Officer John", "Officer Sarah"]'></textarea>
                                <small class="form-help">Enter team members as a JSON array. Leave empty for no members.</small>
                            </div>
                            
                            <div class="form-actions">
                                <button type="submit" class="btn btn-primary">
                                    <i class="fas fa-plus"></i> Create Team
                                </button>
                                <button type="button" class="btn btn-outline" onclick="AuthoritiesUI.hideModal('add-team-modal')">
                                    Cancel
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            </div>
        `;

        // Remove existing modal if any
        const existingModal = document.getElementById('add-team-modal');
        if (existingModal) existingModal.remove();

        // Add modal to page
        document.body.insertAdjacentHTML('beforeend', modalHTML);

        // Setup event listeners
        this.setupAddTeamModal();
    }

    setupAddTeamModal() {
        const modal = document.getElementById('add-team-modal');
        const closeBtn = modal.querySelector('.close-modal');
        const form = document.getElementById('add-team-form');

        // Close modal
        closeBtn.addEventListener('click', () => AuthoritiesUI.hideModal('add-team-modal'));
        modal.addEventListener('click', (e) => {
            if (e.target === modal) AuthoritiesUI.hideModal('add-team-modal');
        });

        // Form submission
        form.addEventListener('submit', async (e) => {
            e.preventDefault();
            await this.handleAddTeamFormSubmit();
        });
    }

    async handleAddTeamFormSubmit() {
        const form = document.getElementById('add-team-form');
        if (!form) return;

        const formData = {
            name: document.getElementById('team-name').value.trim(),
            vehicle_assigned: document.getElementById('team-vehicle').value.trim(),
            status: document.getElementById('team-status').value
        };

        // Validate required fields
        if (!formData.name) {
            AuthoritiesUI.showNotification('Team name is required', 'error');
            return;
        }

        // Parse team members if provided
        const membersInput = document.getElementById('team-members').value.trim();
        if (membersInput) {
            try {
                formData.team_members = JSON.parse(membersInput);
                if (!Array.isArray(formData.team_members)) {
                    throw new Error('Team members must be a JSON array');
                }
            } catch (error) {
                AuthoritiesUI.showNotification('Invalid team members format. Please use valid JSON array.', 'error');
                return;
            }
        } else {
            formData.team_members = [];
        }

        try {
            const submitBtn = form.querySelector('button[type="submit"]');
            AuthoritiesUI.setLoading(submitBtn, true);

            const newTeam = await this.createTeam(formData);
            
            if (newTeam) {
                AuthoritiesUI.hideModal('add-team-modal');
                // Refresh teams list
                if (window.authoritiesPortal) {
                    await authoritiesPortal.loadTeamsView();
                }
            }

            AuthoritiesUI.setLoading(submitBtn, false);
            
        } catch (error) {
            console.error('Error creating team:', error);
            AuthoritiesUI.showNotification('Failed to create team', 'error');
        }
    }
}