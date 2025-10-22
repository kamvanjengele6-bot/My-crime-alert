// map-manager.js - Map Management
class MapManager {
    constructor() {
        this.map = null;
        this.isInitialized = false;
        this.userMarker = null;
        this.incidentMarkers = [];
        this.incidentsLayer = null;
    }

  initializeMap() {
    try {
        const mapElement = document.getElementById('map');
        if (!mapElement) {
            console.error('Map element not found');
            return false;
        }

        // Add validation for coordinates
        const center = APP_CONFIG.map.defaultCenter;
        if (!center || center.length !== 2 || isNaN(center[0]) || isNaN(center[1])) {
            console.error('Invalid map center coordinates:', center);
            return false;
        }

        console.log('🗺️ Initializing map with center:', center);
        
        this.map = L.map('map').setView(center, APP_CONFIG.map.defaultZoom);

        // Add error handling for tile layer
        L.tileLayer(APP_CONFIG.map.tileLayer, {
            attribution: APP_CONFIG.map.attribution,
            maxZoom: APP_CONFIG.map.maxZoom,
            minZoom: APP_CONFIG.map.minZoom
        }).on('tileerror', function(error) {
            console.warn('Tile loading error:', error);
        }).addTo(this.map);

        this.incidentsLayer = L.layerGroup().addTo(this.map);
        this.isInitialized = true;
        
        console.log('✅ Map initialized successfully');
        return true;

    } catch (error) {
        console.error('❌ Map initialization failed:', error);
        return false;
    }
}

  async loadInitialIncidents() {
    try {
        // Wait a bit for map to fully initialize
        await new Promise(resolve => setTimeout(resolve, 1000));
        
        const result = await incidentManager.getIncidentsForMap();
        if (result.success) {
            console.log('🗺️ Loading incidents to map after delay...');
            this.loadIncidentsToMap(result.incidents);
        }
    } catch (error) {
        console.error('Error loading initial incidents:', error);
    }
}
    // Update loadIncidentsToMap to handle invalid coordinates
loadIncidentsToMap(incidents) {
    if (!this.isInitialized || !this.incidentsLayer) {
        console.warn('Map not initialized');
        return;
    }

    // Clear existing markers
    this.incidentsLayer.clearLayers();
    this.incidentMarkers = [];

    if (!incidents || incidents.length === 0) {
        console.log('No incidents to display on map');
        return;
    }

    // Filter out incidents with invalid coordinates
    const validIncidents = incidents.filter(incident => {
        const { mapLat, mapLng } = incident;
        const isValid = mapLat !== null && 
                       mapLng !== null && 
                       !isNaN(mapLat) && 
                       !isNaN(mapLng) && 
                       incidentManager.isValidCoordinate(mapLat, mapLng);
        
        if (!isValid) {
            console.warn(`🗺️ Skipping incident ${incident.id} - invalid coordinates:`, { mapLat, mapLng });
        }
        
        return isValid;
    });

    console.log(`🗺️ Loading ${validIncidents.length} valid incidents out of ${incidents.length} total`);

    // Add markers for each valid incident
    validIncidents.forEach(incident => {
        const marker = this.createIncidentMarker(incident);
        if (marker) {
            this.incidentMarkers.push(marker);
            this.incidentsLayer.addLayer(marker);
        }
    });

    console.log(`✅ Loaded ${this.incidentMarkers.length} incidents to map`);
    
    // Show warning if some incidents were filtered out
    const invalidCount = incidents.length - validIncidents.length;
    if (invalidCount > 0) {
        console.warn(`⚠️ ${invalidCount} incidents had invalid coordinates and were not displayed on map`);
    }
}

    // Create incident marker
    createIncidentMarker(incident) {
        try {
            const { mapLat, mapLng } = incident;
            
            if (!mapLat || !mapLng) {
                console.warn('Invalid coordinates for incident:', incident.id);
                return null;
            }

            // Choose marker color based on priority
            const markerColor = this.getMarkerColor(incident.priority);
            
            // Create custom icon
            const icon = L.divIcon({
                className: `incident-marker priority-${incident.priority}`,
                html: this.getMarkerHtml(incident, markerColor),
                iconSize: [30, 30],
                iconAnchor: [15, 15],
                popupAnchor: [0, -15]
            });

            // Create marker
            const marker = L.marker([mapLat, mapLng], { icon })
                .bindPopup(this.createPopupContent(incident));

            // Store incident data with marker
            marker.incidentData = incident;

            return marker;

        } catch (error) {
            console.error('Error creating incident marker:', error);
            return null;
        }
    }

    // Get marker color based on priority
    getMarkerColor(priority) {
        const colors = {
            emergency: '#dc2626', // red-600
            high: '#ea580c',      // orange-600
            medium: '#d97706',    // amber-600
            low: '#059669'        // emerald-600
        };
        return colors[priority] || '#6b7280'; // gray-500
    }

    // Get marker HTML
    getMarkerHtml(incident, color) {
        const icon = this.getIncidentIcon(incident.category_id);
        const isEmergency = incident.is_emergency;
        
        return `
            <div class="marker-container" style="
                background: ${color};
                border: 2px solid white;
                border-radius: 50%;
                width: 30px;
                height: 30px;
                display: flex;
                align-items: center;
                justify-content: center;
                box-shadow: 0 2px 8px rgba(0,0,0,0.3);
                cursor: pointer;
                ${isEmergency ? 'animation: pulse 1.5s infinite;' : ''}
            ">
                <i class="fas ${icon}" style="
                    color: white;
                    font-size: 12px;
                "></i>
            </div>
        `;
    }

    // Get icon for incident category
    getIncidentIcon(categoryId) {
        const icons = {
            1: 'fa-bag-shopping',    // Theft
            2: 'fa-spray-can',       // Vandalism
            3: 'fa-user-injured',    // Assault
            4: 'fa-house-user',      // Burglary
            5: 'fa-eye',             // Suspicious Activity
            6: 'fa-volume-high',     // Noise Complaint
            7: 'fa-car',             // Traffic Violation
            8: 'fa-triangle-exclamation' // Other
        };
        return icons[categoryId] || 'fa-map-marker-alt';
    }

    // Create popup content - FIXED with working More Info button
    createPopupContent(incident) {
        const category = incident.crime_categories;
        const timeAgo = incidentManager.getTimeAgo(incident.created_at);
        const locationAddress = incident.address || 'Location not specified';
        
        return `
            <div class="map-popup">
                <div class="popup-header">
                    <h4>${incident.title}</h4>
                    <span class="incident-time">${timeAgo}</span>
                </div>
                <div class="popup-category">
                    <i class="fas ${this.getIncidentIcon(incident.category_id)}"></i>
                    ${category?.name || 'Unknown'}
                </div>
                <div class="popup-description">
                    ${incident.description.substring(0, 100)}...
                </div>
                <div class="popup-location">
                    <i class="fas fa-map-marker-alt"></i> ${locationAddress}
                </div>
                <div class="popup-meta">
                    <span class="priority-badge priority-${incident.priority}">
                        ${incidentManager.getPriorityDisplay(incident.priority)}
                    </span>
                    ${incident.is_emergency ? '<span class="emergency-badge">🚨 EMERGENCY</span>' : ''}
                </div>
                <button class="btn btn-outline btn-small more-info-map-btn" 
                        onclick="window.safeCommunityApp.openIncidentDetails(${incident.id})">
                    More Info
                </button>
            </div>
        `;
    }

    // Add user marker
    addUserMarker(lat, lng) {
        // Remove existing user marker
        if (this.userMarker) {
            this.map.removeLayer(this.userMarker);
        }

        // Create user marker
        this.userMarker = L.marker([lat, lng], {
            icon: L.divIcon({
                className: 'user-marker',
                html: '<i class="fas fa-user" style="color: #2563eb; font-size: 20px;"></i>',
                iconSize: [20, 20],
                iconAnchor: [10, 10]
            })
        }).addTo(this.map);

        // Bind popup
        this.userMarker.bindPopup('Your current location').openPopup();

        console.log('📍 User marker added to map');
    }

    // Center on user location
    centerOnUserLocation(lat, lng) {
        if (!this.isInitialized) return;

        this.map.setView([lat, lng], APP_CONFIG.map.defaultZoom);
        console.log('🗺️ Map centered on user location');
    }

    // Adjust map bounds to show all incidents
    adjustMapBounds() {
        if (!this.isInitialized || this.incidentMarkers.length === 0) return;

        const group = new L.featureGroup(this.incidentMarkers);
        this.map.fitBounds(group.getBounds().pad(0.1));
    }

    // Filter markers by category
    filterMarkersByCategory(categoryId) {
        if (!this.incidentsLayer || !this.isInitialized) {
            console.warn('Map layer not ready for filtering');
            return;
        }

        console.log('Filtering map by category:', categoryId);
        this.incidentsLayer.clearLayers();

        if (!categoryId || categoryId === '') {
            // Show all markers
            this.incidentMarkers.forEach(marker => {
                this.incidentsLayer.addLayer(marker);
            });
            console.log('Showing all markers:', this.incidentMarkers.length);
        } else {
            // Show only markers matching category
            const filteredMarkers = this.incidentMarkers.filter(marker => {
                const incident = marker.incidentData;
                return incident && incident.category_id && incident.category_id.toString() === categoryId.toString();
            });
            
            filteredMarkers.forEach(marker => {
                this.incidentsLayer.addLayer(marker);
            });
            console.log(`Showing ${filteredMarkers.length} markers for category ${categoryId}`);
        }
    }

    // Add incident to map
    addIncidentToMap(incident) {
        const marker = this.createIncidentMarker(incident);
        if (marker) {
            this.incidentMarkers.push(marker);
            this.incidentsLayer.addLayer(marker);
            
            // Adjust bounds to include new marker
            this.adjustMapBounds();
        }
    }

    // Remove incident from map
    removeIncidentFromMap(incidentId) {
        const markerIndex = this.incidentMarkers.findIndex(marker => 
            marker.incidentData.id === incidentId
        );

        if (markerIndex !== -1) {
            const marker = this.incidentMarkers[markerIndex];
            this.incidentsLayer.removeLayer(marker);
            this.incidentMarkers.splice(markerIndex, 1);
        }
    }

    // Update incident on map
    updateIncidentOnMap(incident) {
        this.removeIncidentFromMap(incident.id);
        this.addIncidentToMap(incident);
    }

    // Clear all incidents from map
    clearIncidents() {
        if (this.incidentsLayer) {
            this.incidentsLayer.clearLayers();
        }
        this.incidentMarkers = [];
    }

    // Get map bounds
    getMapBounds() {
        if (!this.isInitialized) return null;
        return this.map.getBounds();
    }

    // Get incidents in current view
    getIncidentsInView() {
        if (!this.isInitialized) return [];
        
        const bounds = this.map.getBounds();
        return this.incidentMarkers
            .filter(marker => bounds.contains(marker.getLatLng()))
            .map(marker => marker.incidentData);
    }

    // Refresh map data
    async refreshMapData() {
        try {
            const result = await incidentManager.getIncidentsForMap();
            if (result.success) {
                this.loadIncidentsToMap(result.incidents);
                return true;
            }
            return false;
        } catch (error) {
            console.error('Error refreshing map data:', error);
            return false;
        }
    }

    // Cleanup
    destroy() {
        if (this.map) {
            this.map.remove();
            this.map = null;
        }
        
        this.incidentMarkers = [];
        this.incidentsLayer = null;
        this.userMarker = null;
        this.isInitialized = false;
    }
}

// Create global instance
const mapManager = new MapManager();