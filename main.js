// main.js - Main Application Controller (FIXED VERSION WITH PAGINATION & COORDINATE FIXES)
class SafeCommunityApp {
    constructor() {
        this.isInitialized = false;
        this.currentView = 'map';
        this.offlineMode = false;
        this.crimeCategories = [];
        this.cachedIncidents = null;
        
        // Pagination variables - FIXED: Initialize as empty arrays
        this.currentPage = 1;
        this.incidentsPerPage = 4;
        this.filteredIncidents = []; // Initialize as empty array
        
        // Case Follow-up Pagination - FIXED: Initialize arrays properly
        this.casesCurrentPage = 1;
        this.casesPerPage = 3;
        this.filteredUserIncidents = []; // Initialize as empty array
        this.cachedUserIncidents = null;
        
        // Bind methods to maintain 'this' context
        this.handleAuthStateChange = this.handleAuthStateChange.bind(this);
        this.handleOnlineStatus = this.handleOnlineStatus.bind(this);
        this.handleRecordingComplete = this.handleRecordingComplete.bind(this);
        this.handleLogin = this.handleLogin.bind(this);
        this.handleRegister = this.handleRegister.bind(this);
        this.handleLogout = this.handleLogout.bind(this);
        this.handleIncidentReport = this.handleIncidentReport.bind(this);
        this.handlePanicButton = this.handlePanicButton.bind(this);
        this.handleNextPage = this.handleNextPage.bind(this);
        this.handlePrevPage = this.handlePrevPage.bind(this);
        this.handlePageInput = this.handlePageInput.bind(this);
        
        // ADD THESE NEW BINDINGS:
        this.handleCasesNextPage = this.handleCasesNextPage.bind(this);
        this.handleCasesPrevPage = this.handleCasesPrevPage.bind(this);
        this.handleCasesPageInput = this.handleCasesPageInput.bind(this);
    }

    // Initialize the application with better error handling
    async initialize() {
        if (this.isInitialized) return;

        console.log('Initializing SafeCommunity App...');

        try {
            // Check online status
            this.offlineMode = !navigator.onLine;
            this.setupOnlineStatusListener();

            // Initialize managers with error handling
            await this.initializeManagers();

            // Setup event listeners
            this.setupEventListeners();
            
            // Initialize UI components
            this.initializeUI();
            
            // Load initial data
            await this.loadInitialData();
            
            // Get location after a short delay to ensure map is ready
            setTimeout(() => {
                this.getCurrentLocation();
            }, 1500);

            this.isInitialized = true;
            console.log('✅ SafeCommunity App initialized successfully');

            // Show welcome message
            notificationManager.info('Welcome to SafeCommunity!');

        } catch (error) {
            console.error('❌ Failed to initialize app:', error);
            notificationManager.error('Failed to initialize application. Please refresh the page.');
        }
    }

    // Initialize managers
    async initializeManagers() {
        console.log('Initializing managers...');
        
        // Check authentication
        const isAuthenticated = await authManager.checkAuthStatus();
        console.log('Authentication status:', isAuthenticated);
        
        if (isAuthenticated) {
            const user = authManager.getCurrentUser();
            console.log('User logged in:', user?.email);
            this.updateUIForLoggedInUser(user);
        } else {
            console.log('User not logged in');
            this.updateUIForLoggedOutUser();
        }

        // Initialize crime categories
        await incidentManager.initializeCategories();
        this.crimeCategories = incidentManager.getCrimeCategories();
        this.populateCrimeCategories();

        // Initialize map
        const mapInitialized = mapManager.initializeMap();
        if (!mapInitialized) {
            console.warn('Map initialization failed');
        }

        // Initialize incident details modal
        if (typeof incidentDetailsModal !== 'undefined') {
            incidentDetailsModal.init();
            console.log('Incident details modal initialized');
        }

        // Check recording support
        if (!recordingManager.isRecordingSupported()) {
            console.warn('Audio recording not supported');
            this.disableRecordingFeatures();
        }
    }

    // Populate crime categories dropdown
    populateCrimeCategories() {
        const categorySelect = document.getElementById('crime-category');
        const categoryFilter = document.getElementById('category-filter');
        
        if (categorySelect) {
            categorySelect.innerHTML = '<option value="">Select crime category</option>';
            this.crimeCategories.forEach(category => {
                const option = document.createElement('option');
                option.value = category.id;
                option.textContent = category.name;
                categorySelect.appendChild(option);
            });
        }
        
        if (categoryFilter) {
            categoryFilter.innerHTML = '<option value="">All Categories</option>';
            this.crimeCategories.forEach(category => {
                const option = document.createElement('option');
                option.value = category.id;
                option.textContent = category.name;
                categoryFilter.appendChild(option);
            });
        }
    }

    // Setup event listeners
    setupEventListeners() {
        // Online/offline detection
        window.addEventListener('online', this.handleOnlineStatus);
        window.addEventListener('offline', this.handleOnlineStatus);

        // Recording events
        document.addEventListener('recordingComplete', this.handleRecordingComplete);

        // Setup auth state listener
        authManager.setupAuthListener(this.handleAuthStateChange);
    }

    // Handle auth state changes
    handleAuthStateChange(event, session) {
        console.log('Auth state changed:', event);
        
        if (event === 'SIGNED_IN' && session) {
            this.updateUIForLoggedInUser(session.user);
            notificationManager.success('Signed in successfully!');
        } else if (event === 'SIGNED_OUT') {
            this.updateUIForLoggedOutUser();
            notificationManager.info('Signed out successfully');
        }
    }

    // Initialize UI components
    initializeUI() {
        // Set current datetime in incident form
        const datetimeInput = document.getElementById('datetime');
        if (datetimeInput) {
            const now = new Date();
            now.setMinutes(now.getMinutes() - now.getTimezoneOffset());
            datetimeInput.value = now.toISOString().slice(0, 16);
        }

        // Allow manual editing of auto-detected address
        const addressInput = document.getElementById('address');
        if (addressInput) {
            addressInput.addEventListener('focus', () => {
                // Remove readonly when user wants to edit
                addressInput.readOnly = false;
                addressInput.classList.remove('auto-detected-address');
                addressInput.style.backgroundColor = '';
                addressInput.placeholder = 'Enter specific address or edit auto-detected location...';
            });
            
            addressInput.addEventListener('blur', () => {
                // If user clears the field, show placeholder
                if (!addressInput.value.trim()) {
                    addressInput.placeholder = 'Location name will appear here...';
                }
            });
        }

        // Setup mobile menu
        this.setupMobileMenu();

        // Setup modal handlers
        this.setupModalHandlers();

        // Setup form handlers
        this.setupFormHandlers();

        // Setup button handlers
        this.setupButtonHandlers();

        // Setup filter handlers
        this.setupFilterHandlers();

        // Setup search handler
        this.setupSearchHandler();

        // Setup pagination handlers
        this.setupPaginationHandlers();

        // Setup cleanup
        this.setupCleanup();

        this.setupMoreInfoButton();
        this.setupCaseFollowUp();
    }

    // Setup mobile menu
    setupMobileMenu() {
        const mobileMenuBtn = document.querySelector('.mobile-menu-btn');
        const navLinks = document.querySelector('.nav-links');
        const authButtons = document.querySelector('.auth-buttons');

        if (mobileMenuBtn && navLinks) {
            mobileMenuBtn.addEventListener('click', () => {
                navLinks.classList.toggle('active');
                if (authButtons) {
                    authButtons.classList.toggle('active');
                }
            });
        }

        // Close mobile menu when clicking on links
        const navLinksList = document.querySelectorAll('.nav-link');
        navLinksList.forEach(link => {
            link.addEventListener('click', () => {
                navLinks.classList.remove('active');
                if (authButtons) {
                    authButtons.classList.remove('active');
                }
            });
        });
    }

    // Setup modal handlers
    setupModalHandlers() {
        const authModal = document.getElementById('auth-modal');
        const closeModal = document.querySelector('.close-modal');
        const loginBtn = document.getElementById('login-btn');
        const registerBtn = document.getElementById('register-btn');
        const logoutBtn = document.getElementById('logout-btn');

        // Open modal
        if (loginBtn) {
            loginBtn.addEventListener('click', () => this.openAuthModal('login'));
        }

        if (registerBtn) {
            registerBtn.addEventListener('click', () => this.openAuthModal('register'));
        }

        // Logout
        if (logoutBtn) {
            logoutBtn.addEventListener('click', this.handleLogout);
        }

        // Close modal
        if (closeModal) {
            closeModal.addEventListener('click', () => this.closeAuthModal());
        }

        if (authModal) {
            authModal.addEventListener('click', (e) => {
                if (e.target === authModal) {
                    this.closeAuthModal();
                }
            });
        }

        // Tab switching
        const tabs = document.querySelectorAll('.tab');
        tabs.forEach(tab => {
            tab.addEventListener('click', () => {
                const tabName = tab.getAttribute('data-tab');
                this.switchAuthTab(tabName);
            });
        });
    }

    // Setup form handlers
    setupFormHandlers() {
        // Login form
        const loginForm = document.getElementById('login-form');
        if (loginForm) {
            loginForm.addEventListener('submit', this.handleLogin);
        }

        // Register form
        const registerForm = document.getElementById('register-form');
        if (registerForm) {
            registerForm.addEventListener('submit', this.handleRegister);
        }

        // Incident report form
        const incidentReportForm = document.getElementById('incident-report-form');
        if (incidentReportForm) {
            incidentReportForm.addEventListener('submit', this.handleIncidentReport);
            
            // Character counter for description
            const descriptionInput = document.getElementById('description');
            const charCounter = document.getElementById('desc-char-count');
            if (descriptionInput && charCounter) {
                descriptionInput.addEventListener('input', (e) => {
                    charCounter.textContent = e.target.value.length;
                });
            }
        }
    }

    // Setup button handlers - FIXED VERSION
    setupButtonHandlers() {
        // Hero report button
        const heroReportBtn = document.getElementById('hero-report-btn');
        if (heroReportBtn) {
            heroReportBtn.addEventListener('click', () => {
                const reportSection = document.querySelector('.report-form-section');
                if (reportSection) {
                    reportSection.scrollIntoView({ 
                        behavior: 'smooth' 
                    });
                }
            });
        }

        // Panic button - FIXED: Use bound method
        const panicBtn = document.getElementById('panic-btn');
        if (panicBtn) {
            panicBtn.addEventListener('click', this.handlePanicButton);
        }

        // Refresh button
        const refreshBtn = document.getElementById('refresh-btn');
        if (refreshBtn) {
            refreshBtn.addEventListener('click', () => {
                this.refreshIncidents();
            });
        }

        // Location button
        const locationBtn = document.getElementById('location-btn');
        if (locationBtn) {
            locationBtn.addEventListener('click', () => {
                this.getCurrentLocation();
            });
        }

        // Recording buttons
        const recordBtn = document.getElementById('record-btn');
        const stopRecordBtn = document.getElementById('stop-record-btn');

        if (recordBtn) {
            recordBtn.addEventListener('click', () => {
                this.startRecording();
            });
        }

        if (stopRecordBtn) {
            stopRecordBtn.addEventListener('click', () => {
                this.stopRecording();
            });
        }
    }

    // Setup case follow up
    setupCaseFollowUp() {
        this.loadUserIncidents();
        this.setupCasesPaginationHandlers();
        this.setupCasesSearchHandler();
    }

    // Setup cases pagination handlers
    setupCasesPaginationHandlers() {
        const prevBtn = document.getElementById('cases-prev-btn');
        const nextBtn = document.getElementById('cases-next-btn');
        const pageInput = document.getElementById('cases-page-input');

        if (prevBtn) {
            prevBtn.addEventListener('click', this.handleCasesPrevPage);
        }

        if (nextBtn) {
            nextBtn.addEventListener('click', this.handleCasesNextPage);
        }

        if (pageInput) {
            pageInput.addEventListener('change', this.handleCasesPageInput);
            pageInput.addEventListener('keypress', (e) => {
                if (e.key === 'Enter') {
                    this.handleCasesPageInput(e);
                }
            });
        }
    }

    // Setup cases search handler
    setupCasesSearchHandler() {
        const searchInput = document.getElementById('case-search');
        if (searchInput) {
            searchInput.addEventListener('input', this.debounce((e) => {
                this.searchUserCases(e.target.value);
            }, 300));
        }
    }

    // Cases pagination event handlers
    handleCasesPageInput(e) {
        const pageInput = e.target;
        let pageNumber = parseInt(pageInput.value);
        const totalPages = Math.ceil(this.filteredUserIncidents.length / this.casesPerPage);

        // Validate input
        if (isNaN(pageNumber) || pageNumber < 1) {
            pageNumber = 1;
        } else if (pageNumber > totalPages) {
            pageNumber = totalPages;
        }

        // Update page if different from current
        if (pageNumber !== this.casesCurrentPage) {
            this.casesCurrentPage = pageNumber;
            this.displayUserCasesForCurrentPage();
            this.updateCasesPaginationControls();
            
            // Scroll to top of cases list
            const casesList = document.getElementById('user-incidents-list');
            if (casesList) {
                casesList.scrollIntoView({ behavior: 'smooth', block: 'start' });
            }
        } else {
            // Reset input to current page if no change
            pageInput.value = this.casesCurrentPage;
        }
    }

    handleCasesNextPage() {
        const totalPages = Math.ceil(this.filteredUserIncidents.length / this.casesPerPage);
        if (this.casesCurrentPage < totalPages) {
            this.casesCurrentPage++;
            this.displayUserCasesForCurrentPage();
            this.updateCasesPaginationControls();
            
            // Scroll to top of cases list
            const casesList = document.getElementById('user-incidents-list');
            if (casesList) {
                casesList.scrollIntoView({ behavior: 'smooth', block: 'start' });
            }
        }
    }

    handleCasesPrevPage() {
        if (this.casesCurrentPage > 1) {
            this.casesCurrentPage--;
            this.displayUserCasesForCurrentPage();
            this.updateCasesPaginationControls();
            
            // Scroll to top of cases list
            const casesList = document.getElementById('user-incidents-list');
            if (casesList) {
                casesList.scrollIntoView({ behavior: 'smooth', block: 'start' });
            }
        }
    }

    // Display user cases for current page
    displayUserCasesForCurrentPage() {
        const startIndex = (this.casesCurrentPage - 1) * this.casesPerPage;
        const endIndex = startIndex + this.casesPerPage;
        const pageCases = this.filteredUserIncidents.slice(startIndex, endIndex);
        
        this.updateUserIncidentsList(pageCases);
    }

    // Update user incidents list display
    updateUserIncidentsList(cases) {
        const userIncidentsList = document.getElementById('user-incidents-list');
        if (!userIncidentsList) return;
        
        if (!cases || cases.length === 0) {
            userIncidentsList.innerHTML = `
                <div class="no-incidents">
                    <i class="fas fa-search"></i>
                    <p>No cases found</p>
                    ${this.filteredUserIncidents.length === 0 ? `
                        <button class="btn btn-primary" onclick="document.querySelector('#report-section').scrollIntoView({behavior: 'smooth'})">
                            Report First Incident
                        </button>
                    ` : `
                        <button class="btn btn-outline" onclick="safeCommunityApp.clearCasesSearch()">
                            Clear Search
                        </button>
                    `}
                </div>
            `;
            return;
        }
        
        userIncidentsList.innerHTML = '';
        
        cases.forEach(incident => {
            const incidentItem = this.createUserIncidentItem(incident);
            userIncidentsList.appendChild(incidentItem);
        });
    }

    // Update cases pagination controls
    updateCasesPaginationControls() {
        const prevBtn = document.getElementById('cases-prev-btn');
        const nextBtn = document.getElementById('cases-next-btn');
        const pageInput = document.getElementById('cases-page-input');
        const totalPagesSpan = document.getElementById('cases-total-pages');

        const totalPages = Math.ceil(this.filteredUserIncidents.length / this.casesPerPage);
        
        if (pageInput) {
            pageInput.value = this.casesCurrentPage;
            pageInput.max = totalPages || 1;
        }
        
        if (totalPagesSpan) {
            totalPagesSpan.textContent = totalPages || 1;
        }
        
        if (prevBtn) {
            prevBtn.disabled = this.casesCurrentPage === 1;
            prevBtn.title = this.casesCurrentPage === 1 ? 'You are on the first page' : `Go to page ${this.casesCurrentPage - 1}`;
        }
        
        if (nextBtn) {
            nextBtn.disabled = this.casesCurrentPage === totalPages || totalPages === 0;
            nextBtn.title = this.casesCurrentPage === totalPages ? 'You are on the last page' : `Go to page ${this.casesCurrentPage + 1}`;
        }

        // Update page input title
        if (pageInput) {
            pageInput.title = `Enter page number (1-${totalPages})`;
        }
    }

    // Search user cases
    async searchUserCases(query) {
        if (!query.trim()) {
            // If search is empty, show all cases
            this.filteredUserIncidents = [...(this.cachedUserIncidents || [])];
            this.casesCurrentPage = 1;
            this.displayUserCasesForCurrentPage();
            this.updateCasesPaginationControls();
            return;
        }

        const loadingNotification = notificationManager.showLoading('Searching your cases...');

        try {
            // Filter cached incidents by search query
            const filtered = this.cachedUserIncidents.filter(incident => {
                const searchText = query.toLowerCase();
                return (
                    incident.title.toLowerCase().includes(searchText) ||
                    incident.description.toLowerCase().includes(searchText) ||
                    (incident.crime_categories?.name || '').toLowerCase().includes(searchText) ||
                    incident.status.toLowerCase().includes(searchText)
                );
            });

            this.filteredUserIncidents = filtered;
            this.casesCurrentPage = 1;
            this.displayUserCasesForCurrentPage();
            this.updateCasesPaginationControls();
            
            if (filtered.length === 0) {
                notificationManager.info('No cases found matching your search');
            } else {
                notificationManager.success(`Found ${filtered.length} cases`);
            }
        } catch (error) {
            console.error('Error searching cases:', error);
            notificationManager.error('Error searching cases');
        } finally {
            notificationManager.removeNotification(loadingNotification);
        }
    }

    // Clear cases search
    clearCasesSearch() {
        const searchInput = document.getElementById('case-search');
        if (searchInput) {
            searchInput.value = '';
        }
        this.filteredUserIncidents = [...(this.cachedUserIncidents || [])];
        this.casesCurrentPage = 1;
        this.displayUserCasesForCurrentPage();
        this.updateCasesPaginationControls();
    }

    // Updated loadUserIncidents with pagination
    async loadUserIncidents(forceRefresh = false) {
        const user = authManager.getCurrentUser();
        const userIncidentsList = document.getElementById('user-incidents-list');
        
        if (!user) {
            userIncidentsList.innerHTML = `
                <div class="no-incidents">
                    <i class="fas fa-lock"></i>
                    <p>Please login to view your reported cases</p>
                    <button class="btn btn-primary" onclick="safeCommunityApp.openAuthModal('login')">
                        Login Now
                    </button>
                </div>
            `;
            return;
        }

        // Use cached data if available and not forcing refresh
        if (!forceRefresh && this.cachedUserIncidents) {
            this.filteredUserIncidents = [...this.cachedUserIncidents];
            this.casesCurrentPage = 1;
            this.displayUserCasesForCurrentPage();
            this.updateCasesPaginationControls();
            return;
        }

        const loadingNotification = notificationManager.showLoading('Loading your cases...');

        try {
            const result = await incidentManager.getUserIncidents(user.id, 100);
            
            if (result.success) {
                this.cachedUserIncidents = result.incidents;
                this.filteredUserIncidents = [...result.incidents];
                this.casesCurrentPage = 1;
                this.displayUserCasesForCurrentPage();
                this.updateCasesPaginationControls();
                
                if (result.incidents.length === 0) {
                    userIncidentsList.innerHTML = `
                        <div class="no-incidents">
                            <i class="fas fa-inbox"></i>
                            <p>You haven't reported any incidents yet</p>
                            <button class="btn btn-primary" onclick="document.querySelector('#report-section').scrollIntoView({behavior: 'smooth'})">
                                Report First Incident
                            </button>
                        </div>
                    `;
                }
            } else {
                userIncidentsList.innerHTML = `
                    <div class="no-incidents">
                        <i class="fas fa-exclamation-triangle"></i>
                        <p>Error loading your cases. Please try again.</p>
                    </div>
                `;
            }
        } catch (error) {
            console.error('Error loading user incidents:', error);
            userIncidentsList.innerHTML = `
                <div class="no-incidents">
                    <i class="fas fa-exclamation-triangle"></i>
                    <p>Error loading your cases. Please try again.</p>
                </div>
            `;
        } finally {
            notificationManager.removeNotification(loadingNotification);
        }
    }

    createUserIncidentItem(incident) {
        const incidentItem = document.createElement('div');
        incidentItem.className = 'incident-item';
        incidentItem.innerHTML = `
            <div class="incident-header">
                <span class="incident-category">${incident.crime_categories?.name || 'Unknown'}</span>
                <span class="incident-time">${this.formatTimeAgo(incident.created_at)}</span>
            </div>
            <div class="incident-title">${incident.title}</div>
            <div class="incident-description">${incident.description}</div>
            
            <div class="incident-meta">
                <span class="incident-status status-${incident.status}">
                    ${incidentManager.getStatusDisplay(incident.status)}
                </span>
                <span class="incident-priority priority-${incident.priority}">
                    ${incidentManager.getPriorityDisplay(incident.priority)}
                </span>
            </div>
            
            <!-- Case Follow Up Form - EXPANDED -->
            <div class="case-followup-form" style="margin-top: 1rem; padding-top: 1rem; border-top: 1px solid var(--border);">
                <h4 style="margin-bottom: 0.5rem;">Case Update</h4>
                <form class="followup-form" data-incident-id="${incident.id}">
                    <div class="form-row">
                        <div class="form-group">
                            <label>Current Status</label>
                            <select class="form-control followup-status" required>
                                <option value="">Select status</option>
                                <option value="no_change">No Change</option>
                                <option value="authority_contacted">Authorities Contacted Me</option>
                                <option value="new_evidence">I Have New Evidence</option>
                                <option value="situation_worsened">Situation Got Worse</option>
                                <option value="situation_improved">Situation Improved</option>
                                <option value="case_resolved">Case Resolved</option>
                            </select>
                        </div>
                        
                        <div class="form-group">
                            <label>Follow-up Preference</label>
                            <select class="form-control followup-preference">
                                <option value="all_updates">All Updates</option>
                                <option value="major_only" selected>Major Updates Only</option>
                                <option value="resolved_only">When Resolved</option>
                            </select>
                        </div>
                    </div>
                    
                    <div class="form-group">
                        <label>Update Details</label>
                        <textarea class="form-control followup-details" 
                                  placeholder="What's new with this case? Any updates from authorities? New information?"
                                  rows="3" required></textarea>
                    </div>
                    
                    <div class="form-group">
                        <label class="checkbox-label">
                            <input type="checkbox" class="followup-emergency">
                            <span class="checkmark"></span>
                            This is still an emergency situation
                        </label>
                    </div>
                    
                    <button type="submit" class="btn btn-primary">
                        <i class="fas fa-paper-plane"></i> Submit Case Update
                    </button>
                </form>
            </div>
        `;

        // Add event listener to the form
        const form = incidentItem.querySelector('.followup-form');
        form.addEventListener('submit', (e) => this.handleCaseFollowUp(e, incident.id));

        return incidentItem;
    }

    async handleCaseFollowUp(e, incidentId) {
        e.preventDefault();
        
        const form = e.target;
        const formData = {
            status: form.querySelector('.followup-status').value,
            preference: form.querySelector('.followup-preference').value,
            details: form.querySelector('.followup-details').value,
            emergency: form.querySelector('.followup-emergency').checked
        };

        if (!formData.status || !formData.details) {
            notificationManager.error('Please fill in all required fields');
            return;
        }

        const loadingNotification = notificationManager.showLoading('Submitting case update...');

        try {
            // Save to your database - placeholder implementation
            console.log('Case follow up:', { incidentId, ...formData });
            
            notificationManager.success('Case update submitted successfully!');
            form.reset();
            
            // Refresh the list to show updated status
            await this.loadUserIncidents();
        } catch (error) {
            notificationManager.error('Failed to submit case update');
        } finally {
            notificationManager.removeNotification(loadingNotification);
        }
    }

    // Setup filter handlers
    setupFilterHandlers() {
        const categoryFilter = document.getElementById('category-filter');
        const statusFilter = document.getElementById('status-filter');

        if (categoryFilter) {
            categoryFilter.addEventListener('change', (e) => {
                this.filterIncidentsByCategory(e.target.value);
            });
        }

        if (statusFilter) {
            statusFilter.addEventListener('change', (e) => {
                this.filterIncidentsByStatus(e.target.value);
            });
        }
    }

    // Setup search handler
    setupSearchHandler() {
        const searchInput = document.getElementById('incident-search');
        if (searchInput) {
            searchInput.addEventListener('input', this.debounce((e) => {
                this.searchIncidents(e.target.value);
            }, 300));
        }
    }

    // Setup pagination handlers
    setupPaginationHandlers() {
        const prevBtn = document.getElementById('prev-page-btn');
        const nextBtn = document.getElementById('next-page-btn');
        const pageInput = document.getElementById('page-input');

        if (prevBtn) {
            prevBtn.addEventListener('click', this.handlePrevPage);
        }

        if (nextBtn) {
            nextBtn.addEventListener('click', this.handleNextPage);
        }

        if (pageInput) {
            pageInput.addEventListener('change', this.handlePageInput);
            pageInput.addEventListener('keypress', (e) => {
                if (e.key === 'Enter') {
                    this.handlePageInput(e);
                }
            });
        }
    }

    // Setup cleanup
    setupCleanup() {
        window.addEventListener('beforeunload', () => {
            this.destroy();
        });
    }

    // Load initial data
    async loadInitialData() {
        // Load recent incidents
        await this.refreshIncidents();

        // Get user location
        await this.getCurrentLocation();
    }

    // Open auth modal
    openAuthModal(defaultTab = 'login') {
        const authModal = document.getElementById('auth-modal');
        if (authModal) {
            authModal.style.display = 'flex';
            document.body.style.overflow = 'hidden';
            this.switchAuthTab(defaultTab);
        }
    }

    // Close auth modal
    closeAuthModal() {
        const authModal = document.getElementById('auth-modal');
        if (authModal) {
            authModal.style.display = 'none';
            document.body.style.overflow = 'auto';
            
            // Clear form fields
            const loginForm = document.getElementById('login-form');
            const registerForm = document.getElementById('register-form');
            if (loginForm) loginForm.reset();
            if (registerForm) registerForm.reset();
        }
    }

    // Switch auth tab
    switchAuthTab(tabName) {
        // Hide all tab contents
        document.querySelectorAll('.tab-content').forEach(tab => {
            tab.classList.remove('active');
        });
        
        // Remove active class from all tabs
        document.querySelectorAll('.tab').forEach(tab => {
            tab.classList.remove('active');
        });
        
        // Show selected tab content
        const selectedTabContent = document.getElementById(`${tabName}-tab`);
        if (selectedTabContent) {
            selectedTabContent.classList.add('active');
        }
        
        // Activate selected tab
        const selectedTab = document.querySelector(`.tab[data-tab="${tabName}"]`);
        if (selectedTab) {
            selectedTab.classList.add('active');
        }
        
        // Update modal title
        const modalTitle = document.getElementById('modal-title');
        if (modalTitle) {
            modalTitle.textContent = tabName === 'login' 
                ? 'Login to SafeCommunity' 
                : 'Create an Account';
        }
    }

    // Handle login
    async handleLogin(e) {
        e.preventDefault();
        
        const email = document.getElementById('login-email').value;
        const password = document.getElementById('login-password').value;

        if (!email || !password) {
            notificationManager.error('Please fill in all fields');
            return;
        }

        const loadingNotification = notificationManager.showLoading('Logging in...');

        try {
            const result = await authManager.login(email, password);
            
            if (result.success) {
                notificationManager.success('Login successful!');
                this.closeAuthModal();
                this.updateUIForLoggedInUser(result.user);
            } else {
                notificationManager.error(result.error);
            }
        } catch (error) {
            notificationManager.error('Login failed. Please try again.');
        } finally {
            notificationManager.removeNotification(loadingNotification);
        }
    }

    // Handle register
    async handleRegister(e) {
        e.preventDefault();
        
        const userData = {
            name: document.getElementById('register-name').value,
            email: document.getElementById('register-email').value,
            phone: document.getElementById('register-phone').value,
            password: document.getElementById('register-password').value,
            neighborhood: document.getElementById('register-neighborhood').value
        };

        // Validate required fields
        if (!userData.name || !userData.email || !userData.password) {
            notificationManager.error('Please fill in all required fields');
            return;
        }

        // Validate password length
        if (userData.password.length < 6) {
            notificationManager.error('Password must be at least 6 characters long');
            return;
        }

        const loadingNotification = notificationManager.showLoading('Creating account...');

        try {
            const result = await authManager.register(userData);
            
            if (result.success) {
                if (result.requiresConfirmation) {
                    notificationManager.success('Registration successful! Please check your email for verification.');
                } else {
                    notificationManager.success('Registration successful!');
                }
                this.closeAuthModal();
                this.switchAuthTab('login');
            } else {
                notificationManager.error(result.error);
            }
        } catch (error) {
            notificationManager.error('Registration failed. Please try again.');
        } finally {
            notificationManager.removeNotification(loadingNotification);
        }
    }

    // Handle logout
    async handleLogout() {
        const confirmed = await notificationManager.confirm(
            'Are you sure you want to logout?',
            'Confirm Logout'
        );

        if (!confirmed) return;

        const loadingNotification = notificationManager.showLoading('Logging out...');

        try {
            const result = await authManager.logout();
            
            if (result.success) {
                notificationManager.info('You have been logged out');
                this.updateUIForLoggedOutUser();
            } else {
                notificationManager.error(result.error);
            }
        } catch (error) {
            notificationManager.error('Logout failed');
        } finally {
            notificationManager.removeNotification(loadingNotification);
        }
    }

    // Handle incident report 
    async handleIncidentReport(e) {
        e.preventDefault();
        
        const user = authManager.getCurrentUser();
        if (!user) {
            notificationManager.error('Please login to submit an incident report');
            this.openAuthModal('login');
            return;
        }

        // Validate form data
        const formData = this.validateIncidentForm();
        if (!formData.valid) {
            notificationManager.error(formData.errors.join(', '));
            return;
        }

        // Ensure address is included
        const addressInput = document.getElementById('address');
        if (addressInput && addressInput.value.trim()) {
            formData.data.address = addressInput.value.trim();
        }

        const loadingNotification = notificationManager.showLoading('Submitting incident report...');

        try {
            const result = await incidentManager.submitIncident(formData.data);
            
            if (result.success) {
                notificationManager.success('Incident reported successfully!');
                this.resetIncidentForm();
                
                // Refresh incidents and map
                await this.refreshIncidents(true); // Force refresh
                
                // Scroll to incidents section
                const incidentsSection = document.getElementById('incidents-section');
                if (incidentsSection) {
                    incidentsSection.scrollIntoView({ 
                        behavior: 'smooth' 
                    });
                }
            } else {
                notificationManager.error(result.error);
            }
        } catch (error) {
            console.error('Incident submission error:', error);
            notificationManager.error('Failed to submit incident report. Please try again.');
        } finally {
            notificationManager.removeNotification(loadingNotification);
        }
    }

    // Validate incident form
    validateIncidentForm() {
        const errors = [];
        const formData = {
            categoryId: document.getElementById('crime-category').value,
            title: document.getElementById('incident-title').value,
            description: document.getElementById('description').value,
            datetime: document.getElementById('datetime').value,
            address: document.getElementById('address').value,
            priority: document.getElementById('priority').value,
            isEmergency: document.getElementById('is-emergency').checked
        };

        if (!formData.categoryId) {
            errors.push('Please select a crime category');
        }

        if (!formData.title?.trim()) {
            errors.push('Incident title is required');
        } else if (formData.title.length > 100) {
            errors.push('Title must be less than 100 characters');
        }

        if (!formData.description?.trim()) {
            errors.push('Description is required');
        } else if (formData.description.length > 1000) {
            errors.push('Description must be less than 1000 characters');
        }

        return {
            valid: errors.length === 0,
            data: formData,
            errors
        };
    }

    // Reset incident form
    resetIncidentForm() {
        const form = document.getElementById('incident-report-form');
        if (form) {
            form.reset();
            
            // Reset character counter
            const charCounter = document.getElementById('desc-char-count');
            if (charCounter) {
                charCounter.textContent = '0';
            }
            
            // Reset datetime to current
            const datetimeInput = document.getElementById('datetime');
            if (datetimeInput) {
                const now = new Date();
                now.setMinutes(now.getMinutes() - now.getTimezoneOffset());
                datetimeInput.value = now.toISOString().slice(0, 16);
            }
            
            // Reset emergency checkbox
            const emergencyCheckbox = document.getElementById('is-emergency');
            if (emergencyCheckbox) {
                emergencyCheckbox.checked = false;
            }
            
            // Hide audio playback
            const audioPlayback = document.getElementById('audio-playback');
            if (audioPlayback) {
                audioPlayback.style.display = 'none';
            }
            
            // Clear recording status
            const recordingStatus = document.getElementById('recording-status');
            if (recordingStatus) {
                recordingStatus.textContent = '';
            }
        }
    }

    // Handle panic button
    async handlePanicButton() {
        const user = authManager.getCurrentUser();
        if (!user) {
            notificationManager.error('Please login to use the panic button');
            this.openAuthModal('login');
            return;
        }

        const confirmed = await notificationManager.confirm(
            '🚨 EMERGENCY ALERT 🚨\n\nAre you sure you want to activate emergency alert? This will notify authorities and nearby community members.',
            'EMERGENCY CONFIRMATION'
        );

        if (!confirmed) return;

        const panicBtn = document.getElementById('panic-btn');
        const originalText = panicBtn.innerHTML;
        panicBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> ACTIVATING...';
        panicBtn.disabled = true;

        try {
            const incidentData = {
                categoryId: '1', // Default to theft category
                title: '🚨 EMERGENCY PANIC BUTTON ACTIVATED',
                description: '🚨 EMERGENCY PANIC BUTTON ACTIVATED - Immediate assistance required! User has activated the emergency panic button. Please send help to their location immediately. 🚨',
                priority: 'high',
                isEmergency: true
            };

            const result = await incidentManager.submitIncident(incidentData);
            
            if (result.success) {
                notificationManager.error('🚨 EMERGENCY ALERT ACTIVATED! Help is on the way! 🚨', 10000);
                
                // Visual feedback
                let blinkCount = 0;
                const blinkInterval = setInterval(() => {
                    panicBtn.style.backgroundColor = blinkCount % 2 === 0 ? '#ff0000' : '#b30000';
                    blinkCount++;
                    if (blinkCount > 10) {
                        clearInterval(blinkInterval);
                        panicBtn.style.backgroundColor = '';
                    }
                }, 500);

                // Refresh incidents
                await this.refreshIncidents(true);
            } else {
                notificationManager.error(result.error);
            }
        } catch (error) {
            notificationManager.error('Failed to activate emergency alert');
        } finally {
            setTimeout(() => {
                panicBtn.innerHTML = originalText;
                panicBtn.disabled = false;
            }, 3000);
        }
    }

    // Update refreshIncidents to handle coordinate failures
async refreshIncidents(forceRefresh = false) {
    if (!forceRefresh && this.cachedIncidents) {
        this.filteredIncidents = [...this.cachedIncidents];
        this.currentPage = 1;
        this.displayIncidentsForCurrentPage();
        this.updatePaginationControls();
        return;
    }

    const loadingNotification = notificationManager.showLoading('Loading incidents...');

    try {
        const result = await incidentManager.getRecentIncidents(100);
        
        if (result.success) {
            // Count how many incidents have valid coordinates
            const validIncidents = result.incidents.filter(incident => 
                incident.mapLat !== null && incident.mapLng !== null
            );
            
            console.log(`📊 Coordinate Summary: ${validIncidents.length} valid / ${result.incidents.length} total incidents`);
            
            this.cachedIncidents = result.incidents;
            this.filteredIncidents = [...result.incidents];
            this.currentPage = 1;
            this.displayIncidentsForCurrentPage();
            this.updatePaginationControls();
            
            // Load incidents to map if map is initialized
            if (mapManager.isInitialized) {
                await mapManager.loadIncidentsToMap(result.incidents);
            }
            
            if (!forceRefresh) {
                const invalidCount = result.incidents.length - validIncidents.length;
                if (invalidCount > 0) {
                    notificationManager.warning(`Loaded ${validIncidents.length} incidents (${invalidCount} had invalid locations)`);
                } else {
                    notificationManager.success(`Loaded ${result.incidents.length} incidents`);
                }
            }
        } else {
            notificationManager.error('Failed to load incidents');
        }
    } catch (error) {
        console.error('Error loading incidents:', error);
        notificationManager.error('Error loading incidents');
    } finally {
        notificationManager.removeNotification(loadingNotification);
    }
}
    // Display incidents for current page
    displayIncidentsForCurrentPage() {
        const startIndex = (this.currentPage - 1) * this.incidentsPerPage;
        const endIndex = startIndex + this.incidentsPerPage;
        const pageIncidents = this.filteredIncidents.slice(startIndex, endIndex);
        
        this.updateIncidentsList(pageIncidents);
    }

    // Update pagination controls
    updatePaginationControls() {
        const prevBtn = document.getElementById('prev-page-btn');
        const nextBtn = document.getElementById('next-page-btn');
        const pageInput = document.getElementById('page-input');
        const totalPagesSpan = document.getElementById('total-pages');

        const totalPages = Math.ceil(this.filteredIncidents.length / this.incidentsPerPage);
        
        if (pageInput) {
            pageInput.value = this.currentPage;
            pageInput.max = totalPages || 1;
        }
        
        if (totalPagesSpan) {
            totalPagesSpan.textContent = totalPages || 1;
        }
        
        if (prevBtn) {
            prevBtn.disabled = this.currentPage === 1;
            prevBtn.title = this.currentPage === 1 ? 'You are on the first page' : `Go to page ${this.currentPage - 1}`;
        }
        
        if (nextBtn) {
            nextBtn.disabled = this.currentPage === totalPages || totalPages === 0;
            nextBtn.title = this.currentPage === totalPages ? 'You are on the last page' : `Go to page ${this.currentPage + 1}`;
        }

        // Update page input title
        if (pageInput) {
            pageInput.title = `Enter page number (1-${totalPages})`;
        }
    }

    // Handle page input change
    handlePageInput(e) {
        const pageInput = e.target;
        let pageNumber = parseInt(pageInput.value);
        const totalPages = Math.ceil(this.filteredIncidents.length / this.incidentsPerPage);

        // Validate input
        if (isNaN(pageNumber) || pageNumber < 1) {
            pageNumber = 1;
        } else if (pageNumber > totalPages) {
            pageNumber = totalPages;
        }

        // Update page if different from current
        if (pageNumber !== this.currentPage) {
            this.currentPage = pageNumber;
            this.displayIncidentsForCurrentPage();
            this.updatePaginationControls();
            
            // Scroll to top of incidents list
            const incidentsList = document.getElementById('incidents-list');
            if (incidentsList) {
                incidentsList.scrollIntoView({ behavior: 'smooth', block: 'start' });
            }
        } else {
            // Reset input to current page if no change
            pageInput.value = this.currentPage;
        }
    }

    // Handle next page
    handleNextPage() {
        const totalPages = Math.ceil(this.filteredIncidents.length / this.incidentsPerPage);
        if (this.currentPage < totalPages) {
            this.currentPage++;
            this.displayIncidentsForCurrentPage();
            this.updatePaginationControls();
            
            // Scroll to top of incidents list
            const incidentsList = document.getElementById('incidents-list');
            if (incidentsList) {
                incidentsList.scrollIntoView({ behavior: 'smooth', block: 'start' });
            }
        }
    }

    // Handle previous page
    handlePrevPage() {
        if (this.currentPage > 1) {
            this.currentPage--;
            this.displayIncidentsForCurrentPage();
            this.updatePaginationControls();
            
            // Scroll to top of incidents list
            const incidentsList = document.getElementById('incidents-list');
            if (incidentsList) {
                incidentsList.scrollIntoView({ behavior: 'smooth', block: 'start' });
            }
        }
    }

    // Filter incidents by category
    async filterIncidentsByCategory(categoryId) {
        const loadingNotification = notificationManager.showLoading('Filtering incidents...');

        try {
            let result;
            if (categoryId) {
                result = await incidentManager.getIncidentsByCategory(categoryId, 100);
            } else {
                result = await incidentManager.getRecentIncidents(100);
            }
            
            if (result.success) {
                this.filteredIncidents = result.incidents;
                this.currentPage = 1; // Reset to first page
                this.displayIncidentsForCurrentPage();
                this.updatePaginationControls();
                
                // Update map filters
                if (mapManager.isInitialized) {
                    mapManager.filterMarkersByCategory(categoryId);
                }
            }
        } catch (error) {
            notificationManager.error('Failed to filter incidents');
        } finally {
            notificationManager.removeNotification(loadingNotification);
        }
    }

    // Filter incidents by status
    async filterIncidentsByStatus(status) {
        const loadingNotification = notificationManager.showLoading('Filtering incidents...');

        try {
            let result;
            if (status) {
                result = await incidentManager.getIncidentsByStatus(status, 100);
            } else {
                result = await incidentManager.getRecentIncidents(100);
            }
            
            if (result.success) {
                this.filteredIncidents = result.incidents;
                this.currentPage = 1; // Reset to first page
                this.displayIncidentsForCurrentPage();
                this.updatePaginationControls();
            }
        } catch (error) {
            notificationManager.error('Failed to filter incidents');
        } finally {
            notificationManager.removeNotification(loadingNotification);
        }
    }

    // Search incidents
    async searchIncidents(query) {
        if (!query.trim()) {
            await this.refreshIncidents();
            return;
        }

        const loadingNotification = notificationManager.showLoading('Searching incidents...');

        try {
            const result = await incidentManager.searchIncidents(query);
            
            if (result.success) {
                this.filteredIncidents = result.incidents;
                this.currentPage = 1; // Reset to first page
                this.displayIncidentsForCurrentPage();
                this.updatePaginationControls();
                
                if (result.incidents.length === 0) {
                    notificationManager.info('No incidents found matching your search');
                } else {
                    notificationManager.success(`Found ${result.incidents.length} incidents`);
                }
            } else {
                notificationManager.error('Search failed');
            }
        } catch (error) {
            notificationManager.error('Error searching incidents');
        } finally {
            notificationManager.removeNotification(loadingNotification);
        }
    }

    // In main.js - update the getCurrentLocation method
async getCurrentLocation() {
    try {
        const location = await incidentManager.getUserLocation();
        
        console.log('📍 Location result:', location);
        
        // Update location input with coordinates
        const locationInput = document.getElementById('location');
        if (locationInput) {
            locationInput.value = location.text;
            
            if (location.source === 'geolocation') {
                locationInput.style.borderColor = '#10b981'; // Green for precise
                locationInput.title = 'Using your precise GPS location';
            } else {
                locationInput.style.borderColor = '#f59e0b'; // Orange for approximate
                locationInput.title = 'Using approximate location - enable GPS for better accuracy';
            }
        }
        
        // Update address input with location name
        const addressInput = document.getElementById('address');
        if (addressInput) {
            addressInput.value = location.address || 'General Johannesburg area';
            addressInput.title = `Auto-detected location: ${location.address}`;
            
            // Add visual feedback
            addressInput.style.borderColor = '#3b82f6'; // Blue for auto-detected
            addressInput.style.backgroundColor = '#f0f9ff'; // Light blue background
        }
        
        // Update map with user location
        if (mapManager.isInitialized && mapManager.map) {
            mapManager.addUserMarker(location.lat, location.lng);
            
            // Only center on location if it's from geolocation
            if (location.source === 'geolocation') {
                mapManager.centerOnUserLocation(location.lat, location.lng);
            }
            
            console.log('📍 Map location updated:', location);
        }
        
        notificationManager.success('Location obtained successfully');
        
    } catch (error) {
        console.error('Failed to get location:', error);
        
        // Use conservative fallback ONLY for form display, not for incidents
        try {
            const fallbackLocation = incidentManager.getConservativeFallbackLocation();
            const locationInput = document.getElementById('location');
            const addressInput = document.getElementById('address');
            
            if (locationInput) {
                locationInput.value = fallbackLocation.text;
                locationInput.style.borderColor = '#ef4444'; // Red for error
                locationInput.title = 'Default location - enable GPS for accurate reporting';
            }
            
            if (addressInput) {
                addressInput.value = fallbackLocation.address;
                addressInput.title = 'Default location area - enable GPS for accurate reporting';
                addressInput.style.borderColor = '#ef4444';
                addressInput.style.backgroundColor = '#fef2f2';
            }
            
            notificationManager.warning(
                'Using default location. Enable GPS for accurate incident reporting.',
                6000
            );
            
        } catch (fallbackError) {
            console.error('Even fallback location failed:', fallbackError);
            notificationManager.error('Unable to get location. Please enable GPS for incident reporting.');
        }
    }
}

    // Add this helper method for location help
    showLocationHelp() {
        notificationManager.info(
            'To use your precise location:\n\n' +
            '1. Click the location icon (📍) in your browser address bar\n' +
            '2. Select "Allow" for location access\n' +
            '3. Refresh the page and try again\n\n' +
            'This helps provide accurate incident locations.',
            10000
        );
    }

    // Start recording
    async startRecording() {
        try {
            await recordingManager.startRecording();
            notificationManager.info('Recording started...');
            
            // Update UI
            const recordBtn = document.getElementById('record-btn');
            const stopRecordBtn = document.getElementById('stop-record-btn');
            if (recordBtn) recordBtn.disabled = true;
            if (stopRecordBtn) stopRecordBtn.disabled = false;
        } catch (error) {
            notificationManager.error(error.message);
        }
    }

    // Stop recording
    async stopRecording() {
        try {
            await recordingManager.stopRecording();
            notificationManager.info('Recording stopped');
            
            // Update UI
            const recordBtn = document.getElementById('record-btn');
            const stopRecordBtn = document.getElementById('stop-record-btn');
            if (recordBtn) recordBtn.disabled = false;
            if (stopRecordBtn) stopRecordBtn.disabled = true;
        } catch (error) {
            notificationManager.error('Error stopping recording');
        }
    }

    // Handle recording complete
    handleRecordingComplete(event) {
        const recordingData = event.detail;
        console.log('Recording completed:', recordingData);
        
        // Show recording in playback element
        const audioPlayback = document.getElementById('audio-playback');
        if (audioPlayback) {
            audioPlayback.src = recordingData.url;
            audioPlayback.style.display = 'block';
        }

        // Update recording status
        const recordingStatus = document.getElementById('recording-status');
        if (recordingStatus) {
            recordingStatus.textContent = 
                `Recording saved (${recordingManager.formatDuration(recordingData.duration)}, ${recordingManager.formatFileSize(recordingData.size)})`;
        }
    }

    // Update incidents list
    updateIncidentsList(incidents) {
        const incidentsList = document.getElementById('incidents-list');
        if (!incidentsList) return;
        
        if (!incidents || incidents.length === 0) {
            incidentsList.innerHTML = `
                <div class="incident-item">
                    <div class="incident-description" style="text-align: center; color: var(--text-light); padding: 2rem;">
                        <i class="fas fa-inbox" style="font-size: 3rem; margin-bottom: 1rem; opacity: 0.5;"></i>
                        <p>No incidents found</p>
                    </div>
                </div>
            `;
            return;
        }
        
        incidentsList.innerHTML = '';
        
        incidents.forEach(incident => {
            const category = incident.crime_categories;
            
            // FIX: Use address from incident record instead of details
            const locationAddress = incident.address || 'Location not specified';
            
            const incidentItem = document.createElement('div');
            incidentItem.className = 'incident-item';
            incidentItem.innerHTML = `
                <div class="incident-header">
                    <span class="incident-category">${category?.name || 'Unknown'}</span>
                    <span class="incident-time">${this.formatTimeAgo(incident.created_at)}</span>
                </div>
                <div class="incident-title">${incident.title}</div>
                <div class="incident-description">${incident.description || 'No description provided'}</div>
                <div class="incident-location">
                    <i class="fas fa-map-marker-alt"></i> ${locationAddress}
                </div>
                <div class="incident-meta">
                    <span class="incident-priority priority-${incident.priority}">
                        ${incidentManager.getPriorityDisplay(incident.priority)}
                    </span>
                    <span class="incident-status status-${incident.status}">
                        ${incidentManager.getStatusDisplay(incident.status)}
                    </span>
                    ${incident.is_emergency ? '<span class="emergency-badge">🚨 EMERGENCY</span>' : ''}
                    
                    <!-- More Info Button -->
                    <button class="btn btn-outline more-info-btn" data-incident-id="${incident.id}">
                        <i class="fas fa-info-circle"></i> More Info
                    </button>
                </div>
            `;
            incidentsList.appendChild(incidentItem);
        });

        // Add event listeners to More Info buttons
        this.setupMoreInfoButtons();
    }

    // FIXED: Setup More Info buttons with better incident finding
    setupMoreInfoButtons() {
        const buttons = document.querySelectorAll('.more-info-btn');
        console.log('🔍 Found More Info buttons:', buttons.length);
        
        buttons.forEach(button => {
            button.addEventListener('click', (e) => {
                const incidentId = e.target.closest('.more-info-btn').getAttribute('data-incident-id');
                console.log('🖱️ More Info clicked for incident ID:', incidentId);
                
                // Find incident in cached incidents
                let incident = null;
                if (this.cachedIncidents) {
                    // Try both string and number comparison since IDs might be stored differently
                    incident = this.cachedIncidents.find(inc => 
                        inc.id.toString() === incidentId.toString()
                    );
                }
                
                console.log('📋 Found incident:', incident);
                
                if (incident && typeof incidentDetailsModal !== 'undefined') {
                    console.log('🚀 Opening modal...');
                    incidentDetailsModal.show(incident);
                } else {
                    console.error('❌ Cannot open modal');
                    if (!incident) {
                        console.error('❌ Incident not found. Available incidents:', this.cachedIncidents?.map(i => ({id: i.id, title: i.title})));
                    }
                    notificationManager.error('Unable to load incident details');
                }
            });
        });
    }

    // Open incident details from map popup
    openIncidentDetails(incidentId) {
        console.log('🗺️ Opening incident details from map:', incidentId);
        
        if (this.cachedIncidents) {
            const incident = this.cachedIncidents.find(inc => 
                inc.id.toString() === incidentId.toString()
            );
            
            if (incident && typeof incidentDetailsModal !== 'undefined') {
                incidentDetailsModal.show(incident);
            } else {
                notificationManager.error('Incident not found');
            }
        } else {
            notificationManager.error('Incidents data not loaded');
        }
    }

    // Setup More Info button for additional information
    setupMoreInfoButton() {
        const moreInfoBtn = document.getElementById('more-info-btn');
        if (moreInfoBtn) {
            moreInfoBtn.addEventListener('click', () => {
                this.openAdditionalInfoForm();
            });
        }
    }

    // Open additional info form
    openAdditionalInfoForm() {
        const user = authManager.getCurrentUser();
        if (!user) {
            notificationManager.error('Please login to add more information');
            this.openAuthModal('login');
            return;
        }

        // Create a simple modal for additional info
        const modalHTML = `
            <div id="additional-info-modal" class="modal" style="display: flex;">
                <div class="modal-content">
                    <div class="modal-header">
                        <h2>Additional Incident Information</h2>
                        <span class="close-modal">&times;</span>
                    </div>
                    <div class="modal-body">
                        <form id="additional-info-form">
                            <div class="form-group">
                                <label>Location Details</label>
                                <textarea id="location-details" class="form-control" 
                                          placeholder="Specific location details, landmarks, building descriptions..."
                                          rows="3"></textarea>
                            </div>
                            
                            <div class="form-group">
                                <label>Suspect Description</label>
                                <textarea id="suspect-description" class="form-control" 
                                          placeholder="Physical description, clothing, distinguishing features..."
                                          rows="3"></textarea>
                            </div>
                            
                            <div class="form-group">
                                <label>Vehicle Description (if applicable)</label>
                                <input type="text" id="vehicle-description" class="form-control" 
                                       placeholder="Make, model, color, license plate...">
                            </div>
                            
                            <div class="form-group">
                                <label>Number of Witnesses</label>
                                <input type="number" id="witness-count" class="form-control" 
                                       min="0" max="50" value="0">
                            </div>
                            
                            <button type="submit" class="btn btn-primary btn-large" style="width: 100%;">
                                <i class="fas fa-save"></i> Save Additional Information
                            </button>
                        </form>
                    </div>
                </div>
            </div>
        `;

        // Remove existing modal if any
        const existingModal = document.getElementById('additional-info-modal');
        if (existingModal) {
            existingModal.remove();
        }

        // Add modal to page
        document.body.insertAdjacentHTML('beforeend', modalHTML);
        
        // Setup event listeners
        this.setupAdditionalInfoModal();
    }

    setupAdditionalInfoModal() {
        const modal = document.getElementById('additional-info-modal');
        const closeBtn = modal.querySelector('.close-modal');
        const form = document.getElementById('additional-info-form');

        closeBtn.addEventListener('click', () => {
            modal.remove();
        });

        modal.addEventListener('click', (e) => {
            if (e.target === modal) {
                modal.remove();
            }
        });

        form.addEventListener('submit', (e) => {
            e.preventDefault();
            this.saveAdditionalInfo();
        });
    }

    saveAdditionalInfo() {
        const formData = {
            locationDetails: document.getElementById('location-details').value,
            suspectDescription: document.getElementById('suspect-description').value,
            vehicleDescription: document.getElementById('vehicle-description').value,
            witnessCount: document.getElementById('witness-count').value
        };

        // Store in a global variable to be used when submitting the main form
        window.additionalIncidentInfo = formData;
        
        notificationManager.success('Additional information saved! It will be included in your report.');
        
        const modal = document.getElementById('additional-info-modal');
        if (modal) {
            modal.remove();
        }
    }

    // Update UI for logged in user
    updateUIForLoggedInUser(user) {
        // Update auth buttons
        const loginBtn = document.getElementById('login-btn');
        const registerBtn = document.getElementById('register-btn');
        const userInfo = document.getElementById('user-info');
        const userName = document.getElementById('user-name');
        const userAvatar = document.querySelector('.user-avatar');

        if (loginBtn) loginBtn.style.display = 'none';
        if (registerBtn) registerBtn.style.display = 'none';
        if (userInfo) userInfo.style.display = 'flex';

        // Update user info
        if (userName) {
            const displayName = user.user_metadata?.full_name || user.email?.split('@')[0] || 'User';
            userName.textContent = displayName;
        }

        // Update avatar
        if (userAvatar) {
            const initials = user.user_metadata?.full_name 
                ? user.user_metadata.full_name.split(' ').map(n => n[0]).join('').toUpperCase()
                : user.email ? user.email[0].toUpperCase() : 'U';
            userAvatar.textContent = initials;
        }

        // Enable report form
        this.enableReportForm(true);
        
        // Load user cases
        this.loadUserIncidents();
    }

    // Update UI for logged out user
    updateUIForLoggedOutUser() {
        const loginBtn = document.getElementById('login-btn');
        const registerBtn = document.getElementById('register-btn');
        const userInfo = document.getElementById('user-info');

        if (loginBtn) loginBtn.style.display = 'inline-block';
        if (registerBtn) registerBtn.style.display = 'inline-block';
        if (userInfo) userInfo.style.display = 'none';

        // Disable report form
        this.enableReportForm(false);
        
        // Clear user cases
        const userIncidentsList = document.getElementById('user-incidents-list');
        if (userIncidentsList) {
            userIncidentsList.innerHTML = `
                <div class="no-incidents">
                    <i class="fas fa-lock"></i>
                    <p>Please login to view your reported cases</p>
                    <button class="btn btn-primary" onclick="safeCommunityApp.openAuthModal('login')">
                        Login Now
                    </button>
                </div>
            `;
        }
    }

    // Enable/disable report form
    enableReportForm(enabled) {
        console.log('🔧 enableReportForm called with:', enabled);
        
        const incidentReportForm = document.getElementById('incident-report-form');
        if (!incidentReportForm) {
            console.error('❌ Incident report form not found');
            return;
        }
        
        // Get all form elements
        const inputs = incidentReportForm.querySelectorAll('input, select, textarea, button');
        const submitBtn = incidentReportForm.querySelector('button[type="submit"]');
        
        console.log(`📝 Found ${inputs.length} form elements`);
        
        inputs.forEach(input => {
            // Skip elements that should never be disabled
            if (input.type === 'checkbox' || 
                input.id === 'is-emergency' ||
                input.id === 'record-btn' || 
                input.id === 'stop-record-btn' ||
                input === submitBtn) {
                console.log(`⏭️ Skipping ${input.id || input.type}`);
                return;
            }
            
            console.log(`🔄 Setting ${input.id || input.name} to ${enabled ? 'ENABLED' : 'DISABLED'}`);
            input.disabled = !enabled;
            
            // Visual feedback
            if (!enabled) {
                input.style.backgroundColor = '#f8f9fa';
                input.style.cursor = 'not-allowed';
            } else {
                input.style.backgroundColor = '';
                input.style.cursor = '';
            }
        });
        
        // Handle submit button separately
        if (submitBtn) {
            if (enabled) {
                submitBtn.innerHTML = '<i class="fas fa-paper-plane"></i> Submit Incident Report';
                submitBtn.disabled = false;
                submitBtn.style.opacity = '1';
                submitBtn.style.cursor = 'pointer';
                submitBtn.style.backgroundColor = ''; // Reset to default
            } else {
                submitBtn.innerHTML = '<i class="fas fa-lock"></i> Please Login to Report';
                submitBtn.disabled = true;
                submitBtn.style.opacity = '0.7';
                submitBtn.style.cursor = 'not-allowed';
                submitBtn.style.backgroundColor = '#6c757d';
            }
            console.log(`✅ Submit button: ${enabled ? 'ENABLED' : 'DISABLED'}`);
        }
        
        // Add/remove overlay for visual clarity
        this.toggleFormOverlay(!enabled);
    }

    // Add overlay when form is disabled
    toggleFormOverlay(showOverlay) {
        const form = document.getElementById('incident-report-form');
        if (!form) return;
        
        // Remove existing overlay
        const existingOverlay = form.querySelector('.form-disabled-overlay');
        if (existingOverlay) {
            existingOverlay.remove();
        }
        
        // Add overlay if form should be disabled
        if (showOverlay) {
            const overlay = document.createElement('div');
            overlay.className = 'form-disabled-overlay';
            overlay.innerHTML = `
                <div style="
                    position: absolute;
                    top: 0;
                    left: 0;
                    right: 0;
                    bottom: 0;
                    background: rgba(255, 255, 255, 0.9);
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    border-radius: 8px;
                    z-index: 10;
                ">
                    <div style="
                        text-align: center;
                        padding: 2rem;
                        color: var(--primary);
                        font-weight: bold;
                    ">
                        <i class="fas fa-lock" style="font-size: 2rem; margin-bottom: 1rem;"></i>
                        <div>Please login to submit reports</div>
                    </div>
                </div>
            `;
            form.style.position = 'relative';
            form.appendChild(overlay);
        }
    }

    // Setup online status listener
    setupOnlineStatusListener() {
        window.addEventListener('online', this.handleOnlineStatus);
        window.addEventListener('offline', this.handleOnlineStatus);
    }

    // Handle online status change
    handleOnlineStatus(event) {
        this.offlineMode = event.type === 'offline';
        
        if (this.offlineMode) {
            notificationManager.warning('You are offline. Reports will be saved locally.');
        } else {
            notificationManager.info('Connection restored');
        }
    }

    // Utility functions
    formatTimeAgo(timestamp) {
        const now = new Date();
        const time = new Date(timestamp);
        const diffInSeconds = Math.floor((now - time) / 1000);
        const diffInMinutes = Math.floor(diffInSeconds / 60);
        const diffInHours = Math.floor(diffInMinutes / 60);
        const diffInDays = Math.floor(diffInHours / 24);
        
        if (diffInSeconds < 60) return 'Just now';
        if (diffInMinutes < 60) return `${diffInMinutes} min ago`;
        if (diffInHours < 24) return `${diffInHours} hours ago`;
        if (diffInDays < 7) return `${diffInDays} days ago`;
        return time.toLocaleDateString();
    }

    // Debounce utility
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

    // Disable recording features
    disableRecordingFeatures() {
        const recordBtn = document.getElementById('record-btn');
        const stopRecordBtn = document.getElementById('stop-record-btn');
        const recordingSection = document.querySelector('.recording-section');

        if (recordBtn) recordBtn.disabled = true;
        if (stopRecordBtn) stopRecordBtn.disabled = true;
        
        if (recordingSection) {
            const warning = document.createElement('div');
            warning.style.cssText = 'color: var(--warning); font-size: 0.9rem; margin-top: 10px; text-align: center;';
            warning.innerHTML = '<i class="fas fa-exclamation-triangle"></i> Audio recording not supported in this browser';
            recordingSection.appendChild(warning);
        }
    }

    // Clean up resources
    destroy() {
        // Clean up managers
        if (mapManager.destroy) {
            mapManager.destroy();
        }
        if (recordingManager.destroy) {
            recordingManager.destroy();
        }
        
        // Remove event listeners
        window.removeEventListener('online', this.handleOnlineStatus);
        window.removeEventListener('offline', this.handleOnlineStatus);
        document.removeEventListener('recordingComplete', this.handleRecordingComplete);
        
        this.isInitialized = false;
    }
}

// Create and initialize the application
const safeCommunityApp = new SafeCommunityApp();

// Initialize when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
    safeCommunityApp.initialize();
});

// Make available globally for debugging
window.safeCommunityApp = safeCommunityApp;

// Add this test function to debug coordinate processing
function testCoordinateProcessing() {
    const testIncidents = [
        { id: 1, location: "POINT(28.0473 -26.2041)", title: "Test 1" },
        { id: 2, location: "POINT(28.0573 -26.2141)", title: "Test 2" },
        { id: 3, location: null, title: "Test 3" }
    ];
    
    const processed = incidentManager.processIncidentLocations(testIncidents);
    console.log('🧪 TEST COORDINATE PROCESSING:', processed);
}

// Uncomment to test coordinate processing
// testCoordinateProcessing();