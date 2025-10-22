// incident-details-modal.js - UPDATED WITH AUTHORITY ASSIGNMENTS
class IncidentDetailsModal {
    constructor() {
        this.modal = null;
        this.currentIncident = null;
    }

    // Initialize modal
    init() {
        this.createModal();
        this.setupEventListeners();
    }

    // Create modal structure
    createModal() {
        this.modal = document.createElement('div');
        this.modal.className = 'incident-details-modal';
        this.modal.style.cssText = `
            display: none;
            position: fixed;
            top: 0;
            left: 0;
            width: 100%;
            height: 100%;
            background: rgba(0, 0, 0, 0.7);
            z-index: 4000;
            align-items: center;
            justify-content: center;
            padding: 20px;
        `;

        this.modal.innerHTML = `
            <div class="modal-content" style="
                background: white;
                border-radius: 12px;
                width: 100%;
                max-width: 900px;
                max-height: 90vh;
                overflow-y: auto;
                box-shadow: 0 20px 60px rgba(0,0,0,0.3);
            ">
                <div class="modal-header" style="
                    padding: 24px;
                    border-bottom: 1px solid #e2e8f0;
                    display: flex;
                    justify-content: space-between;
                    align-items: center;
                    position: sticky;
                    top: 0;
                    background: white;
                    z-index: 10;
                    border-radius: 12px 12px 0 0;
                ">
                    <h2 style="margin: 0; color: #1e293b;">Incident Details</h2>
                    <button class="close-modal" style="
                        background: none;
                        border: none;
                        font-size: 24px;
                        cursor: pointer;
                        color: #64748b;
                        padding: 8px;
                        border-radius: 6px;
                    ">&times;</button>
                </div>
                
                <div class="modal-body" style="padding: 24px;">
                    <!-- Incident Summary -->
                    <div id="incident-summary-section" class="section">
                        <h3 style="color: #1e293b; margin-bottom: 16px;">Incident Summary</h3>
                        <div id="incident-basic-info"></div>
                    </div>

                    <!-- Assigned Authorities Section -->
                    <div id="authorities-section" class="section" style="margin-top: 24px; display: none;">
                        <h3 style="color: #1e293b; margin-bottom: 16px;">
                            <i class="fas fa-shield-alt"></i> Assigned Authorities
                        </h3>
                        <div id="assigned-authorities-list"></div>
                    </div>

                    <!-- Incident Details -->
                    <div id="incident-details-section" class="section" style="margin-top: 24px;">
                        <h3 style="color: #1e293b; margin-bottom: 16px;">Detailed Information</h3>
                        <div id="incident-detailed-info"></div>
                    </div>

                    <!-- Add More Details Form -->
                    <div id="add-details-section" class="section" style="margin-top: 24px;">
                        <h3 style="color: #1e293b; margin-bottom: 16px;">Add More Information</h3>
                        <form id="add-details-form">
                            <div class="form-group">
                                <label>Additional Notes</label>
                                <textarea id="additional-notes" class="form-control" 
                                          placeholder="Add any additional information about the incident..." 
                                          rows="3"></textarea>
                            </div>
                            
                            <div class="form-group">
                                <label>Evidence Description</label>
                                <textarea id="evidence-description" class="form-control" 
                                          placeholder="Describe any evidence or proof..." 
                                          rows="2"></textarea>
                            </div>
                            
                            <div class="form-group">
                                <label>Contact Preference</label>
                                <select id="contact-preference" class="form-control">
                                    <option value="email">Email</option>
                                    <option value="phone">Phone</option>
                                    <option value="sms">SMS</option>
                                    <option value="none">No Contact</option>
                                </select>
                            </div>

                            <button type="submit" class="btn btn-primary">
                                <i class="fas fa-plus"></i> Add Details
                            </button>
                        </form>
                    </div>

                    <!-- Follow-up Section -->
                    <div id="follow-up-section" class="section" style="margin-top: 24px;">
                        <h3 style="color: #1e293b; margin-bottom: 16px;">Case Follow-up</h3>
                        <form id="follow-up-form">
                            <div class="form-group">
                                <label class="checkbox-label">
                                    <input type="checkbox" id="authority-contacted">
                                    <span class="checkmark"></span>
                                    Authorities have contacted me about this case
                                </label>
                            </div>
                            
                            <div id="authority-notes-group" style="display: none; margin-left: 24px;">
                                <label>Authority Contact Notes</label>
                                <textarea id="authority-notes" class="form-control" 
                                          placeholder="Which authority contacted you? What did they say?" 
                                          rows="2"></textarea>
                            </div>

                            <div class="form-group">
                                <label class="checkbox-label">
                                    <input type="checkbox" id="case-resolved">
                                    <span class="checkmark"></span>
                                    This case has been resolved
                                </label>
                            </div>

                            <div id="resolution-notes-group" style="display: none; margin-left: 24px;">
                                <label>Resolution Details</label>
                                <textarea id="resolution-notes" class="form-control" 
                                          placeholder="How was the case resolved?" 
                                          rows="2"></textarea>
                            </div>

                            <div class="form-group">
                                <label>Follow-up Preference</label>
                                <select id="followup-preference" class="form-control">
                                    <option value="case_updates">Notify me of all case updates</option>
                                    <option value="daily">Daily updates</option>
                                    <option value="weekly">Weekly updates</option>
                                    <option value="none">No follow-up needed</option>
                                </select>
                            </div>

                            <button type="submit" class="btn btn-accent">
                                <i class="fas fa-save"></i> Save Follow-up Information
                            </button>
                        </form>
                    </div>

                    <!-- Follow-up History -->
                    <div id="follow-up-history" class="section" style="margin-top: 24px;">
                        <h3 style="color: #1e293b; margin-bottom: 16px;">Follow-up History</h3>
                        <div id="follow-up-timeline"></div>
                    </div>
                </div>
            </div>
        `;

        document.body.appendChild(this.modal);
    }

    // Setup event listeners
    setupEventListeners() {
        // Close modal
        this.modal.querySelector('.close-modal').addEventListener('click', () => {
            this.hide();
        });

        // Close when clicking outside
        this.modal.addEventListener('click', (e) => {
            if (e.target === this.modal) {
                this.hide();
            }
        });

        // Toggle authority notes
        const authorityContacted = document.getElementById('authority-contacted');
        if (authorityContacted) {
            authorityContacted.addEventListener('change', (e) => {
                const notesGroup = document.getElementById('authority-notes-group');
                if (notesGroup) {
                    notesGroup.style.display = e.target.checked ? 'block' : 'none';
                }
            });
        }

        // Toggle resolution notes
        const caseResolved = document.getElementById('case-resolved');
        if (caseResolved) {
            caseResolved.addEventListener('change', (e) => {
                const notesGroup = document.getElementById('resolution-notes-group');
                if (notesGroup) {
                    notesGroup.style.display = e.target.checked ? 'block' : 'none';
                }
            });
        }

        // Add details form
        const addDetailsForm = document.getElementById('add-details-form');
        if (addDetailsForm) {
            addDetailsForm.addEventListener('submit', (e) => {
                e.preventDefault();
                this.handleAddDetails();
            });
        }

        // Follow-up form
        const followUpForm = document.getElementById('follow-up-form');
        if (followUpForm) {
            followUpForm.addEventListener('submit', (e) => {
                e.preventDefault();
                this.handleFollowUp();
            });
        }
    }

    // Show modal with incident data - FIXED VERSION
    async show(incident) {
        console.log('🎯 IncidentDetailsModal.show() called with:', incident);
        
        if (!this.modal) {
            console.error('❌ Modal element not initialized');
            this.init(); // Try to initialize if not done
        }
        
        if (!incident || !incident.id) {
            console.error('❌ Invalid incident data provided');
            notificationManager.error('Invalid incident data');
            return;
        }
        
        this.currentIncident = incident;
        console.log('📥 Loading incident data for ID:', incident.id);
        
        try {
            await this.loadIncidentData(incident.id);
            
            console.log('🔄 Showing modal...');
            this.modal.style.display = 'flex';
            document.body.style.overflow = 'hidden';
            console.log('✅ Modal should now be visible');
        } catch (error) {
            console.error('❌ Error loading incident data:', error);
            notificationManager.error('Failed to load incident details');
        }
    }

    // Hide modal
    hide() {
        this.modal.style.display = 'none';
        document.body.style.overflow = 'auto';
        this.currentIncident = null;
    }

    // Load incident data with authority assignments
    async loadIncidentData(incidentId) {
        try {
            // Load full incident data with all details and authority assignments
            const { data: incident, error } = await supabase
                .from('incidents')
                .select(`
                    *,
                    crime_categories (*),
                    incident_details (
                        id,
                        incident_id,
                        additional_notes,
                        evidence_description,
                        contact_preference
                    ),
                    incident_follow_ups (*)
                `)
                .eq('id', incidentId)
                .single();

            if (error) throw error;

            // Load assigned authorities
            const authoritiesResult = await incidentManager.getAssignedAuthorities(incidentId);
            
            this.populateIncidentData(incident, authoritiesResult.assignments || []);

        } catch (error) {
            console.error('Error loading incident data:', error);
            notificationManager.error('Failed to load incident details');
        }
    }

    // Populate incident data with authority assignments
    populateIncidentData(incident, assignedAuthorities) {
        const user = authManager.getCurrentUser();
        const isOwner = user && incident.user_id === user.id;
        
        console.log('📋 Populating incident data:', incident.id);
        console.log('👤 User is owner:', isOwner);
        console.log('🚓 Assigned authorities:', assignedAuthorities);

        // Show/hide sections based on ownership
        const addDetailsSection = document.getElementById('add-details-section');
        const followUpSection = document.getElementById('follow-up-section');
        const authoritiesSection = document.getElementById('authorities-section');
        
        if (addDetailsSection) {
            addDetailsSection.style.display = isOwner ? 'block' : 'none';
        }
        
        if (followUpSection) {
            followUpSection.style.display = isOwner ? 'block' : 'none';
        }

        // Show authorities section if there are assignments
        if (authoritiesSection && assignedAuthorities.length > 0) {
            authoritiesSection.style.display = 'block';
            this.populateAssignedAuthorities(assignedAuthorities);
        } else if (authoritiesSection) {
            authoritiesSection.style.display = 'none';
        }

        // Populate content
        const basicInfo = document.getElementById('incident-basic-info');
        if (basicInfo) {
            basicInfo.innerHTML = this.createBasicInfoHTML(incident, assignedAuthorities);
        }
        
        const detailedInfo = document.getElementById('incident-detailed-info');
        if (detailedInfo) {
            detailedInfo.innerHTML = this.createDetailedInfoHTML(incident);
        }
        
        const followUpTimeline = document.getElementById('follow-up-timeline');
        if (followUpTimeline) {
            followUpTimeline.innerHTML = this.createFollowUpTimelineHTML(incident);
        }

        // Safe pre-filling with error handling
        try {
            if (typeof this.prefillDetailsForm === 'function') {
                this.prefillDetailsForm(incident.incident_details?.[0]);
            } else {
                console.warn('⚠️ prefillDetailsForm method not available');
            }
        } catch (error) {
            console.error('Error in prefillDetailsForm:', error);
        }
    }

    // Populate assigned authorities list
    populateAssignedAuthorities(assignments) {
        const authoritiesList = document.getElementById('assigned-authorities-list');
        if (!authoritiesList) return;

        if (assignments.length === 0) {
            authoritiesList.innerHTML = `
                <div style="text-align: center; padding: 2rem; color: #64748b;">
                    <i class="fas fa-shield-alt" style="font-size: 3rem; margin-bottom: 1rem; opacity: 0.5;"></i>
                    <p>No authorities assigned yet</p>
                </div>
            `;
            return;
        }

        authoritiesList.innerHTML = assignments.map(assignment => {
            const authority = assignment.authority_jurisdictions;
            const status = assignment.status;
            const distance = assignment.distance_km;
            
            return `
                <div class="authority-card" style="
                    border: 1px solid #e2e8f0;
                    border-radius: 8px;
                    padding: 16px;
                    margin-bottom: 12px;
                    background: #f8fafc;
                ">
                    <div style="display: flex; justify-content: between; align-items: start; margin-bottom: 8px;">
                        <div style="flex: 1;">
                            <div style="font-weight: 600; color: #1e293b; font-size: 1.1rem;">
                                ${authority.authority_name}
                            </div>
                            <div style="color: #64748b; font-size: 0.9rem;">
                                ${authority.department}
                            </div>
                        </div>
                        <div style="text-align: right;">
                            <span class="authority-status status-${status}" style="
                                padding: 4px 8px;
                                border-radius: 12px;
                                font-size: 0.8rem;
                                font-weight: 500;
                                text-transform: capitalize;
                            ">
                                ${this.getAssignmentStatusDisplay(status)}
                            </span>
                        </div>
                    </div>
                    
                    <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 12px; font-size: 0.9rem;">
                        <div>
                            <strong>Distance:</strong> ${distance} km away
                        </div>
                        <div>
                            <strong>Contact:</strong> ${authority.contact_number}
                        </div>
                        <div style="grid-column: 1 / -1;">
                            <strong>Address:</strong> ${authority.station_address || 'Not specified'}
                        </div>
                    </div>
                    
                    ${assignment.notes ? `
                        <div style="margin-top: 8px; padding: 8px; background: white; border-radius: 4px; border-left: 3px solid #3b82f6;">
                            <strong>Notes:</strong> ${assignment.notes}
                        </div>
                    ` : ''}
                    
                    ${assignment.assigned_at ? `
                        <div style="margin-top: 8px; color: #64748b; font-size: 0.8rem;">
                            Assigned: ${this.formatIncidentTime(assignment.assigned_at)}
                        </div>
                    ` : ''}
                </div>
            `;
        }).join('');
    }

    // Create basic info HTML with authority info
    createBasicInfoHTML(incident, assignedAuthorities) {
        const category = incident.crime_categories;
        const details = incident.incident_details?.[0] || {};
        const user = authManager.getCurrentUser();
        const isOwner = user && incident.user_id === user.id;

        const assignedCount = assignedAuthorities.length;
        const acceptedCount = assignedAuthorities.filter(a => a.status === 'accepted').length;

        return `
            <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 16px;">
                <div>
                    <strong>Title:</strong> ${incident.title}
                </div>
                <div>
                    <strong>Category:</strong> ${category?.name || 'Unknown'}
                </div>
                <div>
                    <strong>Status:</strong> 
                    <span class="incident-status status-${incident.status}">
                        ${this.getStatusDisplay(incident.status)}
                    </span>
                </div>
                <div>
                    <strong>Priority:</strong> 
                    <span class="incident-priority priority-${incident.priority}">
                        ${this.getPriorityDisplay(incident.priority)}
                    </span>
                </div>
                <div>
                    <strong>Reported:</strong> ${this.formatIncidentTime(incident.created_at)}
                </div>
                <div>
                    <strong>Occurred:</strong> ${this.formatIncidentTime(incident.occurred_at)}
                </div>
                
                ${assignedCount > 0 ? `
                    <div style="grid-column: 1 / -1; background: #f0f9ff; padding: 12px; border-radius: 6px; border-left: 4px solid #3b82f6;">
                        <div style="display: flex; align-items: center; gap: 8px;">
                            <i class="fas fa-shield-alt" style="color: #3b82f6;"></i>
                            <div>
                                <strong>Assigned to ${assignedCount} authorities</strong>
                                ${acceptedCount > 0 ? ` • ${acceptedCount} accepted assignment` : ''}
                            </div>
                        </div>
                    </div>
                ` : ''}
                
                ${isOwner ? `
                    <div style="grid-column: 1 / -1; background: #ecfdf5; padding: 8px; border-radius: 6px; border-left: 4px solid #10b981;">
                        <strong>👤 You reported this incident</strong> - You can add details and follow up
                    </div>
                ` : ''}
                
                ${incident.address ? `
                    <div style="grid-column: 1 / -1;">
                        <strong>Address:</strong> ${incident.address}
                    </div>
                ` : ''}
                
                <div style="grid-column: 1 / -1;">
                    <strong>Description:</strong> ${incident.description}
                </div>
            </div>
        `;
    }

    // Create detailed info HTML
    createDetailedInfoHTML(incident) {
        const details = incident.incident_details?.[0] || {};

        // Check if any details exist
        const hasDetails = details.additional_notes || details.evidence_description;

        if (!hasDetails) {
            return '<p style="color: #64748b; text-align: center;">No additional details added yet.</p>';
        }

        return `
            <div style="display: grid; gap: 12px;">
                ${details.additional_notes ? `
                    <div>
                        <strong>Additional Notes:</strong> ${details.additional_notes}
                    </div>
                ` : ''}
                ${details.evidence_description ? `
                    <div>
                        <strong>Evidence:</strong> ${details.evidence_description}
                    </div>
                ` : ''}
                ${details.contact_preference ? `
                    <div>
                        <strong>Contact Preference:</strong> ${this.getContactPreferenceDisplay(details.contact_preference)}
                    </div>
                ` : ''}
            </div>
        `;
    }

    // Handle add details
    async handleAddDetails() {
        const user = authManager.getCurrentUser();
        if (!user) {
            notificationManager.error('Please login to add details');
            return;
        }

        // Verify the user owns this incident
        if (this.currentIncident.user_id !== user.id) {
            notificationManager.error('Only the incident reporter can add additional information');
            return;
        }

        const additionalNotes = document.getElementById('additional-notes')?.value || '';
        const evidenceDescription = document.getElementById('evidence-description')?.value || '';

        // Validate that at least one field has data
        if (!additionalNotes.trim() && !evidenceDescription.trim()) {
            notificationManager.error('Please provide at least one piece of additional information');
            return;
        }

        const loadingNotification = notificationManager.showLoading('Saving additional information...');

        try {
            console.log('🔄 Adding details for incident:', this.currentIncident.id);

            // First, check if details already exist for this incident
            const { data: existingDetails, error: checkError } = await supabase
                .from('incident_details')
                .select('id')
                .eq('incident_id', this.currentIncident.id);

            if (checkError) {
                console.error('Error checking existing details:', checkError);
            }

            let result;
            const currentTime = new Date().toISOString();
            
            // Prepare data using ONLY columns that exist in your table
            const detailsData = {
                incident_id: this.currentIncident.id,
                additional_notes: additionalNotes,
                evidence_description: evidenceDescription
            };

            if (existingDetails && existingDetails.length > 0) {
                // Update existing record
                console.log('📝 Updating existing incident details');
                result = await supabase
                    .from('incident_details')
                    .update({
                        additional_notes: additionalNotes,
                        evidence_description: evidenceDescription
                    })
                    .eq('incident_id', this.currentIncident.id);
            } else {
                // Insert new record
                console.log('🆕 Creating new incident details');
                result = await supabase
                    .from('incident_details')
                    .insert([{
                        incident_id: this.currentIncident.id,
                        additional_notes: additionalNotes,
                        evidence_description: evidenceDescription,
                        created_at: currentTime,
                        witness_count: 0,
                        contact_preference: 'email'
                    }]);
            }

            if (result.error) {
                console.error('❌ Database error:', result.error);
                throw result.error;
            }

            console.log('✅ Additional information saved successfully');
            notificationManager.success('Additional information added successfully');
            
            // Clear form
            const form = document.getElementById('add-details-form');
            if (form) form.reset();
            
            // Reload incident data to show the new information
            await this.loadIncidentData(this.currentIncident.id);
            
        } catch (error) {
            console.error('❌ Error adding details:', error);
            
            let errorMessage = 'Failed to add additional information';
            if (error.message) {
                errorMessage += `: ${error.message}`;
            }
            
            notificationManager.error(errorMessage);
        } finally {
            notificationManager.removeNotification(loadingNotification);
        }
    }

    // Handle follow-up submission
    async handleFollowUp() {
        const user = authManager.getCurrentUser();
        if (!user) {
            notificationManager.error('Please login to update follow-up information');
            return;
        }

        const authorityContacted = document.getElementById('authority-contacted')?.checked || false;
        const authorityNotes = document.getElementById('authority-notes')?.value || '';
        const caseResolved = document.getElementById('case-resolved')?.checked || false;
        const resolutionNotes = document.getElementById('resolution-notes')?.value || '';
        const followupPreference = document.getElementById('followup-preference')?.value || 'case_updates';

        try {
            // Create follow-up record
            const { error } = await supabase
                .from('incident_follow_ups')
                .insert([{
                    incident_id: this.currentIncident.id,
                    user_id: user.id,
                    follow_up_type: 'user_followup_preference',
                    authority_contacted: authorityContacted,
                    authority_notes: authorityNotes,
                    is_resolved: caseResolved,
                    resolution_notes: resolutionNotes,
                    wants_followup: followupPreference !== 'none',
                    followup_preference: followupPreference
                }]);

            if (error) throw error;

            // Update incident status if resolved
            if (caseResolved) {
                await supabase
                    .from('incidents')
                    .update({ 
                        status: 'resolved',
                        updated_at: new Date().toISOString()
                    })
                    .eq('id', this.currentIncident.id);
            }

            notificationManager.success('Follow-up information saved successfully');
            
            // Clear form
            const followUpForm = document.getElementById('follow-up-form');
            if (followUpForm) followUpForm.reset();
            
            // Reload incident data
            await this.loadIncidentData(this.currentIncident.id);
        } catch (error) {
            console.error('Error saving follow-up:', error);
            notificationManager.error('Failed to save follow-up information');
        }
    }

    // Create follow-up timeline HTML
    createFollowUpTimelineHTML(incident) {
        const followUps = incident.incident_follow_ups || [];

        if (followUps.length === 0) {
            return '<p style="color: #64748b; text-align: center;">No follow-up history yet.</p>';
        }

        return followUps.map(followUp => `
            <div style="
                border-left: 3px solid #3b82f6;
                padding: 12px 0 12px 16px;
                margin-left: 8px;
                position: relative;
            ">
                <div style="
                    position: absolute;
                    left: -8px;
                    top: 16px;
                    width: 14px;
                    height: 14px;
                    border-radius: 50%;
                    background: #3b82f6;
                "></div>
                <div style="font-weight: 600; color: #1e293b;">
                    ${this.getFollowUpTypeDisplay(followUp.follow_up_type)}
                </div>
                <div style="color: #64748b; font-size: 0.9rem; margin-bottom: 8px;">
                    ${this.formatIncidentTime(followUp.created_at)}
                </div>
                ${followUp.authority_contacted ? `
                    <div style="color: #059669; margin: 4px 0;">
                        <i class="fas fa-check-circle"></i> Authorities contacted
                    </div>
                ` : ''}
                ${followUp.authority_notes ? `
                    <div style="margin: 4px 0;">
                        <strong>Authority notes:</strong> ${followUp.authority_notes}
                    </div>
                ` : ''}
                ${followUp.is_resolved ? `
                    <div style="color: #059669; margin: 4px 0;">
                        <i class="fas fa-check-circle"></i> Case resolved
                    </div>
                ` : ''}
                ${followUp.resolution_notes ? `
                    <div style="margin: 4px 0;">
                        <strong>Resolution:</strong> ${followUp.resolution_notes}
                    </div>
                ` : ''}
                ${followUp.followup_preference ? `
                    <div style="margin: 4px 0;">
                        <strong>Follow-up preference:</strong> ${this.getFollowUpPreferenceDisplay(followUp.followup_preference)}
                    </div>
                ` : ''}
            </div>
        `).join('');
    }

    // NEW: Get assignment status display
    getAssignmentStatusDisplay(status) {
        const statuses = {
            'assigned': 'Assigned',
            'accepted': 'Accepted',
            'dispatched': 'Dispatched', 
            'completed': 'Completed'
        };
        return statuses[status] || status;
    }

    // Helper methods
    getFollowUpTypeDisplay(type) {
        const types = {
            'authority_contact': 'Authority Contact',
            'progress_update': 'Progress Update',
            'resolution': 'Case Resolution',
            'user_followup_preference': 'User Follow-up Preference'
        };
        return types[type] || type;
    }

    getFollowUpPreferenceDisplay(preference) {
        const preferences = {
            'daily': 'Daily updates',
            'weekly': 'Weekly updates',
            'case_updates': 'All case updates',
            'none': 'No follow-up'
        };
        return preferences[preference] || preference;
    }

    getPriorityDisplay(priority) {
        const priorities = {
            low: 'Low',
            medium: 'Medium',
            high: 'High',
            emergency: 'Emergency'
        };
        return priorities[priority] || priority;
    }

    getStatusDisplay(status) {
        const statuses = {
            reported: 'Reported',
            pending: 'Pending Review',
            investigating: 'Under Investigation',
            in_progress: 'In Progress',
            resolved: 'Resolved',
            closed: 'Closed'
        };
        return statuses[status] || status;
    }

    getContactPreferenceDisplay(preference) {
        const preferences = {
            'email': 'Email',
            'phone': 'Phone',
            'sms': 'SMS',
            'none': 'No Contact'
        };
        return preferences[preference] || preference;
    }

    formatIncidentTime(timestamp) {
        const date = new Date(timestamp);
        return date.toLocaleString('en-US', {
            year: 'numeric',
            month: 'short',
            day: 'numeric',
            hour: '2-digit',
            minute: '2-digit'
        });
    }

    // Safe pre-filling method
    prefillDetailsForm(details) {
        if (!details) return;
        
        console.log('📝 Pre-filling form with existing details:', details);
        
        const additionalNotes = document.getElementById('additional-notes');
        const evidenceDescription = document.getElementById('evidence-description');
        
        if (additionalNotes && details.additional_notes) {
            additionalNotes.value = details.additional_notes;
            console.log('✅ Pre-filled additional notes');
        }
        
        if (evidenceDescription && details.evidence_description) {
            evidenceDescription.value = details.evidence_description;
            console.log('✅ Pre-filled evidence description');
        }
    }
}

// Create global instance
const incidentDetailsModal = new IncidentDetailsModal();